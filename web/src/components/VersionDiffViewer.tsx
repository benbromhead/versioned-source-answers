import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  FileCode2,
  BookOpen,
} from 'lucide-react';
import {
  CASE_SHORT_LABELS,
  GOLD,
  MANIFEST,
  SOURCES_BY_ID,
} from '../data/fixtures';
import { APPROACH_LABELS, formatOutcomeLabel } from '../lib/labels';
import { toCodePoints } from '../lib/unicode';
import type {
  BundledSourceFile,
  ReplayCaseRow,
  ReplayResultsData,
  SourceKind,
} from '../types/versioned';

interface VersionDiffViewerProps {
  selectedCaseId: string;
  onSelectCase: (caseId: string) => void;
  results: ReplayResultsData;
}

interface HighlightRange {
  start: number;
  end: number;
  tone: 'pinned-ok' | 'unpinned-bad';
}

function renderCodeLine(
  lineCps: string[],
  lineStartCp: number,
  range: HighlightRange | null,
): React.ReactNode {
  if (!range) return lineCps.join('');
  const lineEndCp = lineStartCp + lineCps.length;
  if (!(range.start < lineEndCp && range.end > lineStartCp)) {
    return lineCps.join('');
  }

  const segStart = Math.max(0, range.start - lineStartCp);
  const segEnd = Math.min(lineCps.length, range.end - lineStartCp);
  const before = lineCps.slice(0, segStart).join('');
  const highlighted = lineCps.slice(segStart, segEnd).join('');
  const after = lineCps.slice(segEnd).join('');

  const markCls =
    range.tone === 'pinned-ok'
      ? 'rounded-xs bg-emerald-200/85 px-0.5 text-emerald-950 ring-1 ring-emerald-400'
      : 'rounded-xs bg-rose-200/85 px-0.5 text-rose-950 ring-1 ring-rose-400';

  return (
    <>
      {before && <span>{before}</span>}
      <mark className={markCls}>{highlighted}</mark>
      {after && <span>{after}</span>}
    </>
  );
}

function splitLinesWithCp(text: string): { lineNum: number; startCp: number; cps: string[] }[] {
  const cps = toCodePoints(text);
  const lines: { lineNum: number; startCp: number; cps: string[] }[] = [];
  let start = 0;
  let lineNum = 1;
  for (let i = 0; i < cps.length; i += 1) {
    if (cps[i] === '\n') {
      lines.push({ lineNum, startCp: start, cps: cps.slice(start, i) });
      start = i + 1;
      lineNum += 1;
    }
  }
  if (start <= cps.length) {
    lines.push({ lineNum, startCp: start, cps: cps.slice(start) });
  }
  return lines;
}

