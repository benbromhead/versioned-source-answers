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
