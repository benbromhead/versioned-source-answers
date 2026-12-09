"""End-to-end CLI smoke tests and live-mode guardrail tests."""

from __future__ import annotations

import json
import os
import subprocess
import sys

from demo.corpus import load_input_manifest, select_arm_sources
from demo.live_client import LaniusClient, LiveConfig


def test_cli_fixture_mode_offline_smoke() -> None:
    env = {k: v for k, v in os.environ.items() if k != "LANIUS_API_KEY"}
    proc = subprocess.run(
        [sys.executable, "-m", "demo", "versioned", "--mode", "fixture"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert proc.returncode == 0
    assert "synthetic fixture replay" in proc.stdout
    assert "live not run" in proc.stdout
    assert "docs-only" in proc.stdout
    assert "code-only" in proc.stdout
    assert "pinned-docs-and-source" in proc.stdout
    assert "wrong_version_evidence" in proc.stdout


def test_cli_json_output_contains_required_metric_fields() -> None:
    proc = subprocess.run(
        [sys.executable, "-m", "demo", "versioned", "--mode", "fixture", "--json"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    payload = json.loads(proc.stdout)
    assert payload["run_label"] == "synthetic fixture replay"
    assert payload["live_api_executed"] is False
    assert payload["live_status"] == "live not run"
    assert len(payload["cases"]) == 18

    required_fields = {
        "case_id",
        "arm",
        "mode",
        "model",
        "version",
        "outcome",
        "valid_span",
        "right_evidence",
        "abstained",
        "end_to_end_ms",
        "tool_calls",
        "input_uncached_tokens",
        "input_cached_tokens",
        "output_tokens",
        "selector_tokens",
        "measured_cost",
    }
    for row in payload["cases"]:
        assert required_fields.issubset(row.keys())
        assert row["input_uncached_tokens"] is None
        assert row["measured_cost"] is None


def test_cli_live_mode_fails_cleanly_without_api_key() -> None:
    env = {k: v for k, v in os.environ.items() if k != "LANIUS_API_KEY"}
    proc = subprocess.run(
        [sys.executable, "-m", "demo", "versioned", "--mode", "live"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert proc.returncode != 0
    assert "LANIUS_API_KEY" in proc.stderr
    assert "synthetic fixture replay" not in proc.stdout


def test_cli_live_mode_enforces_call_cap_and_never_leaks_key() -> None:
    dummy_secret = "sk-test-never-leak-this-secret-999"
    env = dict(os.environ)
    env["LANIUS_API_KEY"] = dummy_secret
    proc = subprocess.run(
        [
            sys.executable,
            "-m",
            "demo",
            "versioned",
            "--mode",
            "live",
            "--max-calls",
            "2",
        ],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert proc.returncode != 0
    assert "exceeds --max-calls=2" in proc.stderr
    assert dummy_secret not in proc.stdout
    assert dummy_secret not in proc.stderr


def test_live_client_parses_verified_extract_response_and_redacts_repr() -> None:
    secret = "sk-do-not-print-me"
    config = LiveConfig(api_key=secret, max_calls=2)
    assert secret not in repr(config)

    manifest = load_input_manifest()
    sources = select_arm_sources(manifest, "ledgerkit", "code-only")
    doc = sources[0]
    quote = 'format: str = "csv",\n    include_pending: bool = False,'
    start = doc.text.index(quote)
    end = start + len(quote)

    client = LaniusClient(config)
    payload = client.build_request_payload("What are the defaults?", sources)
    assert payload["model"] == "osp-gen1"
    assert payload["return_evidence"] is True
    assert payload["sources"][0]["source_id"] == doc.source_id

    mock_response = {
        "request_id": "req_01test",
        "model": "osp-gen1",
        "lane": "short",
        "status": "answered",
        "uncertain": False,
        "confidence": 0.99,
        "spans": [
            {
                "source_id": doc.source_id,
                "start": start,
                "end": end,
                "text": quote,
                "score": 0.99,
            }
        ],
        "diagnostics": {"latency_ms": 84.2, "windows": 1, "windows_left_out": 0},
        "billing": {
            "input_tokens": 410,
            "nano_usd_per_token": 30,
            "amount_nano_usd": 12300,
            "price_version": "osp-gen1-v1",
            "status": "settled",
        },
    }
    parsed = client.parse_response(
        data=mock_response,
        docs_by_id={doc.source_id: doc},
        end_to_end_ms=142.5,
    )
    assert parsed.request_id == "req_01test"
    assert parsed.end_to_end_ms == 142.5
    assert parsed.provider_latency_ms == 84.2
    assert parsed.input_uncached_tokens == 410
    assert parsed.measured_cost == 0.0000123
    assert parsed.receipt.start == start
    assert parsed.receipt.end == end
    assert parsed.receipt.quoted_text == quote
    assert parsed.receipt.line_start == 20
    assert parsed.receipt.line_end == 21
    assert len(parsed.spans) == 1
    assert parsed.evidence_spans == ()


def test_live_client_validates_evidence_spans_and_handles_empty_with_trailing_span() -> None:
    config = LiveConfig(api_key="sk-test-key", max_calls=4)
    manifest = load_input_manifest()
    sources = select_arm_sources(manifest, "ledgerkit", "code-only")
    doc = sources[0]
    client = LaniusClient(config)

    # 1. Valid answer span + valid surrounding evidence span + invalid evidence span (dropped)
    sig_quote = (
        "def list_entries(\n"
        "    ledger: list[LedgerEntry],\n"
        "    *,\n"
        "    page_token: str | None = None,\n"
        "    limit: int = 50,\n"
        ") -> tuple[list[LedgerEntry], str | None]:"
    )
    sig_start = doc.text.index(sig_quote)
    sig_end = sig_start + len(sig_quote)
    tok_start = sig_start + sig_quote.index("page_token")
    tok_end = tok_start + len("page_token")

    res = client.parse_response(
        data={
            "request_id": "req_ev_01",
            "model": "osp-gen1",
            "status": "answered",
            "spans": [
                {
                    "source_id": doc.source_id,
                    "start": tok_start,
                    "end": tok_end,
                    "text": "page_token",
                }
            ],
            "evidence": [
                {
                    "source_id": doc.source_id,
                    "start": sig_start,
                    "end": sig_end,
                    "text": sig_quote,
                },
                {
                    "source_id": doc.source_id,
                    "start": 0,
                    "end": 5,
                    "text": "BAD_SLICE",
                },
            ],
            "diagnostics": {"latency_ms": 38.4},
            "billing": {"input_tokens": 556, "amount_nano_usd": 16680},
        },
        docs_by_id={doc.source_id: doc},
        end_to_end_ms=210.0,
    )
    assert res.request_id == "req_ev_01"
    assert res.receipt.status == "answered"
    assert res.receipt.quoted_text == "page_token"
    assert res.receipt.line_start == 36
    assert len(res.spans) == 1
    assert len(res.evidence_spans) == 1
    assert res.evidence_spans[0].quoted_text == sig_quote
    assert res.diagnostics_note is not None and "dropped 1 invalid evidence span" in res.diagnostics_note

    # 2. status="empty" and status="insufficient" with trailing low-confidence span -> abstained
    for raw_status in ("empty", "insufficient"):
        abstained = client.parse_response(
            data={
                "request_id": f"req_{raw_status}",
                "model": "osp-gen1",
                "status": raw_status,
                "spans": [
                    {
                        "source_id": doc.source_id,
                        "start": tok_start,
                        "end": tok_end,
                        "text": "page_token",
                        "score": 0.12,
                    }
                ],
                "diagnostics": {"latency_ms": 22.0},
                "billing": {"input_tokens": 200, "amount_nano_usd": 6000},
            },
            docs_by_id={doc.source_id: doc},
            end_to_end_ms=95.0,
        )
        assert abstained.receipt.status == "abstained"
        assert abstained.answer is None
        assert abstained.spans == ()
        assert abstained.evidence_spans == ()
        assert abstained.error_message is None
        assert abstained.api_status == raw_status
        assert abstained.diagnostics_note is not None
        assert f"api_status={raw_status}" in abstained.diagnostics_note
        assert "ignored 1 low-confidence span" in abstained.diagnostics_note

    # 3. Explicit status="error" -> error (not abstained)
    err_res = client.parse_response(
        data={"request_id": "req_err", "model": "osp-gen1", "status": "error", "spans": []},
        docs_by_id={doc.source_id: doc},
        end_to_end_ms=40.0,
    )
    assert err_res.receipt.status == "error"
    assert err_res.error_message == "unexpected_api_status:error"

    # 4. Malformed status="answered" with 0 spans -> error (not abstained)
    zero_res = client.parse_response(
        data={"request_id": "req_zero", "model": "osp-gen1", "status": "answered", "spans": []},
        docs_by_id={doc.source_id: doc},
        end_to_end_ms=40.0,
    )
    assert zero_res.receipt.status == "error"
    assert zero_res.error_message == "missing_spans_for_status:answered"
