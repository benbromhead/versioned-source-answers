"""Command-line interface for versioned-source-answers."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Sequence

from .corpus import ARMS
from .live_client import DEFAULT_EFFORT, DEFAULT_MAX_CALLS, DEFAULT_MODEL, LiveApiError
from .runner import SUPPORTED_VARIANTS, run_benchmark


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m demo",
        description=(
            "Compare unpinned docs-only, lockfile-pinned code-only, and "
            "lockfile-pinned docs + source with exact verified span receipts."
        ),
    )
    parser.add_argument(
        "variant",
        choices=SUPPORTED_VARIANTS,
        help="Scenario to run (default: versioned).",
    )
    parser.add_argument(
        "--mode",
        choices=("fixture", "live"),
        default="fixture",
        help="Run offline synthetic fixture replay (default) or explicit opt-in live Lanius API.",
    )
    parser.add_argument(
        "--arms",
        nargs="+",
        choices=ARMS,
        default=list(ARMS),
        help="Subset of comparison arms to run.",
    )
    parser.add_argument(
        "--max-calls",
        type=int,
        default=DEFAULT_MAX_CALLS,
        help=f"Maximum live API calls allowed in --mode live (default: {DEFAULT_MAX_CALLS}).",
    )
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL,
        help=f"Lanius model for --mode live (default: {DEFAULT_MODEL}).",
    )
    parser.add_argument(
        "--effort",
        choices=("fast", "auto", "max"),
        default=DEFAULT_EFFORT,
        help=f"Lanius effort setting for --mode live (default: {DEFAULT_EFFORT}).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="as_json",
        help="Print full machine-readable JSON results to stdout.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="Optional path to write full JSON results.",
    )
    return parser


def _format_rate(val: float | None) -> str:
    if val is None:
        return "n/a"
    return f"{val * 100:.1f}%"


def render_text_report(result: dict[str, Any]) -> str:
    """Render a concise, human-readable comparison report with verified receipts."""
    lines: list[str] = []
    lines.append("=" * 82)
    lines.append(
        f"versioned-source-answers | variant={result['variant']} | "
        f"mode={result['mode']} ({result['run_label']}; {result['live_status']})"
    )
    lines.append("=" * 82)
    lines.append(f"Condition: {result['condition']}")
    lines.append(f"Offsets:   {result['text_normalization']}")
    lines.append("")

    lines.append(f"Lockfile ({result['lockfile']['project']}):")
    for pkg, info in result["lockfile"]["packages"].items():
        lines.append(
            f"  - {pkg}: pinned {info['pinned_tag']} "
            f"(commit {info['pinned_commit'][:12]}) | "
            f"latest in catalog: v{info['latest_catalog_version']}"
        )
    lines.append("")

    header = (
        f"{'Arm':<24} {'Pass':>6} {'ValidSpan':>10} {'RightEvid':>10} "
        f"{'Abstain':>8} {'WrongVer':>9} {'CtxChars':>9}"
    )
    lines.append("Arm Comparison Summary:")
    lines.append(header)
    lines.append("-" * len(header))
    for arm in result["arms"]:
        s = result["summary"][arm]
        pass_str = f"{s['overall_pass_count']}/{s['total_cases']}"
        span_str = f"{s['valid_spans']}/{s['emitted_spans']}"
        evid_str = f"{s['answered_correctly']}/{s['answerable_cases']}"
        abs_str = f"{s['correct_abstentions']}/{s['unanswerable_cases']}"
        lines.append(
            f"{arm:<24} {pass_str:>6} {span_str:>10} {evid_str:>10} "
            f"{abs_str:>8} {s['wrong_version_failures']:>9} "
            f"{s['total_context_chars_searched']:>9}"
        )
    lines.append("")

    lines.append("Per-Case Outcomes:")
    cases_by_id: dict[str, list[dict[str, Any]]] = {}
    for row in result["cases"]:
        cases_by_id.setdefault(row["case_id"], []).append(row)

    for case_id, arm_rows in cases_by_id.items():
        lines.append(f"  {case_id} (pinned {arm_rows[0]['package']}=={arm_rows[0]['pinned_version']}):")
        for row in arm_rows:
            loc = (
                f"{row['cited_tag']}:{row['cited_path']}:{row['cited_lines']}"
                if row["cited_path"]
                else "no span (abstained)"
            )
            lines.append(
                f"    - {row['arm']:<22} outcome={row['outcome']:<23} "
                f"valid_span={str(row['valid_span']):<5} "
                f"right_evid={str(row['right_evidence']):<5} | {loc}"
            )
    lines.append("")

    # Highlight failure vs verified pinned receipt side by side for case-01 & case-02
    lines.append("Sample Verified Receipts (Failure vs Pinned Success):")
    for target_case, target_arm, label in (
        (
            "case-01-ledgerkit-default-format",
            "docs-only",
            "FAILURE — valid slice from unpinned latest docs (wrong version)",
        ),
        (
            "case-01-ledgerkit-default-format",
            "code-only",
            "SUCCESS — lockfile-pinned source (cheaper baseline wins on context size)",
        ),
        (
            "case-02-ledgerkit-pagination-param",
            "pinned-docs-and-source",
            "SUCCESS — Unicode code-point receipt on pinned source",
        ),
        (
            "case-03-ledgerkit-csv-bom-guarantee",
            "pinned-docs-and-source",
            "SUCCESS — pinned v1.4.0 docs contract (where code-only abstained)",
        ),
        (
            "case-05-retrypolicy-jitter-v2-only",
            "pinned-docs-and-source",
            "ABSTENTION — v2.1.0-only parameter absent from pinned v1.2.0",
        ),
    ):
        match = next(
            (
                r
                for r in result["cases"]
                if r["case_id"] == target_case and r["arm"] == target_arm
            ),
            None,
        )
        if match is None:
            continue
        rec = match["receipt"]
        lines.append(f"  [{label}]")
        lines.append(
            f"    case={target_case} | arm={target_arm} | outcome={match['outcome']} | "
            f"valid_span={match['valid_span']} | right_evidence={match['right_evidence']}"
        )
        if rec["status"] == "answered":
            lines.append(
                f"    identity: {rec['repo']}@{rec['tag']} "
                f"(commit {rec['commit'][:12]}) {rec['path']} {match['cited_lines']} "
                f"offsets=[{rec['start']}, {rec['end']}) sha256={rec['submitted_text_sha256'][:16]}..."
            )
            lines.append(f"    answer:   {match['answer']}")
            quote_lines = (rec["quoted_text"] or "").splitlines()
            lines.append("    quote:")
            for qline in quote_lines[:6]:
                lines.append(f"      | {qline}")
            if len(quote_lines) > 6:
                lines.append(f"      | ... ({len(quote_lines) - 6} more lines)")
        else:
            lines.append(
                f"    identity: pinned {match['package']}=={match['pinned_version']} | status={rec['status']}"
            )

    lines.append("")
    if not result["live_api_executed"]:
        lines.append(
            "NOTE: This output is a synthetic fixture replay (live not run). "
            "Token and cost fields remain null; do not cite fixture results as live API benchmarks."
        )
    else:
        lines.append(
            "NOTE: Live Lanius API run executed. Provider compute latency and billing tokens/cost "
            "are recorded separately from client end-to-end latency in JSON output."
        )
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        result = run_benchmark(
            variant=args.variant,
            mode=args.mode,
            arms=tuple(args.arms),
            max_calls=args.max_calls,
            model=args.model,
            effort=args.effort,
        )
    except (LiveApiError, ValueError, KeyError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    if args.output is not None:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    if args.as_json:
        print(json.dumps(result, indent=2))
    else:
        print(render_text_report(result))
    return 0
