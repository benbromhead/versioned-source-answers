# retrypolicy v2.1.0 Reference

Release tag: `v2.1.0` (Latest)

## `RetryConfig`

Default values in v2.1.0:

- `max_attempts: int = 5`
- `backoff_mode: str = "exponential"`
- `retry_on_429: bool = True`
- `jitter_ratio: float = 0.25`

## `compute_delay_ms(attempt, *, base_ms=100, config=None)`

Computes exponential backoff starting at `100` ms and applies `jitter_ratio` (default `0.25`).
