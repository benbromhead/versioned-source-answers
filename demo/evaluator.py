"""Evaluation and metric reporting for versioned source answers.

Strictly separates:
  1. valid_span (receipt offsets, digest, exact slice, 1-based lines)
  2. right_evidence (pinned package/version/commit + acceptable evidence quote)
  3. correct_abstention (abstaining when pinned version lacks the requested feature)
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from .corpus import SourceDocument, default_fixtures_dir
from .receipts import EvidenceReceipt, verify_receipt


@dataclass(frozen=True)
class AcceptableEvidence:
    source_id: str
    required_substrings: tuple[str, ...]


@dataclass(frozen=True)
class GoldCase:
    """Hand-labelled gold expectation kept separate from input manifest."""

    case_id: str
    expected_status: str
    expected_package: str
    expected_version: str
    expected_tag: str
    expected_commit: str
    expected_answer: str | None
    acceptable_evidence: tuple[AcceptableEvidence, ...]
    trap_version: str | None
    notes: str


@dataclass(frozen=True)
class CaseMetricRow:
    """Per-case evaluation row matching the shared metric reporting schema."""

    case_id: str
    arm: str
    mode: str
    model: str | None
    version: str | None
    outcome: str
    valid_span: bool | None
    right_evidence: bool | None
    abstained: bool
    end_to_end_ms: float | None
    provider_latency_ms: float | None
    tool_calls: int
    input_uncached_tokens: int | None
    input_cached_tokens: int | None
    output_tokens: int | None
    selector_tokens: int | None
    measured_cost: float | None
    package: str
    expected_status: str
    pinned_version: str
    cited_version: str | None
    cited_tag: str | None
    cited_commit: str | None
    cited_path: str | None
    cited_lines: str | None
    context_files_searched: int
    context_chars_searched: int
    answer: str | None
    receipt: dict[str, Any]
    validation_errors: tuple[str, ...] = ()
    error_message: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def load_gold(fixtures_dir: Path | None = None) -> dict[str, GoldCase]:
    """Load fixtures/gold.json strictly for post-run scoring."""
    base = fixtures_dir if fixtures_dir is not None else default_fixtures_dir()
    data = json.loads((base / "gold.json").read_text(encoding="utf-8"))
    gold: dict[str, GoldCase] = {}
    for case_id, item in data["cases"].items():
        evidence = tuple(
            AcceptableEvidence(
                source_id=str(ev["source_id"]),
                required_substrings=tuple(str(s) for s in ev["required_substrings"]),
            )
            for ev in item["acceptable_evidence"]
        )
        gold[case_id] = GoldCase(
            case_id=case_id,
            expected_status=str(item["expected_status"]),
            expected_package=str(item["expected_package"]),
            expected_version=str(item["expected_version"]),
            expected_tag=str(item["expected_tag"]),
            expected_commit=str(item["expected_commit"]),
            expected_answer=item["expected_answer"],
            acceptable_evidence=evidence,
            trap_version=item["trap_version"],
            notes=str(item["notes"]),
        )
    return gold


def _matches_acceptable_evidence(
    receipt: EvidenceReceipt,
    gold: GoldCase,
) -> bool:
    if (
        receipt.package != gold.expected_package
        or receipt.version != gold.expected_version
        or receipt.commit != gold.expected_commit
    ):
        return False
    quoted = receipt.quoted_text or ""
    for acceptable in gold.acceptable_evidence:
        if receipt.source_id == acceptable.source_id and all(
            sub in quoted for sub in acceptable.required_substrings
        ):
            return True
    return False


def evaluate_case(
    *,
    case_id: str,
    arm: str,
    mode: str,
    model: str | None,
    version: str | None,
    gold: GoldCase,
    receipt: EvidenceReceipt,
    answer: str | None,
    submitted_doc: SourceDocument | None,
    context_sources: list[SourceDocument],
    end_to_end_ms: float | None,
    provider_latency_ms: float | None = None,
    tool_calls: int = 1,
    input_uncached_tokens: int | None = None,
    input_cached_tokens: int | None = None,
    output_tokens: int | None = None,
    selector_tokens: int | None = None,
    measured_cost: float | None = None,
    error_message: str | None = None,
) -> CaseMetricRow:
    """Evaluate a single arm output against gold while separating slice validity from correctness."""
    submitted_text = submitted_doc.text if submitted_doc is not None else None
    validation = verify_receipt(receipt, submitted_text)

    cited_lines: str | None = None
    if receipt.line_start is not None and receipt.line_end is not None:
        cited_lines = (
            f"L{receipt.line_start}"
            if receipt.line_start == receipt.line_end
            else f"L{receipt.line_start}-L{receipt.line_end}"
        )

    valid_span: bool | None
    right_evidence: bool | None
    abstained = receipt.status == "abstained"

    if receipt.status == "error":
        outcome = "error"
        valid_span = None
        right_evidence = False
    elif receipt.status == "ambiguous":
        outcome = "ambiguous"
        valid_span = None
        right_evidence = False
    elif receipt.status == "abstained":
        valid_span = None if validation.is_valid else False
        if gold.expected_status == "abstained":
            outcome = "correct_abstention"
            right_evidence = None
        else:
            outcome = "false_abstention"
            right_evidence = False
    else:
        # receipt.status == "answered"
        valid_span = validation.is_valid
        if not validation.is_valid:
            outcome = "invalid_span"
            right_evidence = False
        elif gold.expected_status == "abstained":
            outcome = "false_answer_on_absent"
            right_evidence = False
        elif (
            receipt.package != gold.expected_package
            or receipt.version != gold.expected_version
            or receipt.commit != gold.expected_commit
        ):
            outcome = "wrong_version_evidence"
            right_evidence = False
        elif _matches_acceptable_evidence(receipt, gold):
            outcome = "correct_evidence"
            right_evidence = True
        else:
            outcome = "wrong_evidence"
            right_evidence = False

    return CaseMetricRow(
        case_id=case_id,
        arm=arm,
        mode=mode,
        model=model,
        version=version,
        outcome=outcome,
        valid_span=valid_span,
        right_evidence=right_evidence,
        abstained=abstained,
        end_to_end_ms=end_to_end_ms,
        provider_latency_ms=provider_latency_ms,
        tool_calls=tool_calls,
        input_uncached_tokens=input_uncached_tokens,
        input_cached_tokens=input_cached_tokens,
        output_tokens=output_tokens,
        selector_tokens=selector_tokens,
        measured_cost=measured_cost,
        package=gold.expected_package,
        expected_status=gold.expected_status,
        pinned_version=gold.expected_version,
        cited_version=receipt.version,
        cited_tag=receipt.tag,
        cited_commit=receipt.commit,
        cited_path=receipt.path,
        cited_lines=cited_lines,
        context_files_searched=len(context_sources),
        context_chars_searched=sum(len(d.text) for d in context_sources),
        answer=answer,
        receipt=receipt.to_dict(),
        validation_errors=validation.reasons,
        error_message=error_message,
    )


def summarize_arm(rows: list[CaseMetricRow]) -> dict[str, Any]:
    """Compute arm-level summary metrics without conflating slice validity, evidence, and abstention."""
    total = len(rows)
    answerable = [r for r in rows if r.expected_status == "answered"]
    unanswerable = [r for r in rows if r.expected_status == "abstained"]

    answered_correctly = sum(1 for r in rows if r.outcome == "correct_evidence")
    correct_abstentions = sum(1 for r in rows if r.outcome == "correct_abstention")
    wrong_version_failures = sum(
        1 for r in rows if r.outcome == "wrong_version_evidence"
    )
    false_abstentions = sum(1 for r in rows if r.outcome == "false_abstention")
    false_answers_on_absent = sum(
        1 for r in rows if r.outcome == "false_answer_on_absent"
    )
    invalid_spans = sum(1 for r in rows if r.outcome == "invalid_span")
    ambiguous_cases = sum(1 for r in rows if r.outcome == "ambiguous")
    errors = sum(1 for r in rows if r.outcome == "error")

    emitted_spans = [r for r in rows if r.valid_span is not None]
    valid_spans = sum(1 for r in emitted_spans if r.valid_span is True)

    answerable_non_abstain_valid = sum(
        1 for r in answerable if not r.abstained and r.valid_span is True
    )
    overall_pass = answered_correctly + correct_abstentions

    measured_tokens = [
        r.input_uncached_tokens
        for r in rows
        if r.input_uncached_tokens is not None
    ]
    total_tokens = sum(measured_tokens) if measured_tokens else None
    measured_costs = [
        r.measured_cost for r in rows if r.measured_cost is not None
    ]
    total_cost = round(sum(measured_costs), 9) if measured_costs else None
    tokens_per_success = (
        round(total_tokens / overall_pass, 2)
        if total_tokens is not None and overall_pass > 0
        else None
    )

    return {
        "total_cases": total,
        "answerable_cases": len(answerable),
        "unanswerable_cases": len(unanswerable),
        "answered_correctly": answered_correctly,
        "correct_abstentions": correct_abstentions,
        "overall_pass_count": overall_pass,
        "overall_pass_rate": round(overall_pass / total, 4) if total else None,
        "answerable_recall": (
            round(answered_correctly / len(answerable), 4) if answerable else None
        ),
        "answerable_coverage": (
            round(answerable_non_abstain_valid / len(answerable), 4)
            if answerable
            else None
        ),
        "abstention_accuracy": (
            round(correct_abstentions / len(unanswerable), 4)
            if unanswerable
            else None
        ),
        "emitted_spans": len(emitted_spans),
        "valid_spans": valid_spans,
        "valid_span_rate": (
            round(valid_spans / len(emitted_spans), 4) if emitted_spans else None
        ),
        "wrong_version_failures": wrong_version_failures,
        "false_abstentions": false_abstentions,
        "false_answers_on_absent": false_answers_on_absent,
        "invalid_spans": invalid_spans,
        "ambiguous_cases": ambiguous_cases,
        "errors": errors,
        "total_context_files_searched": sum(r.context_files_searched for r in rows),
        "total_context_chars_searched": sum(r.context_chars_searched for r in rows),
        "total_input_uncached_tokens": total_tokens,
        "total_measured_cost": total_cost,
        "tokens_per_success": tokens_per_success,
    }
