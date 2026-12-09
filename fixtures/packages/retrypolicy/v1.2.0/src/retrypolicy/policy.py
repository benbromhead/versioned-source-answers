"""Retry configuration and delay calculation for retrypolicy v1.2.0."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RetryConfig:
    """Fixed-interval retry settings in retrypolicy v1.2.0."""

    max_attempts: int = 3
    backoff_mode: str = "fixed"
    retry_on_429: bool = False


def compute_delay_ms(attempt: int, *, base_ms: int = 200, config: RetryConfig | None = None) -> int:
    """Compute retry delay in milliseconds for v1.2.0 (fixed delay, no jitter)."""
    cfg = config or RetryConfig()
    if attempt < 1 or attempt > cfg.max_attempts:
        raise ValueError(f"attempt out of range: {attempt}")
    return base_ms
