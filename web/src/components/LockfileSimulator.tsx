import { useMemo, useState } from 'react';
import {
  Lock,
  Unlock,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  MinusCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { CASE_SHORT_LABELS } from '../data/fixtures';
import { APPROACH_LABELS, APPROACH_SHORT_LABELS, formatOutcomeLabel } from '../lib/labels';
import { auditPackagePin, runVersionPinSimulation } from '../lib/simulator';
import type {
  ArmId,
  DatasetMode,
  ReplayCaseRow,
  ReplayResultsData,
  VersionPinSelection,
} from '../types/versioned';

interface LockfileSimulatorProps {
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

export function LockfileSimulator({
  selectedCaseId,
  onSelectCase,
  results,
  datasetMode,
}: LockfileSimulatorProps) {
  const [simArm, setSimArm] = useState<ArmId>('pinned-docs-and-source');
  const [pins, setPins] = useState<VersionPinSelection>({
    ledgerkit: '1.4.0',
    retrypolicy: '1.2.0',
  });

  const effectiveLedgerkitVer = simArm === 'docs-only' ? '2.0.0' : pins.ledgerkit;
  const effectiveRetryVer = simArm === 'docs-only' ? '2.1.0' : pins.retrypolicy;

  const lkAudit = useMemo(
    () => auditPackagePin('ledgerkit', effectiveLedgerkitVer),
    [effectiveLedgerkitVer],
  );
  const rpAudit = useMemo(
    () => auditPackagePin('retrypolicy', effectiveRetryVer),
    [effectiveRetryVer],
  );

  const sim = useMemo(() => runVersionPinSimulation(simArm, pins, results), [simArm, pins, results]);
  const anyDrift = lkAudit.isDrifted || rpAudit.isDrifted;

  const toggleLedgerkit = () => {
    if (simArm === 'docs-only') setSimArm('pinned-docs-and-source');
    setPins((prev) => ({
      ...prev,
      ledgerkit: prev.ledgerkit === '1.4.0' ? '2.0.0' : '1.4.0',
    }));
  };

  const toggleRetrypolicy = () => {
    if (simArm === 'docs-only') setSimArm('pinned-docs-and-source');
    setPins((prev) => ({
      ...prev,
      retrypolicy: prev.retrypolicy === '1.2.0' ? '2.1.0' : '1.2.0',
    }));
  };

  const resetToLockfile = () => {
    setSimArm('pinned-docs-and-source');
    setPins({ ledgerkit: '1.4.0', retrypolicy: '1.2.0' });
  };

  const simulateUnpinnedV2 = () => {
    setSimArm('pinned-docs-and-source');
    setPins({ ledgerkit: '2.0.0', retrypolicy: '2.1.0' });
  };

  return (
    <section
      id="lockfile-sandbox"
      aria-label="Try It Yourself: Simulate Lockfile Drift"
      className="rounded-xl border border-indigo-200/90 bg-white shadow-2xs"
    >
      {/* Clear Sandbox Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/50 px-5 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              <SlidersHorizontal className="h-3 w-3" />
              Interactive Sandbox · Browser Simulation
            </span>
            <h2 className="text-sm font-semibold text-slate-900">
              Try It Yourself: Simulate Lockfile Drift
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Toggle either package from its installed v1 version to v2.x to preview how version drift breaks answers. This sandbox is completely separate from the measured <code className="font-mono text-[11px]">osp-gen1</code> results above.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetToLockfile}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to v1 lockfile
          </button>
          <button
            type="button"
            onClick={simulateUnpinnedV2}
            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
          >
            <Unlock className="h-3 w-3" />
            Simulate v2 drift
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-12">
        {/* Left: Package Pin Toggles & Setup Picker */}
        <div className="space-y-3 lg:col-span-5">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700">
              1. Pick a simulated setup
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['pinned-docs-and-source', 'code-only', 'docs-only'] as ArmId[]).map((id) => {
                const active = simArm === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSimArm(id)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition ${
                      active
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {APPROACH_SHORT_LABELS[id]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-700">
              2. Toggle package versions against <code className="font-mono text-[11px]">deps.lock.json</code>
            </div>
            <div className="space-y-2.5">
              {[
                { audit: lkAudit, onToggle: toggleLedgerkit, v1: 'v1.4.0', v2: 'v2.0.0' },
                { audit: rpAudit, onToggle: toggleRetrypolicy, v1: 'v1.2.0', v2: 'v2.1.0' },
              ].map(({ audit, onToggle, v1, v2 }) => (
                <div
                  key={audit.pkg}
                  className={`rounded-lg border p-3 transition ${
                    audit.isDrifted
                      ? 'border-rose-300 bg-rose-50/60'
                      : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {audit.isDrifted ? (
                        <ShieldAlert className="h-4 w-4 text-rose-600" />
                      ) : (
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      )}
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {audit.pkg}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        (installed: {v1}, latest: {v2})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={onToggle}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                        audit.isDrifted
                          ? 'border-rose-300 bg-white text-rose-700 hover:bg-rose-100'
                          : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {audit.isDrifted ? (
                        <Unlock className="h-3 w-3" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      Using {audit.activeTag}
                    </button>
                  </div>

                  <div className="mt-2 space-y-1">
                    {audit.files.map((f) => (
                      <div
                        key={f.path}
                        className="flex items-center justify-between rounded bg-white/90 px-2 py-1 font-mono text-[10px] ring-1 ring-slate-200/80"
                      >
                        <span className="truncate text-slate-700">{f.path}</span>
                        <span
                          className={`shrink-0 font-semibold ${
                            f.sha256Match ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {f.sha256Match ? `Matches ${v1} lockfile` : `Drifted to ${v2}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Simulated Outcome Preview */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              anyDrift
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : sim.falseAbstentionCount > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-950'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950'
            }`}
          >
            <span className="font-medium">
              {anyDrift
                ? `Simulated version drift: ${sim.wrongVersionCount} wrong-version errors + ${sim.falseAnswerOnAbsentCount} v2-only feature answered`
                : sim.falseAbstentionCount > 0
                  ? datasetMode === 'live'
                    ? `Simulated lockfile match (0 wrong-version); ${APPROACH_LABELS[simArm]} had ${sim.falseAbstentionCount} honest miss (C03)`
                    : 'Simulated lockfile match (0 wrong-version); source-only misses 1 doc-only question (C03)'
                  : `Simulated lockfile match: ${sim.passCount}/${sim.totalCases} accurate answers (0 version drift)`}
            </span>
            <span className="font-mono text-xs font-bold">
              Simulated: {sim.passCount}/{sim.totalCases}
            </span>
          </div>

          <div className="flex-1 overflow-hidden rounded-lg border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
              <span className="font-semibold text-slate-700">
                Simulated 6-Question Preview ({APPROACH_LABELS[simArm]})
              </span>
              <span className="font-mono text-slate-500">
                {sim.totalContextChars.toLocaleString()} chars searched
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {sim.rows.map((row) => {
                const style = outcomeStyle(row.outcome);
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
                      <span className="font-semibold">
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

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active ? 'bg-white/15 text-white' : style.cls
                      }`}
                    >
                      {style.icon}
                      {formatOutcomeLabel(row.outcome)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
