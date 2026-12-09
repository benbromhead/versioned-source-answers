"""Benchmark runner for versioned-source-answers (fixture replay and optional live mode)."""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .corpus import ARMS, InputManifest, SourceDocument, default_fixtures_dir, load_input_manifest, select_arm_sources
from .evaluator import CaseMetricRow, evaluate_case, load_gold, summarize_arm
from .live_client import (
    DEFAULT_EFFORT,
    DEFAULT_MAX_CALLS,
    DEFAULT_MODEL,
    LaniusClient,
    LiveApiError,
    load_live_config,
)
from .receipts import EvidenceReceipt, build_receipt

SUPPORTED_VARIANTS = ("versioned",)


def _load_replay_responses(fixtures_dir: Path) -> dict[str, Any]:
    return json.loads((fixtures_dir / "replay_responses.json").read_text(encoding="utf-8"))


def _execute_fixture_case(
    *,
    arm: str,
    case_id: str,
    sources: list[SourceDocument],
    replay_arm: dict[str, Any],
) -> tuple[EvidenceReceipt, str | None, SourceDocument | None, float]:
    """Execute one deterministic synthetic fixture replay case using only arm-visible sources."""
    started = time.perf_counter()
    entry = replay_arm[case_id]
    docs_by_id = {doc.source_id: doc for doc in sources}
    status = str(entry["status"])
    source_id = entry.get("source_id")
    submitted_doc = docs_by_id.get(source_id) if source_id is not None else None

    if status == "answered" and submitted_doc is not None:
        receipt = build_receipt(
            status="answered",
            submitted_text=submitted_doc.text,
            source_id=submitted_doc.source_id,
            package=submitted_doc.package,
            version=submitted_doc.version,
            tag=submitted_doc.tag,
            repo=submitted_doc.repo,
            commit=submitted_doc.commit,
            path=submitted_doc.path,
            source_kind=submitted_doc.source_kind,
            start=entry.get("start"),
            end=entry.get("end"),
            quoted_text=entry.get("quoted_text"),
        )
    elif status == "answered":
        receipt = build_receipt(
            status="answered",
            source_id=source_id,
            start=entry.get("start"),
            end=entry.get("end"),
            quoted_text=entry.get("quoted_text"),
        )
    else:
        receipt = build_receipt(status=status)

    elapsed_ms = round((time.perf_counter() - started) * 1000.0, 3)
    return receipt, entry.get("answer"), submitted_doc, elapsed_ms


