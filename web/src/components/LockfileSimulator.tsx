import { useMemo } from 'react';
import {
  Lock,
  Unlock,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ArrowDownRight,
} from 'lucide-react';
import { CASE_SHORT_LABELS } from '../data/fixtures';
import { auditPackagePin, runVersionPinSimulation } from '../lib/simulator';
import type {
  ArmId,
  DatasetMode,
  ReplayCaseRow,
  ReplayResultsData,
  VersionPinSelection,
} from '../types/versioned';

interface LockfileSimulatorProps {
  arm: ArmId;
  onChangeArm: (arm: ArmId) => void;
  pins: VersionPinSelection;
  onChangePins: (pins: VersionPinSelection) => void;
  selectedCaseId: string;
  onSelectCase: (caseId: string, shouldScroll?: boolean) => void;
  results: ReplayResultsData;
  datasetMode: DatasetMode;
}

function outcomePill(outcome: ReplayCaseRow['outcome']) {
  switch (outcome) {
    case 'correct_evidence':
      return {
        label: 'correct_evidence',
        cls: 'bg-emerald-100 text-emerald-800',
        icon: <CheckCircle2 className="h-3 w-3 text-emerald-600" />,
      };
    case 'correct_abstention':
      return {
        label: 'correct_abstention',
        cls: 'bg-teal-100 text-teal-800',
        icon: <MinusCircle className="h-3 w-3 text-teal-600" />,
      };
    case 'wrong_version_evidence':
      return {
        label: 'wrong_version',
        cls: 'bg-rose-100 text-rose-800',
        icon: <XCircle className="h-3 w-3 text-rose-600" />,
      };
    case 'false_answer_on_absent':
      return {
        label: 'false_ans_absent',
        cls: 'bg-rose-100 text-rose-800',
        icon: <XCircle className="h-3 w-3 text-rose-600" />,
      };
    case 'false_abstention':
      return {
        label: 'false_abstention',
        cls: 'bg-amber-100 text-amber-900',
        icon: <MinusCircle className="h-3 w-3 text-amber-600" />,
      };
    default:
      return {
        label: outcome,
        cls: 'bg-slate-200 text-slate-700',
        icon: <XCircle className="h-3 w-3 text-slate-600" />,
      };
  }
}

