import { useMemo } from 'react';
import { CheckCircle2, XCircle, MinusCircle, ArrowDownRight } from 'lucide-react';
import { CASE_SHORT_LABELS, MANIFEST } from '../data/fixtures';
import { APPROACH_LABELS, APPROACH_SHORT_LABELS, formatOutcomeLabel } from '../lib/labels';
import type { ArmId, DatasetMode, ReplayCaseRow, ReplayResultsData } from '../types/versioned';

interface MeasuredResultsTableProps {
  arm: ArmId;
  onChangeArm: (arm: ArmId) => void;
  selectedCaseId: string;
  onSelectCase: (caseId: string, shouldScroll?: boolean) => void;
  results: ReplayResultsData;
  datasetMode: DatasetMode;
}

function outcomeStyle(outcome: ReplayCaseRow['outcome']) {
  switch (outcome) {
    case 'correct_evidence':
      return {
        cls: 'bg-emerald-100 text-emerald-800',
        icon: <CheckCircle2 className="h-3 w-3 text-emerald-600" />,
      };
    case 'correct_abstention':
      return {
        cls: 'bg-teal-100 text-teal-800',
        icon: <CheckCircle2 className="h-3 w-3 text-teal-600" />,
      };
    case 'wrong_version_evidence':
    case 'false_answer_on_absent':
      return {
        cls: 'bg-rose-100 text-rose-800',
        icon: <XCircle className="h-3 w-3 text-rose-600" />,
      };
    case 'false_abstention':
      return {
        cls: 'bg-amber-100 text-amber-900',
        icon: <MinusCircle className="h-3 w-3 text-amber-600" />,
      };
    default:
      return {
        cls: 'bg-slate-200 text-slate-700',
        icon: <XCircle className="h-3 w-3 text-slate-600" />,
      };
  }
}

export function MeasuredResultsTable({
  arm,
  onChangeArm,
  selectedCaseId,
  onSelectCase,
  results,
  datasetMode,
}: MeasuredResultsTableProps) {
  const isLive = datasetMode === 'live';
  const summary = results.summary[arm];

  const rows = useMemo(() => {
    return MANIFEST.cases.map((task) => {
      const row = results.cases.find((r) => r.case_id === task.case_id && r.arm === arm);
      return { task, row };
    });
  }, [arm, results]);

  const armOptions: { id: ArmId; label: string; sub: string }[] = [
    {
      id: 'pinned-docs-and-source',
      label: APPROACH_SHORT_LABELS['pinned-docs-and-source'],
      sub: `${results.summary['pinned-docs-and-source'].overall_pass_count}/6 · 12 files`,
    },
    {
      id: 'code-only',
      label: APPROACH_SHORT_LABELS['code-only'],
      sub: `${results.summary['code-only'].overall_pass_count}/6 · 6 files`,
    },
    {
      id: 'docs-only',
      label: APPROACH_SHORT_LABELS['docs-only'],
      sub: `${results.summary['docs-only'].overall_pass_count}/6 · v2 docs`,
    },
  ];

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            6-Question Breakdown: {APPROACH_LABELS[arm]}
          </h3>
          <p className="text-xs text-slate-500">
            {isLive
              ? 'Exact answers returned by osp-gen1 in the live run (click any row to compare v1 vs v2 files below)'
              : 'Deterministic offline sample answers (click any row to compare v1 vs v2 files below)'}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
          {summary.overall_pass_count}/{summary.total_cases} passed
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Plain Approach Switcher */}
        <div className="grid grid-cols-3 gap-1.5">
          {armOptions.map((opt) => {
            const active = arm === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeArm(opt.id)}
                className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span className="text-xs font-semibold">{opt.label}</span>
                <span className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {opt.sub}
                </span>
              </button>
            );
          })}
        </div>

        {/* Summary Strip for Selected Setup */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <span>
            Exact quotes:{' '}
            <strong className="text-slate-900">
              {summary.valid_spans}/{summary.emitted_spans}
            </strong>{' '}
            · Wrong version:{' '}
            <strong className={summary.wrong_version_failures > 0 ? 'text-rose-700' : 'text-emerald-700'}>
              {summary.wrong_version_failures}
            </strong>{' '}
            · Correct &apos;Not found&apos;:{' '}
            <strong className="text-slate-900">
              {Math.round(summary.abstention_accuracy * 100)}%
            </strong>
          </span>
          <span className="font-mono text-[11px] text-slate-600">
            {summary.total_context_chars_searched.toLocaleString()} chars
            {summary.total_input_uncached_tokens != null
              ? ` · ${summary.total_input_uncached_tokens.toLocaleString()} tok`
              : ''}
          </span>
        </div>

        {/* 6 Question Rows */}
        <div className="flex-1 overflow-hidden rounded-lg border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
            <span className="font-semibold text-slate-700">
              Question &amp; Measured Outcome
            </span>
            <span className="inline-flex items-center gap-0.5 text-slate-400">
              Compare Files <ArrowDownRight className="h-3 w-3" />
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {rows.map(({ task, row }) => {
              if (!row) return null;
              const style = outcomeStyle(row.outcome);
              const active = task.case_id === selectedCaseId;
              const versionText = row.cited_version
                ? `${task.package}@v${row.cited_version}`
                : `pinned v${row.pinned_version}`;
              return (
                <button
                  key={task.case_id}
                  type="button"
                  onClick={() => onSelectCase(task.case_id, true)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition ${
                    active ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {CASE_SHORT_LABELS[task.case_id] ?? task.case_id}
                      </span>
                      <span
                        className={`hidden font-mono text-[10px] sm:inline ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {versionText}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 truncate text-[11px] ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {row.answer ? `Answer: ${row.answer}` : "Said 'Not found' in provided files"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`hidden font-mono text-[10px] md:inline ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {row.cited_lines ?? 'not found'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active ? 'bg-white/15 text-white' : style.cls
                      }`}
                    >
                      {style.icon}
                      {formatOutcomeLabel(row.outcome)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
