"""Optional opt-in Lanius API client matching the verified /v1/extract contract.

Uses only Python stdlib (urllib.request). Never falls back to fixture mode and
never logs or echoes LANIUS_API_KEY.
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any

from .corpus import SourceDocument
from .receipts import EvidenceReceipt, build_receipt, verify_receipt

DEFAULT_API_BASE = "https://api.lanius.ai"
DEFAULT_MODEL = "osp-gen1"
DEFAULT_EFFORT = "auto"
DEFAULT_MAX_CALLS = 6


class LiveApiError(RuntimeError):
    """Raised when live mode cannot run or an API call fails."""


@dataclass(frozen=True)
class LiveConfig:
    """Validated runtime configuration for --mode live."""

    api_key: str
    api_base: str = DEFAULT_API_BASE
    model: str = DEFAULT_MODEL
    effort: str = DEFAULT_EFFORT
    max_calls: int = DEFAULT_MAX_CALLS
    timeout_s: float = 30.0

    def __repr__(self) -> str:
        return (
            f"LiveConfig(api_key='<redacted>', api_base={self.api_base!r}, "
            f"model={self.model!r}, effort={self.effort!r}, "
            f"max_calls={self.max_calls!r}, timeout_s={self.timeout_s!r})"
        )


@dataclass(frozen=True)
class LiveExtractResult:
    """Structured result of a single POST /v1/extract call."""

    receipt: EvidenceReceipt
    answer: str | None
    request_id: str | None
    model: str | None
    api_status: str | None
    end_to_end_ms: float
    provider_latency_ms: float | None
    input_uncached_tokens: int | None
    measured_cost: float | None
    error_message: str | None = None
    spans: tuple[EvidenceReceipt, ...] = ()
    evidence_spans: tuple[EvidenceReceipt, ...] = ()
    diagnostics_note: str | None = None


def _redact_secret(text: str, secret: str) -> str:
    if not secret:
        return text
    return text.replace(secret, "<redacted>")


def load_live_config(
    *,
    max_calls: int = DEFAULT_MAX_CALLS,
    model: str = DEFAULT_MODEL,
    effort: str = DEFAULT_EFFORT,
    timeout_s: float = 30.0,
) -> LiveConfig:
    """Load and validate live-mode configuration from environment variables."""
    api_key = os.environ.get("LANIUS_API_KEY", "").strip()
    if not api_key:
        raise LiveApiError(
            "LANIUS_API_KEY environment variable is required for --mode live. "
            "Set LANIUS_API_KEY and re-run; refusing to fall back to fixture mode."
        )
    if max_calls < 1:
        raise LiveApiError("--max-calls must be >= 1 in --mode live.")
    api_base = os.environ.get("LANIUS_API_BASE", DEFAULT_API_BASE).strip() or DEFAULT_API_BASE
    return LiveConfig(
        api_key=api_key,
        api_base=api_base.rstrip("/"),
        model=model,
        effort=effort,
        max_calls=max_calls,
        timeout_s=timeout_s,
    )


class LaniusClient:
    """Minimal stdlib client for POST /v1/extract with an explicit call cap."""

    def __init__(self, config: LiveConfig) -> None:
        self._config = config
        self._calls_made = 0

    @property
    def calls_made(self) -> int:
        return self._calls_made

    @property
    def max_calls(self) -> int:
        return self._config.max_calls

    def build_request_payload(
        self,
        question: str,
        sources: list[SourceDocument],
    ) -> dict[str, Any]:
        """Build the POST /v1/extract JSON body (unlabelled inputs only)."""
        return {
            "question": question,
            "sources": [
                {
                    "source_id": doc.source_id,
                    "name": doc.source_id,
                    "text": doc.text,
                }
                for doc in sources
            ],
            "model": self._config.model,
            "effort": self._config.effort,
            "return_evidence": True,
        }

    def extract(
        self,
        question: str,
        sources: list[SourceDocument],
    ) -> LiveExtractResult:
        """Call POST /v1/extract, enforce call cap, and build an EvidenceReceipt."""
        if self._calls_made >= self._config.max_calls:
            raise LiveApiError(
                f"Live call cap reached ({self._config.max_calls} calls). "
                "Increase --max-calls explicitly to dispatch more live requests."
            )

        self._calls_made += 1
        payload = self.build_request_payload(question, sources)
        body = json.dumps(payload).encode("utf-8")
        url = f"{self._config.api_base}/v1/extract"
        req = urllib.request.Request(
            url,
            data=body,
            method="POST",
            headers={
                "Authorization": f"Bearer {self._config.api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )

        docs_by_id = {doc.source_id: doc for doc in sources}
        started = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=self._config.timeout_s) as resp:
                raw_response = resp.read().decode("utf-8")
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 3)
        except urllib.error.HTTPError as exc:
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 3)
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")
            except Exception:
                err_body = ""
            safe_msg = _redact_secret(
                f"HTTP {exc.code} from Lanius API: {err_body[:300]}",
                self._config.api_key,
            )
            return LiveExtractResult(
                receipt=build_receipt(status="error"),
                answer=None,
                request_id=None,
                model=self._config.model,
                api_status=f"http_{exc.code}",
                end_to_end_ms=elapsed_ms,
                provider_latency_ms=None,
                input_uncached_tokens=None,
                measured_cost=None,
                error_message=safe_msg,
            )
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - started) * 1000.0, 3)
            safe_msg = _redact_secret(str(exc), self._config.api_key)
            return LiveExtractResult(
                receipt=build_receipt(status="error"),
                answer=None,
                request_id=None,
                model=self._config.model,
                api_status="transport_error",
                end_to_end_ms=elapsed_ms,
                provider_latency_ms=None,
                input_uncached_tokens=None,
                measured_cost=None,
                error_message=safe_msg,
            )

        return self.parse_response(
            data=json.loads(raw_response),
            docs_by_id=docs_by_id,
            end_to_end_ms=elapsed_ms,
        )

    @staticmethod
    def _build_span_receipt(
        raw_span: dict[str, Any],
        docs_by_id: dict[str, SourceDocument],
    ) -> tuple[EvidenceReceipt, bool, str | None]:
        source_id = raw_span.get("source_id")
        doc = docs_by_id.get(source_id) if isinstance(source_id, str) else None
        if doc is None:
            rec = build_receipt(
                status="answered",
                source_id=source_id if isinstance(source_id, str) else None,
                start=raw_span.get("start"),
                end=raw_span.get("end"),
                quoted_text=raw_span.get("text"),
            )
            return rec, False, f"Returned source_id {source_id!r} was not in submitted sources"

        rec = build_receipt(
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
            start=raw_span.get("start"),
            end=raw_span.get("end"),
            quoted_text=raw_span.get("text"),
        )
        validation = verify_receipt(rec, doc.text)
        err = "; ".join(validation.reasons) if not validation.is_valid else None
        return rec, validation.is_valid, err

    def parse_response(
        self,
        *,
        data: dict[str, Any],
        docs_by_id: dict[str, SourceDocument],
        end_to_end_ms: float,
    ) -> LiveExtractResult:
        """Parse a verified /v1/extract 200 JSON payload into validated span & evidence receipts."""
        request_id = data.get("request_id")
        model = data.get("model") or self._config.model
        api_status = data.get("status")
        diagnostics = data.get("diagnostics") or {}
        billing = data.get("billing") or {}

        provider_latency = diagnostics.get("latency_ms")
        provider_latency_ms = float(provider_latency) if provider_latency is not None else None
        input_tokens = billing.get("input_tokens")
        input_uncached_tokens = int(input_tokens) if input_tokens is not None else None
        amount_nano = billing.get("amount_nano_usd")
        measured_cost = (
            float(amount_nano) / 1_000_000_000.0 if amount_nano is not None else None
        )

        raw_spans = data.get("spans")
        spans_list = [s for s in raw_spans if isinstance(s, dict)] if isinstance(raw_spans, list) else []
        raw_evidence = data.get("evidence")
        evidence_list = (
            [s for s in raw_evidence if isinstance(s, dict)] if isinstance(raw_evidence, list) else []
        )

        if api_status in {"empty", "insufficient"}:
            note = (
                f"api_status={api_status}; ignored {len(spans_list)} low-confidence span(s)"
                if spans_list
                else f"api_status={api_status}"
            )
            return LiveExtractResult(
                receipt=build_receipt(status="abstained"),
                answer=None,
                request_id=request_id,
                model=model,
                api_status=api_status,
                end_to_end_ms=end_to_end_ms,
                provider_latency_ms=provider_latency_ms,
                input_uncached_tokens=input_uncached_tokens,
                measured_cost=measured_cost,
                diagnostics_note=note,
            )

        if api_status not in {"answered", "partial"}:
            return LiveExtractResult(
                receipt=build_receipt(status="error"),
                answer=None,
                request_id=request_id,
                model=model,
                api_status=api_status,
                end_to_end_ms=end_to_end_ms,
                provider_latency_ms=provider_latency_ms,
                input_uncached_tokens=input_uncached_tokens,
                measured_cost=measured_cost,
                error_message=f"unexpected_api_status:{api_status}",
                diagnostics_note=f"api_status={api_status}",
            )

        if not spans_list:
            return LiveExtractResult(
                receipt=build_receipt(status="error"),
                answer=None,
                request_id=request_id,
                model=model,
                api_status=api_status,
                end_to_end_ms=end_to_end_ms,
                provider_latency_ms=provider_latency_ms,
                input_uncached_tokens=input_uncached_tokens,
                measured_cost=measured_cost,
                error_message=f"missing_spans_for_status:{api_status}",
                diagnostics_note=f"api_status={api_status}",
            )

        parsed_spans: list[EvidenceReceipt] = []
        span_errors: list[str] = []
        for sp in spans_list:
            rec, is_valid, err = self._build_span_receipt(sp, docs_by_id)
            parsed_spans.append(rec)
            if not is_valid and err:
                span_errors.append(err)

        validated_evidence: list[EvidenceReceipt] = []
        invalid_evidence_count = 0
        for ev in evidence_list:
            ev_rec, ev_valid, _ = self._build_span_receipt(ev, docs_by_id)
            if ev_valid:
                validated_evidence.append(ev_rec)
            else:
                invalid_evidence_count += 1

        diag_parts: list[str] = []
        if api_status != "answered":
            diag_parts.append(f"api_status={api_status}")
        if invalid_evidence_count:
            diag_parts.append(f"dropped {invalid_evidence_count} invalid evidence span(s)")

        primary_receipt = parsed_spans[0]
        answer_texts = [r.quoted_text for r in parsed_spans if r.quoted_text]
        answer = (
            "; ".join(answer_texts)
            if len(answer_texts) > 1
            else (primary_receipt.quoted_text if primary_receipt.quoted_text is not None else None)
        )
        return LiveExtractResult(
            receipt=primary_receipt,
            answer=answer,
            request_id=request_id,
            model=model,
            api_status=api_status,
            end_to_end_ms=end_to_end_ms,
            provider_latency_ms=provider_latency_ms,
            input_uncached_tokens=input_uncached_tokens,
            measured_cost=measured_cost,
            error_message="; ".join(span_errors) if span_errors else None,
            spans=tuple(parsed_spans),
            evidence_spans=tuple(validated_evidence),
            diagnostics_note="; ".join(diag_parts) if diag_parts else None,
        )
