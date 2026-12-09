import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, Cpu, FileCode2 } from 'lucide-react';
import { LIVE_RESULTS, LIVE_RUN_DATE } from '../data/fixtures';

export function OspExplainerCard() {
  const metrics = useMemo(() => {
    const docs = LIVE_RESULTS.summary['docs-only'];
    const code = LIVE_RESULTS.summary['code-only'];
    const pinned = LIVE_RESULTS.summary['pinned-docs-and-source'];

    const totalCalls = LIVE_RESULTS.cases.length;
    const validSpans = docs.valid_spans + code.valid_spans + pinned.valid_spans;
    const emittedSpans = docs.emitted_spans + code.emitted_spans + pinned.emitted_spans;

    const totalTokens =
      (docs.total_input_uncached_tokens ?? 0) +
      (code.total_input_uncached_tokens ?? 0) +
      (pinned.total_input_uncached_tokens ?? 0);
    const totalCost =
      (docs.total_measured_cost ?? 0) +
      (code.total_measured_cost ?? 0) +
      (pinned.total_measured_cost ?? 0);

    const provVals = LIVE_RESULTS.cases
      .map((c) => c.provider_latency_ms)
      .filter((v): v is number => typeof v === 'number');
    const e2eVals = LIVE_RESULTS.cases
      .map((c) => c.end_to_end_ms)
      .filter((v): v is number => typeof v === 'number');
    const avgProvMs =
      provVals.length > 0 ? provVals.reduce((a, b) => a + b, 0) / provVals.length : 0;
    const avgE2eSec =
      e2eVals.length > 0 ? e2eVals.reduce((a, b) => a + b, 0) / e2eVals.length / 1000 : 0;

    const pinnedCases = LIVE_RESULTS.cases.filter((c) => c.arm === 'pinned-docs-and-source');
    const pinnedSpanChars = pinnedCases.reduce(
      (sum, c) =>
        sum + (c.spans ?? []).reduce((spanSum, sp) => spanSum + (sp.quoted_text?.length ?? 0), 0),
      0,
    );
    const pinnedSearchedChars = pinned.total_context_chars_searched;
    const charReductionPct =
      pinnedSearchedChars > 0
        ? ((pinnedSearchedChars - pinnedSpanChars) / pinnedSearchedChars) * 100
        : 0;

    return {
      totalCalls,
      validSpans,
      emittedSpans,
      totalTokens,
      totalCost,
      avgProvMs,
      avgE2eSec,
      pinnedSearchedChars,
      pinnedSpanChars,
      charReductionPct,
      pinnedPass: pinned.overall_pass_count,
      docsPass: docs.overall_pass_count,
      totalCases: pinned.total_cases,
    };
  }, []);

  return (
    <section
      aria-label="How osp-gen1 is used and measured performance"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-slate-950">
            How <code className="font-mono text-emerald-800">osp-gen1</code> is used
          </h2>
          <p className="text-xs text-slate-600">
            Answers questions strictly from the exact library versions installed in{' '}
            <code className="font-mono text-[11px] text-slate-800">deps.lock.json</code> (v1.4.0 / v1.2.0) instead of newer v2.x docs that don&apos;t match your code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700">
            POST /v1/extract · return_evidence=true
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Measured {LIVE_RUN_DATE}
          </span>
        </div>
      </div>

      {/* 3-step plain-English flow */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 font-mono text-[10px] font-bold text-white">
                1
              </span>
              Input
            </span>
            <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Read <code className="font-mono text-[11px] text-slate-800">deps.lock.json</code> to load your installed v1 source/docs (or unpinned v2 docs in the baseline) and send the question + files to{' '}
            <code className="font-mono text-[11px] text-slate-800">POST /v1/extract</code>.
          </p>
        </div>

        <div className="rounded-lg border border-emerald-200/90 bg-emerald-50/40 p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 font-mono text-[10px] font-bold text-white">
                2
              </span>
              <code className="font-mono">osp-gen1</code>
            </span>
            <Cpu className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
            Extracts the exact answer and supporting quote from those versioned files — or says &ldquo;not found&rdquo; when a v2-only option (like{' '}
            <code className="font-mono text-[11px] text-emerald-900">jitter_ratio</code>) does not exist in v1.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 font-mono text-[10px] font-bold text-white">
                3
              </span>
              Version-Matched Answer
            </span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Confirms every quote matches the locked file verbatim and links it to{' '}
            <code className="font-mono text-[11px] text-slate-800">repo@tag</code>, file path, and line numbers — preventing v2 documentation drift.
          </p>
        </div>
      </div>

      {/* Measured performance metrics strip */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-500">
            <ArrowRight className="h-3 w-3 text-emerald-600" />
            osp-gen1 Performance Metrics (Live Run · {LIVE_RUN_DATE})
          </span>
          <span className="text-slate-500">
            Honest miss: C03 falsely abstained on all 3 arms (code-only matched pinned+docs at 33% fewer tokens) · chars ≠ LLM tokens
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Endpoint &amp; Calls
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
              {metrics.totalCalls} calls
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
              /v1/extract · 6 per arm
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Verbatim Quotes
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-emerald-700 tabular-nums">
              {metrics.validSpans}/{metrics.emittedSpans} (100%)
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
              Exact source matches
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Input Tokens &amp; Cost
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
              {metrics.totalTokens.toLocaleString()} tok
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-emerald-700 tabular-nums">
              ${metrics.totalCost.toFixed(6)} USD
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Compute vs E2E
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
              {metrics.avgProvMs.toFixed(1)} ms / {metrics.avgE2eSec.toFixed(2)} s
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
              Avg provider vs client
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Context Chars
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-slate-950 tabular-nums">
              {metrics.pinnedSearchedChars.toLocaleString()} → {metrics.pinnedSpanChars}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 truncate">
              -{metrics.charReductionPct.toFixed(1)}% pinned span ch
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
              Live Highlight
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-emerald-900 tabular-nums">
              {metrics.pinnedPass}/{metrics.totalCases} vs {metrics.docsPass}/{metrics.totalCases}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-900/80 truncate">
              Pinned v1 vs unpinned v2
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
