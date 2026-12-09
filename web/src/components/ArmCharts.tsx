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
import { APPROACH_LABELS, APPROACH_SHORT_LABELS } from '../lib/labels';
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
    const order: ArmId[] = ['docs-only', 'code-only', 'pinned-docs-and-source'];
    return order.map((id) => {
      const s = results.summary[id];
      return {
        armId: id,
        label: APPROACH_SHORT_LABELS[id],
        fullName: APPROACH_LABELS[id],
        passPct: Math.round(s.overall_pass_rate * 100),
        rightVerPct: Math.round(s.answerable_recall * 100),
        notFoundPct: Math.round(s.abstention_accuracy * 100),
        wrongVersion: s.wrong_version_failures,
        falseAbsent: s.false_answers_on_absent,
        passText: `${s.overall_pass_count}/${s.total_cases}`,
      };
    });
  }, [results]);

  const footprintData = useMemo(() => {
    const order: { id: ArmId; label: string; color: string }[] = [
      { id: 'docs-only', label: 'Latest v2 docs (6 files)', color: '#e11d48' },
      { id: 'code-only', label: 'v1 source only (6 files)', color: '#2563eb' },
      { id: 'pinned-docs-and-source', label: 'v1 docs + source (12 files)', color: '#059669' },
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
          <h3 className="text-sm font-semibold text-slate-900">
            Accuracy &amp; Context Size by Approach
          </h3>
          <p className="text-xs text-slate-500">
            {isLive
              ? 'Real osp-gen1 measurements across all 6 questions (4 v1 questions, 2 absent in v1)'
              : 'Offline sample data across all 6 questions (4 v1 questions, 2 absent in v1)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-900" />
            Pass %
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Matched installed version
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
            Correct &apos;Not found&apos;
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Chart 1: Quality Rates by Approach */}
        <div className="rounded-lg border border-slate-200/90 bg-slate-50/40 p-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-800">
              Pass Rate, Version Match &amp; Correct &apos;Not found&apos; (%)
            </span>
            <span className="text-[11px] text-slate-500">
              Wrong-version errors: {docsSummary.wrong_version_failures} ·{' '}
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
                        ? 'Matched installed version'
                        : "Correct 'Not found'",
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
                  dataKey="notFoundPct"
                  name="notFoundPct"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Text sent to osp-gen1 (Characters) */}
        <div className="rounded-lg border border-slate-200/90 bg-slate-50/40 p-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-800">
              Text sent to osp-gen1 (Characters)
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {isLive
                ? `Measured tokens: ${docsSummary.total_input_uncached_tokens?.toLocaleString()} · ${codeSummary.total_input_uncached_tokens?.toLocaleString()} · ${pinnedSummary.total_input_uncached_tokens?.toLocaleString()} (chars ≠ tokens)`
                : 'Characters ≠ billed LLM tokens · offline tokens: null'}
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
                  formatter={(
                    value: number,
                    _name: string,
                    item: { payload?: { tokens?: number | null; cost?: number | null } },
                  ) => [
                    item?.payload?.tokens != null
                      ? `${value.toLocaleString()} chars · ${item.payload.tokens.toLocaleString()} tok ($${(item.payload.cost ?? 0).toFixed(6)})`
                      : `${value.toLocaleString()} chars (offline tokens: null)`,
                    'Text sent to osp-gen1',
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
      </div>
    </div>
  );
}
