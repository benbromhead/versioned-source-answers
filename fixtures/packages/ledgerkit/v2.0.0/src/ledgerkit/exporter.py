"""Ledger export utilities for ledgerkit v2.0.0 (breaking major release)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, Iterable


class LedgerTimeoutError(TimeoutError):
    """Raised when a ledger v2 connection exceeds timeout_s."""


@dataclass(frozen=True)
class LedgerEntry:
    entry_id: str
    amount_minor: int
    currency: str
    status: str


def export_entries(
    ledger: Iterable[LedgerEntry],
    *,
    format: str = "jsonl",
    include_pending: bool = True,
) -> str:
    """Serialize ledger entries using the v2.0.0 defaults (JSONL, includes pending)."""
    rows = [
        entry
        for entry in ledger
        if include_pending or entry.status == "settled"
    ]
    return serialize_rows(rows, format=format)


def list_entries(
    ledger: list[LedgerEntry],
    *,
    cursor: str | None = None,
    limit: int = 100,
) -> tuple[list[LedgerEntry], str | None]:
    """Paginate ledger entries — v2.0.0 replaces page_token with cursor."""
    offset = int(cursor) if cursor is not None else 0
    page = ledger[offset : offset + limit]
    next_cursor = str(offset + limit) if offset + limit < len(ledger) else None
    return page, next_cursor


def serialize_rows(rows: list[LedgerEntry], *, format: str) -> str:
    if format == "jsonl":
        return "\n".join(json.dumps(row.__dict__) for row in rows)
    if format == "csv":
        lines = ["entry_id,amount_minor,currency,status"]
        for row in rows:
            lines.append(
                f"{row.entry_id},{row.amount_minor},{row.currency},{row.status}"
            )
        return "\ufeff" + "\n".join(lines)
    raise ValueError(f"Unsupported format in v2.0.0: {format}")


def connect_ledger(dsn: str, *, timeout_s: float = 30.0) -> dict[str, Any]:
    """Open a ledger connection; raises LedgerTimeoutError on timeout in v2.0.0."""
    if not dsn.startswith("ledger://"):
        raise LedgerTimeoutError(f"Invalid ledger DSN: {dsn}")
    return {"dsn": dsn, "timeout_s": timeout_s, "protocol": "v2"}