def run_benchmark(
    *,
    variant: str = "versioned",
    mode: str = "fixture",
    arms: tuple[str, ...] = ARMS,
    fixtures_dir: Path | None = None,
    max_calls: int = DEFAULT_MAX_CALLS,
    model: str = DEFAULT_MODEL,
    effort: str = DEFAULT_EFFORT,
) -> dict[str, Any]:
    """Run the versioned-source-answers comparison in fixture or live mode."""
    if variant not in SUPPORTED_VARIANTS:
        raise ValueError(
            f"Unsupported variant {variant!r}; expected one of {SUPPORTED_VARIANTS}"
        )
    if mode not in ("fixture", "live"):
        raise ValueError(f"Unsupported mode {mode!r}; expected 'fixture' or 'live'")
    for arm in arms:
        if arm not in ARMS:
            raise ValueError(f"Unknown arm {arm!r}; expected subset of {ARMS}")

    base_dir = fixtures_dir if fixtures_dir is not None else default_fixtures_dir()
    # Step 1: Load ONLY unlabelled manifest inputs before running any arm.
    manifest: InputManifest = load_input_manifest(base_dir)

    client: LaniusClient | None = None
    replay_data: dict[str, Any] | None = None
    if mode == "live":
        config = load_live_config(max_calls=max_calls, model=model, effort=effort)
        requested_calls = len(arms) * len(manifest.cases)
        if requested_calls > config.max_calls:
            raise LiveApiError(
                f"Requested {requested_calls} live API calls "
                f"({len(arms)} arms x {len(manifest.cases)} cases), which exceeds "
                f"--max-calls={config.max_calls}. Pass --arms to run fewer arms or "
                f"raise --max-calls explicitly."
            )
        client = LaniusClient(config)
    else:
        replay_data = _load_replay_responses(base_dir)

    # Step 2: Execute all selected arms without access to gold.json.
    raw_executions: list[dict[str, Any]] = []
    for arm in arms:
        for case in manifest.cases:
            context_sources = select_arm_sources(manifest, case.package, arm)
            lockfile_reads = 0 if arm == "docs-only" else 1
            if mode == "fixture":
                assert replay_data is not None
                receipt, answer, submitted_doc, elapsed_ms = _execute_fixture_case(
                    arm=arm,
                    case_id=case.case_id,
                    sources=context_sources,
                    replay_arm=replay_data["arms"][arm],
                )
                raw_executions.append(
                    {
                        "case_id": case.case_id,
                        "arm": arm,
                        "model": None,
                        "version": "fixture-replay-v1",
                        "receipt": receipt,
                        "answer": answer,
                        "submitted_doc": submitted_doc,
                        "context_sources": context_sources,
                        "end_to_end_ms": elapsed_ms,
                        "provider_latency_ms": None,
                        "tool_calls": lockfile_reads + 1,
                        "input_uncached_tokens": None,
                        "input_cached_tokens": None,
                        "output_tokens": None,
                        "selector_tokens": None,
                        "measured_cost": None,
                        "error_message": None,
                        "spans": (receipt,) if receipt.status == "answered" else (),
                        "evidence_spans": (),
                        "request_id": None,
                        "api_status": None,
                        "diagnostics_note": None,
                    }
                )
            else:
                assert client is not None
                live_res = client.extract(case.question, context_sources)
                docs_by_id = {d.source_id: d for d in context_sources}
                submitted_doc = (
                    docs_by_id.get(live_res.receipt.source_id)
                    if live_res.receipt.source_id is not None
                    else None
                )
                raw_executions.append(
                    {
                        "case_id": case.case_id,
                        "arm": arm,
                        "model": live_res.model,
                        "version": "live-extract-v1",
                        "receipt": live_res.receipt,
                        "answer": live_res.answer,
                        "submitted_doc": submitted_doc,
                        "context_sources": context_sources,
                        "end_to_end_ms": live_res.end_to_end_ms,
                        "provider_latency_ms": live_res.provider_latency_ms,
                        "tool_calls": lockfile_reads + 1,
                        "input_uncached_tokens": live_res.input_uncached_tokens,
                        "input_cached_tokens": None,
                        "output_tokens": None,
                        "selector_tokens": None,
                        "measured_cost": live_res.measured_cost,
                        "error_message": live_res.error_message,
                        "spans": live_res.spans,
                        "evidence_spans": live_res.evidence_spans,
                        "request_id": live_res.request_id,
                        "api_status": live_res.api_status,
                        "diagnostics_note": live_res.diagnostics_note,
                    }
                )

    # Step 3: Load gold.json ONLY after all arms have finished executing.
    gold_by_id = load_gold(base_dir)
    rows: list[CaseMetricRow] = []
    for item in raw_executions:
        gold_case = gold_by_id[item["case_id"]]
        row = evaluate_case(
            case_id=item["case_id"],
            arm=item["arm"],
            mode=mode,
            model=item["model"],
            version=item["version"],
            gold=gold_case,
            receipt=item["receipt"],
            answer=item["answer"],
            submitted_doc=item["submitted_doc"],
            context_sources=item["context_sources"],
            end_to_end_ms=item["end_to_end_ms"],
            provider_latency_ms=item["provider_latency_ms"],
            tool_calls=item["tool_calls"],
            input_uncached_tokens=item["input_uncached_tokens"],
            input_cached_tokens=item["input_cached_tokens"],
            output_tokens=item["output_tokens"],
            selector_tokens=item["selector_tokens"],
            measured_cost=item["measured_cost"],
            error_message=item["error_message"],
            spans=item["spans"],
            evidence_spans=item["evidence_spans"],
            request_id=item["request_id"],
            api_status=item["api_status"],
            diagnostics_note=item["diagnostics_note"],
        )
        rows.append(row)

    arm_summaries = {
        arm: summarize_arm([r for r in rows if r.arm == arm]) for arm in arms
    }

    lockfile_summary = {
        pkg_name: {
            "pinned_version": pkg.version,
            "pinned_tag": pkg.tag,
            "pinned_commit": pkg.commit,
            "repo": pkg.repo,
            "latest_catalog_version": next(
                (
                    d.version
                    for d in manifest.documents.values()
                    if d.package == pkg_name and d.is_latest
                ),
                None,
            ),
        }
        for pkg_name, pkg in manifest.lockfile.packages.items()
    }

    return {
        "variant": variant,
        "fixture_id": manifest.fixture_id,
        "mode": mode,
        "run_label": (
            "synthetic fixture replay" if mode == "fixture" else "live Lanius API run"
        ),
        "live_api_executed": mode == "live",
        "live_status": "live executed" if mode == "live" else "live not run",
        "condition": (
            "controlled local synthetic fixture replay (not live model output)"
            if mode == "fixture"
            else f"controlled live Lanius /v1/extract run (model={model}, effort={effort})"
        ),
        "executed_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "text_normalization": manifest.text_normalization,
        "lockfile": {
            "project": manifest.lockfile.project,
            "packages": lockfile_summary,
        },
        "arms": list(arms),
        "summary": arm_summaries,
        "cases": [r.to_dict() for r in rows],
    }
