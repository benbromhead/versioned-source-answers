# ledgerkit v2.0.0 API Reference

Release tag: `v2.0.0` (Latest)

## `export_entries(ledger, *, format="jsonl", include_pending=True)`

Exports ledger entries into a serialized string.

- `format` defaults to `"jsonl"` (changed from `"csv"` in v1).
- `include_pending` defaults to `True` so draft entries are included by default.

### Legacy CSV Behavior (v2.0.0)

Legacy CSV mode in v2.0.0 writes UTF-8 with BOM (`utf-8-sig`) for spreadsheet tools, and timestamps default to Unix epoch milliseconds.

## `list_entries(ledger, *, cursor=None, limit=100)`

In v2.0.0, pagination uses the `cursor` keyword parameter (`page_token` was removed).
Pass `cursor` to retrieve subsequent pages.

## `connect_ledger(dsn, *, timeout_s=30.0)`

Connects with a default `timeout_s` of `30.0` seconds and raises `LedgerTimeoutError` on timeout.
