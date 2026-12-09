"""Tests for EvidenceReceipt invariants, Unicode code-point offsets, and line derivation."""

from __future__ import annotations

from demo.corpus import load_input_manifest
from demo.receipts import (
    EvidenceReceipt,
    build_receipt,
    compute_text_sha256,
    derive_line_range,
    normalize_text,
    verify_receipt,
)


def test_unicode_code_point_offsets_distinct_from_utf8_and_utf16() -> None:
    manifest = load_input_manifest()
    doc = manifest.documents["ledgerkit@v1.4.0:src/ledgerkit/exporter.py"]
    target = (
        "def list_entries(\n"
        "    ledger: list[LedgerEntry],\n"
        "    *,\n"
        "    page_token: str | None = None,\n"
        "    limit: int = 50,\n"
        ") -> tuple[list[LedgerEntry], str | None]:"
    )
    start = doc.text.index(target)
    end = start + len(target)

    # Confirm the preceding comment includes astral & multi-byte Unicode so all three coordinate systems differ.
    utf8_start = len(doc.text[:start].encode("utf-8"))
    utf16_start = len(doc.text[:start].encode("utf-16-le")) // 2
    assert start != utf8_start
    assert start != utf16_start
    assert utf16_start != utf8_start

    receipt = build_receipt(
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
        end=end,
        quoted_text=target,
    )
    validation = verify_receipt(receipt, doc.text)
    assert validation.is_valid
    assert 0 <= receipt.start < receipt.end <= len(doc.text)
    assert doc.text[receipt.start : receipt.end] == receipt.quoted_text
    assert (receipt.line_start, receipt.line_end) == (33, 38)

    # Passing UTF-8 byte offsets instead of Unicode code-point offsets MUST fail validation.
    wrong_utf8_receipt = build_receipt(
        status="answered",
        submitted_text=doc.text,
        source_id=doc.source_id,
        start=utf8_start,
        end=utf8_start + len(target.encode("utf-8")),
        quoted_text=target,
    )
    assert not verify_receipt(wrong_utf8_receipt, doc.text).is_valid


def test_derive_line_range_boundaries_and_crlf_normalization() -> None:
    raw = "first\r\nsecond\rthird\n"
    norm = normalize_text(raw)
    assert norm == "first\nsecond\nthird\n"
    assert derive_line_range(norm, 0, 5) == (1, 1)
    assert derive_line_range(norm, 0, 6) == (1, 1)
    assert derive_line_range(norm, 0, 7) == (1, 2)
    assert derive_line_range(norm, 6, 12) == (2, 2)
    assert derive_line_range(norm, 13, 18) == (3, 3)


def test_verify_receipt_rejects_broken_invariants() -> None:
    text = "alpha\nbeta\ngamma\n"
    good = build_receipt(
        status="answered",
        submitted_text=text,
        source_id="s0",
        start=6,
        end=10,
        quoted_text="beta",
    )
    assert verify_receipt(good, text).is_valid

    # Digest mismatch
    bad_digest = EvidenceReceipt(**{**good.to_dict(), "submitted_text_sha256": "0" * 64})
    assert not verify_receipt(bad_digest, text).is_valid

    # Quoted text mismatch
    bad_quote = EvidenceReceipt(**{**good.to_dict(), "quoted_text": "BETA"})
    assert not verify_receipt(bad_quote, text).is_valid

    # Inverted or empty span
    empty_span = EvidenceReceipt(**{**good.to_dict(), "start": 6, "end": 6, "quoted_text": ""})
    assert not verify_receipt(empty_span, text).is_valid

    # Out of bounds
    oob = EvidenceReceipt(**{**good.to_dict(), "end": len(text) + 1})
    assert not verify_receipt(oob, text).is_valid

    # Wrong derived line numbers
    bad_lines = EvidenceReceipt(**{**good.to_dict(), "line_start": 1, "line_end": 1})
    assert not verify_receipt(bad_lines, text).is_valid

    # Non-answered status must not carry span fields
    stray_abstain = EvidenceReceipt(
        status="abstained",
        start=0,
        end=5,
        quoted_text="alpha",
        submitted_text_sha256=compute_text_sha256(text),
    )
    assert not verify_receipt(stray_abstain, text).is_valid
