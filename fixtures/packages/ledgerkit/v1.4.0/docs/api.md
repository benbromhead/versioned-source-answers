# ledgerkit v1.4.0 API Reference

Release tag: `v1.4.0`

## `export_entries(ledger, *, format="csv", include_pending=False)`

Exports ledger entries into a serialized string.

- `format` defaults to `"csv"`.
- `include_pending` defaults to `False`, so pending entries are excluded unless opted in.

### CSV Stability Guarantee (v1.4.0)

CSV output in v1.4.0 is guaranteed to be UTF-8 without BOM, with timestamps formatted as UTC RFC-3339.

## `list_entries(ledger, *, page_token=None, limit=50)`

Returns a slice of entries and an opaque `page_token` string for fetching the next page.
Pass `page_token` back to continue pagination.

## `connect_ledger(dsn, *, timeout_s=10.0)`

Connects to a remote ledger endpoint with a default `timeout_s` of `10.0` seconds and raises `ConnectionError` on failure.
