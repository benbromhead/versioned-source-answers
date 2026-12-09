import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { ArmId, DatasetMode, ReplayResultsData } from '../types/versioned';

interface ArmChartsProps {
  activeArm: ArmId;
  onSelectArm: (arm: ArmId) => void;
  results: ReplayResultsData;
  datasetMode: DatasetMode;
}

export function ArmCharts({ activeArm, onSelectArm, results, datasetMode }: ArmChartsProps) {
  const isLive = datasetMode === 'live';

  const qualityData = useMemo(() => {
    const order: { id: ArmId; label: string }[] = [
      { id: 'docs-only', label: 'docs-only (v2)' },
      { id: 'code-only', label: 'code-only (v1)' },
      { id: 'pinned-docs-and-source', label: 'pinned+docs (v1)' },
    ];
    return order.map(({ id, label }) => {
      const s = results.summary[id];
      return {
        armId: id,
        label,
        passPct: Math.round(s.overall_pass_rate * 100),
        rightVerPct: Math.round(s.answerable_recall * 100),
        abstainPct: Math.round(s.abstention_accuracy * 100),
        wrongVersion: s.wrong_version_failures,
        falseAbsent: s.false_answers_on_absent,
        passText: `${s.overall_pass_count}/${s.total_cases}`,
      };
    });
  }, [results]);

  const footprintData = useMemo(() => {
    const order: { id: ArmId; label: string; color: string }[] = [
      { id: 'docs-only', label: 'docs-only (6 files, unpinned)', color: '#e11d48' },
      { id: 'code-only', label: 'code-only (6 files, pinned ★)', color: '#2563eb' },
      { id: 'pinned-docs-and-source', label: 'pinned+docs (12 files)', color: '#059669' },
    ];
    return order.map(({ id, label, color }) => {
      const s = results.summary[id];
      return {
        armId: id,
        label,
        chars: s.total_context_chars_searched,
        tokens: s.total_input_uncached_tokens,
        cost: s.total_measured_cost,
        files: s.total_context_files_searched,
        passText: `${s.overall_pass_count}/${s.total_cases}`,
        color,
      };
    });
  }, [results]);

  const docsSummary = results.summary['docs-only'];
  const codeSummary = results.summary['code-only'];
  const pinnedSummary = results.summary['pinned-docs-and-source'];

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Arm Quality &amp; Context Footprint Comparison
          </h2>
          <p className="text-xs text-slate-500">
            {isLive
              ? 'Controlled live Lanius osp-gen1 run across 6 cases (4 answerable, 2 absent)'
              : 'Controlled synthetic replay across 6 cases (4 answerable, 2 absent)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-900" />
            Pass %
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Right-Ver %
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
            Abstain %
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Honest Tradeoff Callouts */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-950">
            <span className="font-semibold text-rose-800">Unpinned docs-only trap: </span>
            <span>
              Quoted real v2 docs ({docsSummary.valid_spans}/{docsSummary.emitted_spans} verbatim), yet{' '}
              <strong>
                {docsSummary.answered_correctly}/{docsSummary.answerable_cases}
              </strong>{' '}
              matched installed v1 + false answer on v2-only{' '}
              <code className="font-mono">jitter_ratio</code>.
            </span>
          </div>
          <div className="rounded-lg border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-[11px] text-blue-950">
            <span className="font-semibold text-blue-800">Cheaper code-only win: </span>
            <span>
              <strong>{codeSummary.total_context_chars_searched.toLocaleString()}</strong> vs{' '}
              {pinnedSummary.total_context_chars_searched.toLocaleString()} chars (
              {codeSummary.overall_pass_count}/6 vs {pinnedSummary.overall_pass_count}/6);{' '}
              {isLive
                ? 'both pinned arms miss C03 (false abstention) with 0 wrong-version errors.'
                : 'misses only doc-only C03.'}
            </span>
          </div>
        </div>

        {/* Chart 1: Quality Rates by Arm */}
        <div className="rounded-lg border border-slate-200/90 bg-slate-50/40 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Pass Rate, Right-Version Evidence &amp; Abstention Accuracy (%)
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Wrong-ver failures: {docsSummary.wrong_version_failures} ·{' '}
              {codeSummary.wrong_version_failures} · {pinnedSummary.wrong_version_failures}
            </span>
          </div>
          <div className="h-[185px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={qualityData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                barGap={4}
                onClick={(state) => {
                  const payload = state?.activePayload?.[0]?.payload as
                    | { armId: ArmId }
                    | undefined;
                  if (payload) onSelectArm(payload.armId);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '11px',
                  }}
                  formatter={(value: number, name: string) => [
                    `${value}%`,
                    name === 'passPct'
                      ? 'Overall Pass Rate'
                      : name === 'rightVerPct'
                        ? 'Right-Version Evidence'
                        : 'Abstention Accuracy',
                  ]}
                />
                <Bar
                  dataKey="passPct"
                  name="passPct"
                  fill="#0f172a"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="rightVerPct"
                  name="rightVerPct"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="abstainPct"
                  name="abstainPct"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Context Footprint (Chars) */}
        <div className="rounded-lg border border-slate-200/90 bg-slate-50/40 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Total Context Footprint Searched (Characters)
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {isLive
                ? `Measured tokens: ${docsSummary.total_input_uncached_tokens?.toLocaleString()} · ${codeSummary.total_input_uncached_tokens?.toLocaleString()} · ${pinnedSummary.total_input_uncached_tokens?.toLocaleString()}`
                : 'Chars ≠ billed tokens · live tokens: null'}
            </span>
          </div>
          <div className="h-[145px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={footprintData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
                onClick={(state) => {
                  const payload = state?.activePayload?.[0]?.payload as
                    | { armId: ArmId }
                    | undefined;
                  if (payload) onSelectArm(payload.armId);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 12500]}
                  ticks={[0, 4000, 8000, 12000]}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={175}
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '11px',
                  }}
                  formatter={(value: number, _name: string, item: { payload?: { tokens?: number | null; cost?: number | null } }) => [
                    item?.payload?.tokens != null
                      ? `${value.toLocaleString()} chars · ${item.payload.tokens.toLocaleString()} tok ($${(item.payload.cost ?? 0).toFixed(6)})`
                      : `${value.toLocaleString()} chars (tokens: null)`,
                    'Context searched',
                  ]}
                />
                <Bar
                  dataKey="chars"
                  radius={[0, 4, 4, 0]}
                  barSize={22}
                  isAnimationActive={false}
                >
                  {footprintData.map((entry) => (
                    <Cell
                      key={entry.armId}
                      fill={entry.color}
                      fillOpacity={activeArm === entry.armId ? 1 : 0.78}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Wrong-Version Failure Summary Strip */}
        <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
          {qualityData.map((q) => (
            <button
              key={q.armId}
              type="button"
              onClick={() => onSelectArm(q.armId)}
              className={`rounded-lg border px-2 py-1.5 transition ${
                activeArm === q.armId
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="font-sans text-[10px] font-medium opacity-80">{q.label}</div>
              <div className="mt-0.5 font-bold">
                {q.passText} ·{' '}
                <span
                  className={
                    q.wrongVersion > 0
                      ? activeArm === q.armId
                        ? 'text-rose-300'
                        : 'text-rose-700'
                      : activeArm === q.armId
                        ? 'text-emerald-300'
                        : 'text-emerald-700'
                  }
                >
                  {q.wrongVersion} wrong-ver
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
