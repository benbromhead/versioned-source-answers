"""Retry configuration and delay calculation for retrypolicy v2.1.0."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RetryConfig:
    """Exponential retry settings with jitter in retrypolicy v2.1.0."""

    max_attempts: int = 5
    backoff_mode: str = "exponential"
    retry_on_429: bool = True
    jitter_ratio: float = 0.25


def compute_delay_ms(attempt: int, *, base_ms: int = 100, config: RetryConfig | None = None) -> int:
    """Compute exponential retry delay with deterministic jitter upper bound in v2.1.0."""
    cfg = config or RetryConfig()
    if attempt < 1 or attempt > cfg.max_attempts:
        raise ValueError(f"attempt out of range: {attempt}")
    delay = base_ms * (2 ** (attempt - 1))
    return int(delay * (1.0 + cfg.jitter_ratio))