function SourceCodePane({
  title,
  badgeText,
  tone,
  source,
  highlight,
  row,
  kindToggle,
  onToggleKind,
}: {
  title: string;
  badgeText: string;
  tone: 'pinned' | 'unpinned';
  source: BundledSourceFile;
  highlight: HighlightRange | null;
  row: ReplayCaseRow | undefined;
  kindToggle: SourceKind;
  onToggleKind: (k: SourceKind) => void;
}) {
  const lines = useMemo(() => splitLinesWithCp(source.text), [source.text]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    if (row?.receipt.line_start && row.receipt.source_id === source.source_id) {
      const approxLineHeight = 18;
      container.scrollTop = Math.max(0, (row.receipt.line_start - 5) * approxLineHeight);
    } else {
      container.scrollTop = 0;
    }
  }, [row, source.source_id]);

  const borderCls =
    tone === 'pinned' ? 'border-emerald-200 bg-emerald-50/20' : 'border-rose-200 bg-rose-50/20';
  const badgeCls =
    tone === 'pinned'
      ? 'bg-emerald-100 text-emerald-800'
      : 'bg-rose-100 text-rose-800';

  return (
    <div className={`flex flex-col overflow-hidden rounded-xl border ${borderCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${badgeCls}`}>
            {badgeText}
          </span>
          <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
        </div>

        <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => onToggleKind('source')}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition ${
              kindToggle === 'source'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="h-3 w-3" />
            Source
          </button>
          <button
            type="button"
            onClick={() => onToggleKind('docs')}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition ${
              kindToggle === 'docs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3 w-3" />
            Docs
          </button>
        </div>
      </div>

      {/* Identity Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-1.5 font-mono text-[10px] text-slate-600">
        <span className="truncate font-semibold text-slate-800">{source.source_id}</span>
        <span>commit:{source.commit.slice(0, 10)}</span>
      </div>

      {/* Answer Banner */}
      {row && (
        <div className="border-b border-slate-200/80 bg-white px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {row.outcome === 'correct_evidence' || row.outcome === 'correct_abstention' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-rose-600" />
              )}
              <span className="text-xs font-semibold text-slate-900">
                {APPROACH_LABELS[row.arm]}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-medium">
              {row.outcome === 'correct_evidence' && (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800 ring-1 ring-emerald-200">
                  Matched installed v1
                </span>
              )}
              {row.outcome === 'correct_abstention' && (
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-800 ring-1 ring-teal-200">
                  Correct &apos;Not found&apos;
                </span>
              )}
              {row.outcome === 'wrong_version_evidence' && (
                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800 ring-1 ring-rose-200">
                  Wrong version (v2 docs)
                </span>
              )}
              {row.outcome === 'false_answer_on_absent' && (
                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800 ring-1 ring-rose-200">
                  Answered v2-only feature
                </span>
              )}
              {row.outcome === 'false_abstention' && (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-900 ring-1 ring-amber-200">
                  {formatOutcomeLabel(row.outcome)}
                </span>
              )}
            </div>
          </div>
          {row.answer ? (
            <p className="mt-1 text-[11px] text-slate-700">
              <strong className="text-slate-900">Answer:</strong> {row.answer}{' '}
              {row.cited_lines && (
                <span className="font-mono text-[10px] text-slate-500">
                  ({row.cited_path} {row.cited_lines})
                </span>
              )}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-600">
              <strong className="text-slate-800">Said &apos;Not found&apos;:</strong> no matching quote in these files
              {row.input_uncached_tokens !== null
                ? ` (${row.input_uncached_tokens} tok, ${row.provider_latency_ms?.toFixed(1) ?? '—'} ms).`
                : ' (offline tokens: null).'}
            </p>
          )}
        </div>
      )}

      {/* Code Block */}
      <div
        ref={scrollRef}
        className="max-h-[320px] flex-1 overflow-auto bg-white p-3 font-mono text-[11px] leading-relaxed"
      >
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line) => (
              <tr key={line.lineNum} className="hover:bg-slate-50/90">
                <td className="w-8 select-none pr-2.5 text-right align-top text-[10px] text-slate-400">
                  {line.lineNum}
                </td>
                <td className="whitespace-pre text-slate-800">
                  {renderCodeLine(line.cps, line.startCp, highlight)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VersionDiffViewer({
  selectedCaseId,
  onSelectCase,
  results,
}: VersionDiffViewerProps) {
  const activeCase = useMemo(
    () => MANIFEST.cases.find((c) => c.case_id === selectedCaseId) ?? MANIFEST.cases[0],
    [selectedCaseId],
  );

  const gold = activeCase ? GOLD.cases[activeCase.case_id] : undefined;

  const pinnedRow = useMemo(
    () =>
      results.cases.find(
        (r) => r.case_id === activeCase?.case_id && r.arm === 'pinned-docs-and-source',
      ),
    [activeCase, results],
  );
  const docsOnlyRow = useMemo(
    () =>
      results.cases.find(
        (r) => r.case_id === activeCase?.case_id && r.arm === 'docs-only',
      ),
    [activeCase, results],
  );

  const defaultPinnedKind: SourceKind =
    pinnedRow?.receipt.source_kind === 'docs' ? 'docs' : 'source';
  const [pinnedKindOverride, setPinnedKindOverride] = useState<Record<string, SourceKind>>({});
  const [unpinnedKindOverride, setUnpinnedKindOverride] = useState<Record<string, SourceKind>>({});

  if (!activeCase || !gold) return null;

  const pinnedKind = pinnedKindOverride[activeCase.case_id] ?? defaultPinnedKind;
  const unpinnedKind = unpinnedKindOverride[activeCase.case_id] ?? 'docs';

  const pkg = activeCase.package;
  const v1Tag = pkg === 'ledgerkit' ? 'v1.4.0' : 'v1.2.0';
  const v2Tag = pkg === 'ledgerkit' ? 'v2.0.0' : 'v2.1.0';
  const docPath = pkg === 'ledgerkit' ? 'docs/api.md' : 'docs/reference.md';
  const srcPath = pkg === 'ledgerkit' ? 'src/ledgerkit/exporter.py' : 'src/retrypolicy/policy.py';

  const pinnedSourceId = `${pkg}@${v1Tag}:${pinnedKind === 'source' ? srcPath : docPath}`;
  const unpinnedSourceId = `${pkg}@${v2Tag}:${unpinnedKind === 'source' ? srcPath : docPath}`;

  const pinnedSource = SOURCES_BY_ID[pinnedSourceId];
  const unpinnedSource = SOURCES_BY_ID[unpinnedSourceId];

  const pinnedHighlight: HighlightRange | null =
    pinnedRow?.receipt.source_id === pinnedSourceId &&
    pinnedRow.receipt.start !== null &&
    pinnedRow.receipt.end !== null
      ? { start: pinnedRow.receipt.start, end: pinnedRow.receipt.end, tone: 'pinned-ok' }
      : null;

  const unpinnedHighlight: HighlightRange | null =
    docsOnlyRow?.receipt.source_id === unpinnedSourceId &&
    docsOnlyRow.receipt.start !== null &&
    docsOnlyRow.receipt.end !== null
      ? { start: docsOnlyRow.receipt.start, end: docsOnlyRow.receipt.end, tone: 'unpinned-bad' }
      : null;

  return (
    <section
      id="version-diff-viewer"
      className="rounded-xl border border-slate-200 bg-white shadow-2xs"
    >
      {/* Header + Question Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Compare Installed v1 vs Newer v2 Files Side by Side
          </h2>
          <p className="text-xs text-slate-500">
            See the exact lines highlighted by <code className="font-mono text-[11px]">osp-gen1</code> in your installed v1 files beside the newer v2 docs
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MANIFEST.cases.map((c) => {
            const active = c.case_id === activeCase.case_id;
            return (
              <button
                key={c.case_id}
                type="button"
                onClick={() => onSelectCase(c.case_id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {CASE_SHORT_LABELS[c.case_id] ?? c.case_id}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Question & Expected Answer Card */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 lg:grid-cols-12">
          <div className="space-y-1 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                {CASE_SHORT_LABELS[activeCase.case_id] ?? activeCase.case_id}
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                installed {pkg}@{v1Tag}
              </span>
              {gold.trap_version && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800">
                  newer v{gold.trap_version} differs
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-900">{activeCase.question}</p>
            <p className="text-xs text-slate-600">{gold.notes}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs lg:col-span-5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Expected Answer for Installed v1</span>
            </div>
            <p className="mt-1 font-medium text-slate-900">
              {gold.expected_status === 'abstained'
                ? `Should say 'Not found' (not in installed ${pkg}==${gold.expected_version})`
                : gold.expected_answer}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              lockfile: {pkg}=={gold.expected_version} · commit {gold.expected_commit.slice(0, 12)}
            </p>
          </div>
        </div>

        {/* Side-by-side Installed v1 vs Latest v2 Panes */}
        {pinnedSource && unpinnedSource && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SourceCodePane
              title={`Installed Lockfile (${pkg}@${v1Tag})`}
              badgeText={`INSTALLED ${v1Tag}`}
              tone="pinned"
              source={pinnedSource}
              highlight={pinnedHighlight}
              row={pinnedRow}
              kindToggle={pinnedKind}
              onToggleKind={(k) =>
                setPinnedKindOverride((prev) => ({ ...prev, [activeCase.case_id]: k }))
              }
            />

            <SourceCodePane
              title={`Latest Online Docs (${pkg}@${v2Tag})`}
              badgeText={`NEWER ${v2Tag}`}
              tone="unpinned"
              source={unpinnedSource}
              highlight={unpinnedHighlight}
              row={docsOnlyRow}
              kindToggle={unpinnedKind}
              onToggleKind={(k) =>
                setUnpinnedKindOverride((prev) => ({ ...prev, [activeCase.case_id]: k }))
              }
            />
          </div>
        )}

        {docsOnlyRow &&
          (docsOnlyRow.outcome === 'wrong_version_evidence' ||
            docsOnlyRow.outcome === 'false_answer_on_absent') && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>
                <strong>Why lockfile pinning matters here:</strong> Latest v2 docs only pulled a real quote from{' '}
                <code className="font-mono">{docsOnlyRow.receipt.source_id}</code>, yet that answer breaks your code because{' '}
                <code className="font-mono">deps.lock.json</code> pins{' '}
                <code className="font-mono">
                  {pkg}=={docsOnlyRow.pinned_version}
                </code>
                .
              </span>
            </div>
          )}
      </div>
    </section>
  );
}
