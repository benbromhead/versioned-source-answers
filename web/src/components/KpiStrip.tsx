import { CheckCircle2, ShieldAlert, FileCode2, Binary } from 'lucide-react';
import type { DatasetMode, ReplayResultsData } from '../types/versioned';

interface KpiStripProps {
  results: ReplayResultsData;
  datasetMode: DatasetMode;
}

export function KpiStrip({ results, datasetMode }: KpiStripProps) {
  const isLive = datasetMode === 'live';
  const docs = results.summary['docs-only'];
  const code = results.summary['code-only'];
  const pinned = results.summary['pinned-docs-and-source'];

  const totalTokens =
    (docs.total_input_uncached_tokens ?? 0) +
    (code.total_input_uncached_tokens ?? 0) +
    (pinned.total_input_uncached_tokens ?? 0);
  const totalCost =
    (docs.total_measured_cost ?? 0) +
    (code.total_measured_cost ?? 0) +
    (pinned.total_measured_cost ?? 0);

  const provLatencies = results.cases
    .map((c) => c.provider_latency_ms)
    .filter((v): v is number => v !== null);
  const e2eLatencies = results.cases
    .map((c) => c.end_to_end_ms)
    .filter((v): v is number => v !== null);
  const avgProvMs =
    provLatencies.length > 0
      ? provLatencies.reduce((a, b) => a + b, 0) / provLatencies.length
      : null;
  const avgE2eMs =
    e2eLatencies.length > 0
      ? e2eLatencies.reduce((a, b) => a + b, 0) / e2eLatencies.length
      : null;

  return (
    <section
      aria-label="Versioned evidence summary metrics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Pass Rate Across 3 Arms (N = 6)</span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xl font-bold tracking-tight text-rose-700">
            {docs.overall_pass_count}/6
          </span>
          <span className="text-slate-300">→</span>
          <span className="text-xl font-bold tracking-tight text-blue-700">
            {code.overall_pass_count}/6
          </span>
          <span className="text-slate-300">→</span>
          <span className="text-xl font-bold tracking-tight text-emerald-700">
            {pinned.overall_pass_count}/6
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {isLive
            ? 'docs-only · code-only · pinned+docs (C03 false abstention)'
            : 'docs-only · code-only · pinned-docs-and-source'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Unpinned Version-Drift Failures</span>
          <ShieldAlert className="h-4 w-4 text-rose-600" />
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xl font-bold tracking-tight text-rose-700">
            {docs.wrong_version_failures} wrong-ver
          </span>
          <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-rose-700">
            +{docs.false_answers_on_absent} absent
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {docs.valid_spans}/{docs.emitted_spans} valid quotes in docs-only yet{' '}
          {docs.answered_correctly}/{docs.answerable_cases} right-version evidence
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Context Footprint (Chars ≠ Tokens)</span>
          <FileCode2 className="h-4 w-4 text-blue-600" />
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xl font-bold tracking-tight text-blue-700">
            {code.total_context_chars_searched.toLocaleString()}
          </span>
          <span className="text-xs text-slate-400">vs</span>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            {pinned.total_context_chars_searched.toLocaleString()}
          </span>
          <span className="text-xs text-slate-500">chars</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {isLive
            ? `Code-only saves 33% tokens (${code.total_input_uncached_tokens?.toLocaleString()} vs ${pinned.total_input_uncached_tokens?.toLocaleString()} tok)`
            : 'Code-only saves 31% chars (6 vs 12 files) · Tokens: null'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>{isLive ? 'Measured Live Usage (18 Calls)' : 'Unicode Coordinates & Live Usage'}</span>
          <Binary className="h-4 w-4 text-indigo-600" />
        </div>
        {isLive ? (
          <>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-lg font-bold tracking-tight text-emerald-700">
                {totalTokens.toLocaleString()} tok
              </span>
              <span className="ml-auto rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                ${totalCost.toFixed(6)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Avg {avgProvMs?.toFixed(1)} ms provider · {avgE2eMs ? (avgE2eMs / 1000).toFixed(2) : '—'} s e2e (osp-gen1)
            </p>
          </>
        ) : (
          <>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-lg font-bold tracking-tight text-slate-900">
                748 ≠ 749 ≠ 758
              </span>
              <span className="ml-auto rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                Cost: N/A
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              cp vs UTF-16 vs UTF-8 on exporter.py · Live tokens: null
            </p>
          </>
        )}
      </div>
    </section>
  );
}
