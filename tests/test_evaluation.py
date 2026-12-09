"""Tests for separating valid slice, correct evidence, correct abstention, and baselines."""

from __future__ import annotations

from demo.corpus import load_input_manifest, select_arm_sources
from demo.evaluator import evaluate_case, load_gold, summarize_arm
from demo.receipts import build_receipt
from demo.runner import run_benchmark


def test_fixture_benchmark_separates_valid_slice_right_evidence_and_abstention() -> None:
    result = run_benchmark(variant="versioned", mode="fixture")
    assert result["run_label"] == "synthetic fixture replay"
    assert result["live_api_executed"] is False
    assert result["live_status"] == "live not run"

    # Unpinned docs-only produces 100% valid slices on emitted spans yet fails all answerable cases (wrong version).
    docs_summary = result["summary"]["docs-only"]
    assert docs_summary["valid_spans"] == 5
    assert docs_summary["emitted_spans"] == 5
    assert docs_summary["valid_span_rate"] == 1.0
    assert docs_summary["answered_correctly"] == 0
    assert docs_summary["wrong_version_failures"] == 4
    assert docs_summary["false_answers_on_absent"] == 1
    assert docs_summary["correct_abstentions"] == 1
    assert docs_summary["overall_pass_count"] == 1

    # Cheaper pinned baseline (code-only) wins on context footprint and solves 3/4 answerable + 2/2 abstentions.
    code_summary = result["summary"]["code-only"]
    paired_summary = result["summary"]["pinned-docs-and-source"]
    assert code_summary["answered_correctly"] == 3
    assert code_summary["false_abstentions"] == 1
    assert code_summary["correct_abstentions"] == 2
    assert code_summary["overall_pass_count"] == 5
    assert code_summary["total_context_chars_searched"] < paired_summary["total_context_chars_searched"]
    assert code_summary["total_context_files_searched"] < paired_summary["total_context_files_searched"]

    # Pinned docs + source resolves all 6 fixture cases cleanly (4 answerable + 2 abstentions).
    assert paired_summary["answered_correctly"] == 4
    assert paired_summary["correct_abstentions"] == 2
    assert paired_summary["overall_pass_count"] == 6
    assert paired_summary["wrong_version_failures"] == 0

    # Fixture replay must never invent token or cost measurements.
    for arm_summary in result["summary"].values():
        assert arm_summary["total_input_uncached_tokens"] is None
        assert arm_summary["total_measured_cost"] is None
        assert arm_summary["tokens_per_success"] is None


def test_abstaining_on_everything_does_not_score_as_success() -> None:
    manifest = load_input_manifest()
    gold = load_gold()
    rows = []
    for case in manifest.cases:
        sources = select_arm_sources(manifest, case.package, "code-only")
        row = evaluate_case(
            case_id=case.case_id,
            arm="always-abstain-check",
            mode="fixture",
            model=None,
            version="test",
            gold=gold[case.case_id],
            receipt=build_receipt(status="abstained"),
            answer=None,
            submitted_doc=None,
            context_sources=sources,
            end_to_end_ms=0.1,
        )
        rows.append(row)
    summary = summarize_arm(rows)
    assert summary["answerable_recall"] == 0.0
    assert summary["answerable_coverage"] == 0.0
    assert summary["false_abstentions"] == 4
    assert summary["correct_abstentions"] == 2
    assert summary["overall_pass_count"] == 2


def test_distinct_error_ambiguous_invalid_span_and_irrelevant_quote_outcomes() -> None:
    manifest = load_input_manifest()
    gold = load_gold()["case-01-ledgerkit-default-format"]
    doc = manifest.documents["ledgerkit@v1.4.0:src/ledgerkit/exporter.py"]
    sources = [doc]

    # 1. Valid slice from the right version, but irrelevant quote -> wrong_evidence (NOT correct!)
    irrelevant = "class LedgerEntry:"
    start = doc.text.index(irrelevant)
    irr_receipt = build_receipt(
        status="answered",
        submitted_text=doc.text,
        source_id=doc.source_id,
        package=doc.package,
        version=doc.version,
        tag=doc.tag,
        repo=doc.repo,
        commit=doc.commit,
        path=doc.path,
        source_kind=doc.source_kind,
        start=start,
        end=start + len(irrelevant),
        quoted_text=irrelevant,
    )
    irr_row = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="fixture",
        model=None,
        version="test",
        gold=gold,
        receipt=irr_receipt,
        answer="LedgerEntry",
        submitted_doc=doc,
        context_sources=sources,
        end_to_end_ms=0.1,
    )
    assert irr_row.valid_span is True
    assert irr_row.right_evidence is False
    assert irr_row.outcome == "wrong_evidence"

    # 2. Invalid span (mismatched quote) -> invalid_span
    bad_receipt = build_receipt(
        status="answered",
        submitted_text=doc.text,
        source_id=doc.source_id,
        package=doc.package,
        version=doc.version,
        tag=doc.tag,
        repo=doc.repo,
        commit=doc.commit,
        path=doc.path,
        source_kind=doc.source_kind,
        start=0,
        end=5,
        quoted_text="WRONG",
    )
    bad_row = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="fixture",
        model=None,
        version="test",
        gold=gold,
        receipt=bad_receipt,
        answer="WRONG",
        submitted_doc=doc,
        context_sources=sources,
        end_to_end_ms=0.1,
    )
    assert bad_row.valid_span is False
    assert bad_row.right_evidence is False
    assert bad_row.outcome == "invalid_span"

    # 3. Error and ambiguous recorded distinctly
    err_row = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version=None,
        gold=gold,
        receipt=build_receipt(status="error"),
        answer=None,
        submitted_doc=None,
        context_sources=sources,
        end_to_end_ms=50.0,
        error_message="HTTP 503",
    )
    assert err_row.outcome == "error"
    assert err_row.valid_span is None

    amb_row = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version=None,
        gold=gold,
        receipt=build_receipt(status="ambiguous"),
        answer=None,
        submitted_doc=None,
        context_sources=sources,
        end_to_end_ms=50.0,
    )
    assert amb_row.outcome == "ambiguous"
    assert amb_row.valid_span is None
