# retrypolicy v1.2.0 Reference

Release tag: `v1.2.0`

## `RetryConfig`

Default values in v1.2.0:

- `max_attempts: int = 3`
- `backoff_mode: str = "fixed"`
- `retry_on_429: bool = False`

## `compute_delay_ms(attempt, *, base_ms=200, config=None)`

Returns a constant delay equal to `base_ms` (default `200` ms).
Exponential backoff and jitter are not implemented in v1.2.0.
