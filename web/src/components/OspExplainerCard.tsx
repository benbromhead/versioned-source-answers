import { useMemo } from 'react';
import { CheckCircle2, ShieldAlert, FileCode2, Layers } from 'lucide-react';
import { LIVE_RUN_DATE } from '../data/fixtures';
import { APPROACH_LABELS } from '../lib/labels';
import type { ArmId, DatasetMode, ReplayResultsData } from '../types/versioned';

interface OspExplainerCardProps {
  results: ReplayResultsData;
  datasetMode: DatasetMode;
  activeArm: ArmId;
  onSelectArm: (arm: ArmId) => void;
}

export function OspExplainerCard({
  results,
  datasetMode,
  activeArm,
  onSelectArm,
}: OspExplainerCardProps) {
  const isLive = datasetMode === 'live';

  const metrics = useMemo(() => {
    const docs = results.summary['docs-only'];
    const code = results.summary['code-only'];
    const pinned = results.summary['pinned-docs-and-source'];

    const totalCalls = results.cases.length;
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

    const provVals = results.cases
      .map((c) => c.provider_latency_ms)
      .filter((v): v is number => typeof v === 'number');
    const avgProvMs =
      provVals.length > 0 ? provVals.reduce((a, b) => a + b, 0) / provVals.length : null;

    return {
      docs,
      code,
      pinned,
      totalCalls,
      validSpans,
      emittedSpans,
      totalTokens,
      totalCost,
      avgProvMs,
    };
  }, [results]);

  const approaches: {
    id: ArmId;
    title: string;
    description: string;
    takeaway: string;
    score: string;
    tone: 'rose' | 'blue' | 'emerald';
    icon: React.ReactNode;
    chars: number;
    tokens: number | null;
  }[] = [
    {
      id: 'docs-only',
      title: APPROACH_LABELS['docs-only'],
      description:
        'Sends newer v2.0/v2.1 docs without checking the lockfile — pulls real quotes from the wrong version and even answers v2-only jitter_ratio.',
      takeaway: `${metrics.docs.wrong_version_failures} wrong-version errors + ${metrics.docs.false_answers_on_absent} v2-only leak`,
      score: `${metrics.docs.overall_pass_count}/${metrics.docs.total_cases}`,
      tone: 'rose',
      icon: <ShieldAlert className="h-4 w-4 text-rose-600" />,
      chars: metrics.docs.total_context_chars_searched,
      tokens: metrics.docs.total_input_uncached_tokens,
    },
    {
      id: 'code-only',
      title: APPROACH_LABELS['code-only'],
      description:
        'Sends only Python source matching the lockfile — 0 wrong-version errors, smaller context, only misses 1 doc-only question.',
      takeaway: isLive
        ? '0 wrong-version errors · 33% fewer tokens than docs + source'
        : '0 wrong-version errors · 31% fewer characters than docs + source',
      score: `${metrics.code.overall_pass_count}/${metrics.code.total_cases}`,
      tone: 'blue',
      icon: <FileCode2 className="h-4 w-4 text-blue-600" />,
      chars: metrics.code.total_context_chars_searched,
      tokens: metrics.code.total_input_uncached_tokens,
    },
    {
      id: 'pinned-docs-and-source',
      title: APPROACH_LABELS['pinned-docs-and-source'],
      description: isLive
        ? "Sends both v1 docs and v1 source matching the lockfile — 0 wrong-version errors, 2/2 'Not found' on v2-only features; honestly missed 1 doc question live."
        : "Sends both v1 docs and v1 source matching the lockfile — 0 wrong-version errors, 2/2 'Not found' on v2-only features, and answers the doc-only question.",
      takeaway: isLive
        ? "0 wrong-version errors · 2/2 'Not found' · missed C03 live"
        : "0 wrong-version errors · 2/2 'Not found' · 6/6 offline sample",
      score: `${metrics.pinned.overall_pass_count}/${metrics.pinned.total_cases}`,
      tone: 'emerald',
      icon: <Layers className="h-4 w-4 text-emerald-600" />,
      chars: metrics.pinned.total_context_chars_searched,
      tokens: metrics.pinned.total_input_uncached_tokens,
    },
  ];

  const toneStyles = {
    rose: {
      active: 'border-rose-500 bg-rose-50/70 ring-1 ring-rose-500/30',
      idle: 'border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50/30',
      badge: 'bg-rose-100 text-rose-800',
    },
    blue: {
      active: 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/30',
      idle: 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30',
      badge: 'bg-blue-100 text-blue-800',
    },
    emerald: {
      active: 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30',
      idle: 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30',
      badge: 'bg-emerald-100 text-emerald-800',
    },
  };

  return (
    <section
      aria-label="What this demo is testing and what we are comparing"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      {/* What this demo is testing */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-4xl">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            What this demo is testing
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">
            Your project&apos;s lockfile (<code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-900">deps.lock.json</code>) pins{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-900">ledgerkit</code> v1.4.0 and{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs text-slate-900">retrypolicy</code> v1.2.0, while newer v2.x docs exist online with different defaults and features. We ask 6 questions (4 real v1 questions + 2 about features that don&apos;t exist in v1) and compare 3 ways of feeding files to{' '}
            <code className="rounded bg-emerald-50 px-1 py-0.5 font-mono text-xs font-semibold text-emerald-800">osp-gen1</code>.
          </p>
        </div>

        {/* Concise measured run summary badge */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isLive ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-emerald-950">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span className="font-semibold">Live run ({LIVE_RUN_DATE}):</span>
              <span className="font-mono text-[11px]">
                {metrics.totalCalls} calls · {metrics.validSpans}/{metrics.emittedSpans} exact quotes ·{' '}
                {metrics.totalTokens.toLocaleString()} tok · ${metrics.totalCost.toFixed(6)}
                {metrics.avgProvMs !== null ? ` · ${metrics.avgProvMs.toFixed(0)} ms avg` : ''}
              </span>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 font-mono text-[11px] text-amber-950">
              Offline sample data · {metrics.validSpans}/{metrics.emittedSpans} exact quotes · live tokens/cost: null
            </div>
          )}
        </div>
      </div>

      {/* What we're comparing */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            What we&apos;re comparing (click a setup to inspect its 6 answers below)
          </h2>
          <span className="text-[11px] text-slate-500">
            {isLive
              ? "Honest note: on C03 (CSV BOM guarantee), osp-gen1 said 'Not found' across all 3 setups."
              : 'Viewing deterministic offline sample data; switch to Live osp-gen1 run for real API measurements.'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {approaches.map((item) => {
            const selected = activeArm === item.id;
            const styles = toneStyles[item.tone];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectArm(item.id)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  selected ? styles.active : styles.idle
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.icon}
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${styles.badge}`}
                    >
                      {item.score}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-200/70 pt-2 text-[11px]">
                  <span className="font-medium text-slate-800">{item.takeaway}</span>
                  <span className="font-mono text-slate-500">
                    {item.chars.toLocaleString()} ch
                    {item.tokens != null ? ` · ${item.tokens.toLocaleString()} tok` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
