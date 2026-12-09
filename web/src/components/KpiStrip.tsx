import { CheckCircle2, ShieldAlert, FileCode2, Binary } from 'lucide-react';
import { REPLAY_RESULTS } from '../data/fixtures';

export function KpiStrip() {
  const docs = REPLAY_RESULTS.summary['docs-only'];
  const code = REPLAY_RESULTS.summary['code-only'];
  const pinned = REPLAY_RESULTS.summary['pinned-docs-and-source'];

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
          docs-only · code-only · pinned-docs-and-source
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
          5/5 valid quotes in docs-only yet 0/4 right-version evidence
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
          Code-only saves 31% chars (6 vs 12 files) · Tokens: null
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Unicode Coordinates &amp; Live Usage</span>
          <Binary className="h-4 w-4 text-indigo-600" />
        </div>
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
      </div>
    </section>
  );
}
