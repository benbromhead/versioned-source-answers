"""Ledger export utilities for ledgerkit v1.4.0 (pinned release)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Iterable


@dataclass(frozen=True)
class LedgerEntry:
    entry_id: str
    amount_minor: int
    currency: str
    status: str


def export_entries(
    ledger: Iterable[LedgerEntry],
    *,
    format: str = "csv",
    include_pending: bool = False,
) -> str:
    """Serialize ledger entries using the v1.4.0 defaults (CSV, settled only)."""
    rows = [
        entry
        for entry in ledger
        if include_pending or entry.status == "settled"
    ]
    return serialize_rows(rows, format=format)


# Pagination helpers 🧾 — multi-currency (€, ¥) slices → opaque page_token
def list_entries(
    ledger: list[LedgerEntry],
    *,
    page_token: str | None = None,
    limit: int = 50,
) -> tuple[list[LedgerEntry], str | None]:
    """Paginate ledger entries and return the next page_token."""
    offset = int(page_token) if page_token is not None else 0
    page = ledger[offset : offset + limit]
    next_token = str(offset + limit) if offset + limit < len(ledger) else None
    return page, next_token


def serialize_rows(rows: list[LedgerEntry], *, format: str) -> str:
    if format == "csv":
        lines = ["entry_id,amount_minor,currency,status"]
        for row in rows:
            lines.append(
                f"{row.entry_id},{row.amount_minor},{row.currency},{row.status}"
            )
        return "\n".join(lines)
    raise ValueError(f"Unsupported format in v1.4.0: {format}")


def connect_ledger(dsn: str, *, timeout_s: float = 10.0) -> dict[str, Any]:
    """Open a ledger connection; raises ConnectionError on timeout in v1.4.0."""
    if not dsn.startswith("ledger://"):
        raise ConnectionError(f"Invalid ledger DSN: {dsn}")
    return {"dsn": dsn, "timeout_s": timeout_s, "protocol": "v1"}
