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


def test_case_02_tight_signature_span_passes_while_wrong_line_and_wrong_version_fail() -> None:
    manifest = load_input_manifest()
    gold = load_gold()["case-02-ledgerkit-pagination-param"]
    pinned_src = manifest.documents["ledgerkit@v1.4.0:src/ledgerkit/exporter.py"]
    v2_docs = manifest.documents["ledgerkit@v2.0.0:docs/api.md"]

    # 1. Exact atomic 'page_token' on pinned v1.4.0 signature line L36 -> PASS
    l36_anchor = "page_token: str | None = None"
    tok_start = pinned_src.text.index(l36_anchor)
    tok_end = tok_start + len("page_token")
    tight_receipt = build_receipt(
        status="answered",
        submitted_text=pinned_src.text,
        source_id=pinned_src.source_id,
        package=pinned_src.package,
        version=pinned_src.version,
        tag=pinned_src.tag,
        repo=pinned_src.repo,
        commit=pinned_src.commit,
        path=pinned_src.path,
        source_kind=pinned_src.source_kind,
        start=tok_start,
        end=tok_end,
        quoted_text="page_token",
    )
    assert tight_receipt.line_start == 36
    row_ok = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=gold,
        receipt=tight_receipt,
        answer="page_token",
        submitted_doc=pinned_src,
        context_sources=[pinned_src],
        end_to_end_ms=100.0,
        request_id="req_case02_tight",
    )
    assert row_ok.valid_span is True
    assert row_ok.right_evidence is True
    assert row_ok.outcome == "correct_evidence"
    assert row_ok.to_dict()["request_id"] == "req_case02_tight"

    # 2. 'page_token' from comment line L32 (outside signature lines L33-L38) -> FAIL (wrong_evidence)
    comment_start = pinned_src.text.index("opaque page_token") + len("opaque ")
    comment_end = comment_start + len("page_token")
    comment_receipt = build_receipt(
        status="answered",
        submitted_text=pinned_src.text,
        source_id=pinned_src.source_id,
        package=pinned_src.package,
        version=pinned_src.version,
        tag=pinned_src.tag,
        repo=pinned_src.repo,
        commit=pinned_src.commit,
        path=pinned_src.path,
        source_kind=pinned_src.source_kind,
        start=comment_start,
        end=comment_end,
        quoted_text="page_token",
    )
    assert comment_receipt.line_start == 32
    row_comment = evaluate_case(
        case_id=gold.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=gold,
        receipt=comment_receipt,
        answer="page_token",
        submitted_doc=pinned_src,
        context_sources=[pinned_src],
        end_to_end_ms=100.0,
    )
    assert row_comment.valid_span is True
    assert row_comment.right_evidence is False
    assert row_comment.outcome == "wrong_evidence"

    # 3. Wrong-version v2.0.0 span (even mentioning page_token) -> FAIL (wrong_version_evidence)
    v2_start = v2_docs.text.index("page_token")
    v2_end = v2_start + len("page_token")
    v2_receipt = build_receipt(
        status="answered",
        submitted_text=v2_docs.text,
        source_id=v2_docs.source_id,
        package=v2_docs.package,
        version=v2_docs.version,
        tag=v2_docs.tag,
        repo=v2_docs.repo,
        commit=v2_docs.commit,
        path=v2_docs.path,
        source_kind=v2_docs.source_kind,
        start=v2_start,
        end=v2_end,
        quoted_text="page_token",
    )
    row_v2 = evaluate_case(
        case_id=gold.case_id,
        arm="docs-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=gold,
        receipt=v2_receipt,
        answer="page_token",
        submitted_doc=v2_docs,
        context_sources=[v2_docs],
        end_to_end_ms=100.0,
    )
    assert row_v2.valid_span is True
    assert row_v2.right_evidence is False
    assert row_v2.outcome == "wrong_version_evidence"