export function LockfileSimulator({
  arm,
  onChangeArm,
  pins,
  onChangePins,
  selectedCaseId,
  onSelectCase,
  results,
  datasetMode,
}: LockfileSimulatorProps) {
  const effectiveLedgerkitVer = arm === 'docs-only' ? '2.0.0' : pins.ledgerkit;
  const effectiveRetryVer = arm === 'docs-only' ? '2.1.0' : pins.retrypolicy;

  const armOptions: { id: ArmId; label: string; sub: string }[] = useMemo(() => {
    const p = results.summary['pinned-docs-and-source'];
    const c = results.summary['code-only'];
    const d = results.summary['docs-only'];
    return [
      {
        id: 'pinned-docs-and-source',
        label: 'pinned-docs-and-source',
        sub: `${p.overall_pass_count}/6 · 12 files`,
      },
      {
        id: 'code-only',
        label: 'code-only',
        sub: `${c.overall_pass_count}/6 · 6 files`,
      },
      {
        id: 'docs-only',
        label: 'docs-only (unpinned)',
        sub: `${d.overall_pass_count}/6 · v2 docs`,
      },
    ];
  }, [results]);

  const lkAudit = useMemo(
    () => auditPackagePin('ledgerkit', effectiveLedgerkitVer),
    [effectiveLedgerkitVer],
  );
  const rpAudit = useMemo(
    () => auditPackagePin('retrypolicy', effectiveRetryVer),
    [effectiveRetryVer],
  );

  const sim = useMemo(() => runVersionPinSimulation(arm, pins, results), [arm, pins, results]);

  const anyDrift = lkAudit.isDrifted || rpAudit.isDrifted;

  const toggleLedgerkit = () => {
    if (arm === 'docs-only') onChangeArm('pinned-docs-and-source');
    onChangePins({
      ...pins,
      ledgerkit: pins.ledgerkit === '1.4.0' ? '2.0.0' : '1.4.0',
    });
  };

  const toggleRetrypolicy = () => {
    if (arm === 'docs-only') onChangeArm('pinned-docs-and-source');
    onChangePins({
      ...pins,
      retrypolicy: pins.retrypolicy === '1.2.0' ? '2.1.0' : '1.2.0',
    });
  };

  const resetToLockfile = () => {
    onChangeArm('pinned-docs-and-source');
    onChangePins({ ledgerkit: '1.4.0', retrypolicy: '1.2.0' });
  };

  const simulateUnpinnedV2 = () => {
    onChangeArm('pinned-docs-and-source');
    onChangePins({ ledgerkit: '2.0.0', retrypolicy: '2.1.0' });
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Lockfile &amp; Version-Pin Switcher
            </h2>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
              deps.lock.json · Pure TS
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Toggle arms or unpin/bump package versions to watch SHA-256 invalidation &amp; drift live
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetToLockfile}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3 w-3" />
            Lock v1.x
          </button>
          <button
            type="button"
            onClick={simulateUnpinnedV2}
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100"
          >
            <Unlock className="h-3 w-3" />
            Bump v2.x
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Arm Selector */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">1. Evaluation Arm</span>
            <span className="font-mono text-[11px] text-slate-500">
              Pass: <strong className="text-slate-900">{sim.passCount}/{sim.totalCases}</strong> ·{' '}
              {sim.totalContextChars.toLocaleString()} ctx chars
            </span>
          </div>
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
                  <span className="font-mono text-[11px] font-semibold">{opt.label}</span>
                  <span className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two Package Lockfile Cards */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[
            { audit: lkAudit, onToggle: toggleLedgerkit, v1: 'v1.4.0', v2: 'v2.0.0' },
            { audit: rpAudit, onToggle: toggleRetrypolicy, v1: 'v1.2.0', v2: 'v2.1.0' },
          ].map(({ audit, onToggle, v1, v2 }) => (
            <div
              key={audit.pkg}
              className={`rounded-lg border p-2.5 transition ${
                audit.isDrifted
                  ? 'border-rose-300 bg-rose-50/60'
                  : 'border-emerald-200 bg-emerald-50/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {audit.isDrifted ? (
                    <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span className="font-mono text-xs font-bold text-slate-900">{audit.pkg}</span>
                </div>

                <button
                  type="button"
                  onClick={onToggle}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    audit.isDrifted
                      ? 'border-rose-300 bg-white text-rose-700 hover:bg-rose-100'
                      : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  {audit.isDrifted ? <Unlock className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                  {audit.activeTag} {audit.isDrifted ? '(drifted)' : '(locked)'}
                </button>
              </div>

              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-600">
                <span>
                  Lock: <strong>{v1}</strong> · Catalog: {v2}
                </span>
                <span>{audit.activeCommit.slice(0, 10)}</span>
              </div>

              <div className="mt-1.5 space-y-1">
                {audit.files.map((f) => (
                  <div
                    key={f.path}
                    className="flex items-center justify-between rounded bg-white/90 px-2 py-0.5 font-mono text-[10px] ring-1 ring-slate-200/80"
                  >
                    <span className="truncate text-slate-700">
                      {f.path.replace('src/ledgerkit/', '').replace('src/retrypolicy/', '')}
                    </span>
                    <span
                      className={`shrink-0 font-semibold ${
                        f.sha256Match ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {f.sha256Match
                        ? `sha256:${f.activeSha256.slice(0, 8)} ✓`
                        : `SHA DRIFT ✗`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Live Drift Status Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            anyDrift
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : sim.falseAbstentionCount > 0
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-emerald-200 bg-emerald-50 text-emerald-950'
          }`}
        >
          <span className="font-medium">
            {anyDrift
              ? `Version drift active: ${sim.wrongVersionCount} wrong_version_evidence + ${sim.falseAnswerOnAbsentCount} false_answer_on_absent`
              : sim.falseAbstentionCount > 0
                ? datasetMode === 'live'
                  ? `Lockfile verified (0 wrong-version); ${arm} has ${sim.falseAbstentionCount} honest false abstention (C03)`
                  : `Lockfile verified (0 wrong-version); code-only misses 1 doc-only contract (C03)`
                : `All lockfile SHA-256 digests match · ${sim.passCount}/${sim.totalCases} verified outcomes (0 version drift)`}
          </span>
          <span className="font-mono text-[10px] font-semibold">
            {sim.passCount}/{sim.totalCases} PASS
          </span>
        </div>

        {/* Live 6-Case Simulated Outcomes Table */}
        <div className="flex-1 overflow-hidden rounded-lg border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
            <span className="font-semibold text-slate-700">
              Live 6-Case Evaluation (click a row to diff v1 vs v2 below)
            </span>
            <span className="inline-flex items-center gap-0.5 text-slate-400">
              Diff Viewer <ArrowDownRight className="h-3 w-3" />
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {sim.rows.map((row) => {
              const pill = outcomePill(row.outcome);
              const active = row.case_id === selectedCaseId;
              return (
                <button
                  key={row.case_id}
                  type="button"
                  onClick={() => onSelectCase(row.case_id, true)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                    active ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold">
                      {CASE_SHORT_LABELS[row.case_id] ?? row.case_id}
                    </span>
                    <span
                      className={`hidden font-mono text-[10px] sm:inline ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {row.package}@v{row.activeVersion}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`hidden font-mono text-[10px] md:inline ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {row.citedLines ?? 'abstain'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        active ? 'bg-white/15 text-white' : pill.cls
                      }`}
                    >
                      {pill.icon}
                      {pill.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500">
            Click <strong className="font-medium text-slate-700">Bump v2.x</strong> or a package tag above to simulate live lockfile SHA-256 invalidation.
          </div>
        </div>
      </div>
    </div>
  );
}