def test_partial_defaults_stay_strict_unless_multi_span_or_evidence_covers_all_and_case_03_stays_miss() -> None:
    manifest = load_input_manifest()
    gold_by_id = load_gold()

    # case-01: partial 1-param span MUST fail
    g1 = gold_by_id["case-01-ledgerkit-default-format"]
    src1 = manifest.documents["ledgerkit@v1.4.0:src/ledgerkit/exporter.py"]
    q1 = 'format: str = "csv"'
    s1 = src1.text.index(q1)
    r1 = build_receipt(
        status="answered",
        submitted_text=src1.text,
        source_id=src1.source_id,
        package=src1.package,
        version=src1.version,
        tag=src1.tag,
        repo=src1.repo,
        commit=src1.commit,
        path=src1.path,
        source_kind=src1.source_kind,
        start=s1,
        end=s1 + len(q1),
        quoted_text=q1,
    )
    partial_row = evaluate_case(
        case_id=g1.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=g1,
        receipt=r1,
        answer=q1,
        submitted_doc=src1,
        context_sources=[src1],
        end_to_end_ms=100.0,
    )
    assert partial_row.valid_span is True
    assert partial_row.right_evidence is False
    assert partial_row.outcome == "wrong_evidence"

    # case-01: verified surrounding evidence span capturing both defaults -> PASS
    ev_quote = 'def export_entries(\n    ledger: Iterable[LedgerEntry],\n    *,\n    format: str = "csv",\n    include_pending: bool = False,\n) -> str:'
    ev_start = src1.text.index(ev_quote)
    ev_rec = build_receipt(
        status="answered",
        submitted_text=src1.text,
        source_id=src1.source_id,
        package=src1.package,
        version=src1.version,
        tag=src1.tag,
        repo=src1.repo,
        commit=src1.commit,
        path=src1.path,
        source_kind=src1.source_kind,
        start=ev_start,
        end=ev_start + len(ev_quote),
        quoted_text=ev_quote,
    )
    ev_row = evaluate_case(
        case_id=g1.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=g1,
        receipt=r1,
        answer=q1,
        submitted_doc=src1,
        context_sources=[src1],
        end_to_end_ms=100.0,
        spans=(r1,),
        evidence_spans=(ev_rec,),
    )
    assert ev_row.valid_span is True
    assert ev_row.right_evidence is True
    assert ev_row.outcome == "correct_evidence"
    assert len(ev_row.evidence_spans) == 1

    # case-01: multi-span capturing both defaults -> PASS
    q2 = "include_pending: bool = False"
    s2 = src1.text.index(q2)
    r2 = build_receipt(
        status="answered",
        submitted_text=src1.text,
        source_id=src1.source_id,
        package=src1.package,
        version=src1.version,
        tag=src1.tag,
        repo=src1.repo,
        commit=src1.commit,
        path=src1.path,
        source_kind=src1.source_kind,
        start=s2,
        end=s2 + len(q2),
        quoted_text=q2,
    )
    multi_row = evaluate_case(
        case_id=g1.case_id,
        arm="code-only",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=g1,
        receipt=r1,
        answer=f"{q1}; {q2}",
        submitted_doc=src1,
        context_sources=[src1],
        end_to_end_ms=100.0,
        spans=(r1, r2),
    )
    assert multi_row.valid_span is True
    assert multi_row.right_evidence is True
    assert multi_row.outcome == "correct_evidence"

    # case-03: abstention MUST remain false_abstention
    g3 = gold_by_id["case-03-ledgerkit-csv-bom-guarantee"]
    row3 = evaluate_case(
        case_id=g3.case_id,
        arm="pinned-docs-and-source",
        mode="live",
        model="osp-gen1",
        version="live-extract-v1",
        gold=g3,
        receipt=build_receipt(status="abstained"),
        answer=None,
        submitted_doc=None,
        context_sources=select_arm_sources(manifest, "ledgerkit", "pinned-docs-and-source"),
        end_to_end_ms=100.0,
    )
    assert row3.abstained is True
    assert row3.right_evidence is False
    assert row3.outcome == "false_abstention"
