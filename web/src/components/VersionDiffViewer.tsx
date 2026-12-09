import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Binary,
  FileCode2,
  BookOpen,
} from 'lucide-react';
import {
  CASE_SHORT_LABELS,
  GOLD,
  MANIFEST,
  SOURCES_BY_ID,
} from '../data/fixtures';
import { toCodePoints, verifySpanCoordinates } from '../lib/unicode';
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
  const coords = useMemo(() => {
    if (!row?.receipt || row.receipt.start === null || row.receipt.end === null) return null;
    if (row.receipt.source_id !== source.source_id || row.receipt.quoted_text === null) return null;
    return verifySpanCoordinates(
      source.text,
      row.receipt.start,
      row.receipt.end,
      row.receipt.quoted_text,
      row.receipt.submitted_text_sha256,
    );
  }, [row, source]);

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
            source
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
            docs
          </button>
        </div>
      </div>

      {/* Identity & Verification Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-1.5 font-mono text-[10px] text-slate-600">
        <span className="truncate font-semibold text-slate-800">{source.source_id}</span>
        <div className="flex flex-wrap items-center gap-2">
          <span>commit:{source.commit.slice(0, 10)}</span>
          <span>
            sha256:{source.actual_sha256.slice(0, 10)}…
            {source.actual_sha256 === source.expected_sha256 ? ' ✓' : ' ✗'}
          </span>
        </div>
      </div>

      {/* Live Receipt Banner */}
      {row && (
        <div className="border-b border-slate-200/80 bg-white px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {row.outcome === 'correct_evidence' || row.outcome === 'correct_abstention' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-rose-600" />
              )}
              <span className="font-mono text-[11px] font-semibold text-slate-900">
                {row.arm}
              </span>
              <span className="font-mono text-[10px] text-slate-500">→ {row.outcome}</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                valid_span={String(row.valid_span)}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                right_evidence={String(row.right_evidence)}
              </span>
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
              <strong className="text-slate-800">Abstained:</strong> no supporting span returned
              {row.input_uncached_tokens !== null
                ? ` (${row.input_uncached_tokens} tok, ${row.provider_latency_ms?.toFixed(1) ?? '—'} ms prov).`
                : ' (tokens: null).'}
            </p>
          )}
          {coords && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                cp [{coords.codePointStart}, {coords.codePointEnd}) · slice={String(coords.exactSliceMatch)}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 ${
                  coords.utf16Delta !== 0
                    ? 'bg-indigo-50 font-semibold text-indigo-800 ring-1 ring-indigo-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                UTF-16 [{coords.utf16Start}, {coords.utf16End})
                {coords.utf16Delta !== 0 ? ` (+${coords.utf16Delta})` : ''}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 ${
                  coords.utf8Delta !== 0
                    ? 'bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                UTF-8 [{coords.utf8Start}, {coords.utf8End})
                {coords.utf8Delta !== 0 ? ` (+${coords.utf8Delta}B)` : ''}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Code Block */}
      <div
        ref={scrollRef}
        className="max-h-[340px] flex-1 overflow-auto bg-white p-3 font-mono text-[11px] leading-relaxed"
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

  // Live Unicode offset drift check on ledgerkit@v1.4.0:src/ledgerkit/exporter.py (case-02)
  const exporterV1 = SOURCES_BY_ID['ledgerkit@v1.4.0:src/ledgerkit/exporter.py'];
  const case02Pinned = results.cases.find(
    (r) =>
      r.case_id === 'case-02-ledgerkit-pagination-param' && r.arm === 'pinned-docs-and-source',
  );
  const unicodeDemo =
    exporterV1 &&
    case02Pinned?.receipt.start !== null &&
    case02Pinned?.receipt.end !== null &&
    case02Pinned?.receipt.quoted_text
      ? verifySpanCoordinates(
          exporterV1.text,
          case02Pinned.receipt.start,
          case02Pinned.receipt.end,
          case02Pinned.receipt.quoted_text,
          case02Pinned.receipt.submitted_text_sha256,
        )
      : null;

  return (
    <section
      id="version-diff-viewer"
      className="rounded-xl border border-slate-200 bg-white shadow-2xs"
    >
      {/* Header + Case Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Side-by-Side Versioned Source &amp; Evidence Receipt Viewer
          </h2>
          <p className="text-xs text-slate-500">
            Compare lockfile-pinned v1.x files directly beside unpinned catalog v2.x files with live Unicode code-point span verification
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
        {/* Case Question & Gold Card */}
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 lg:grid-cols-12">
          <div className="space-y-1 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-900">{activeCase.case_id}</span>
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                {activeCase.category}
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                pinned {pkg}@{v1Tag}
              </span>
              {gold.trap_version && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800">
                  trap v{gold.trap_version}
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-900">{activeCase.question}</p>
            <p className="text-xs text-slate-600">{gold.notes}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs lg:col-span-5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Gold Expectation (fixtures/gold.json)</span>
            </div>
            <p className="mt-1 font-medium text-slate-900">
              {gold.expected_status === 'abstained'
                ? `Abstain cleanly (absent in pinned ${pkg}==${gold.expected_version})`
                : gold.expected_answer}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              expected_commit={gold.expected_commit.slice(0, 12)} · live_tokens=null
            </p>
          </div>
        </div>

        {/* Unicode Offset Drift Callout for ledgerkit@v1.4.0:src/ledgerkit/exporter.py */}
        {unicodeDemo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-950">
            <div className="flex items-center gap-2">
              <Binary className="h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <span className="font-semibold">
                  Astral &amp; Multi-Byte Unicode Offset Verification (
                  <code className="font-mono">ledgerkit@v1.4.0:src/ledgerkit/exporter.py</code> L32–L33):
                </span>{' '}
                <span className="text-indigo-900">
                  Astral &amp; multi-byte chars (<code className="font-mono">U+1F9FE</code>,{' '}
                  <code className="font-mono">— € ¥ →</code>) before{' '}
                  <code className="font-mono">def list_entries(</code> separate code-point, UTF-16, and UTF-8 offsets.
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="rounded bg-white px-2 py-0.5 font-bold text-emerald-800 ring-1 ring-emerald-300">
                Code Points: {unicodeDemo.codePointStart} ✓
              </span>
              <span className="rounded bg-white px-2 py-0.5 font-semibold text-indigo-800 ring-1 ring-indigo-300">
                UTF-16: {unicodeDemo.utf16Start} (+{unicodeDemo.utf16Delta})
              </span>
              <span className="rounded bg-white px-2 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-300">
                UTF-8 Bytes: {unicodeDemo.utf8Start} (+{unicodeDemo.utf8Delta}B)
              </span>
            </div>
          </div>
        )}

        {/* Side-by-side Pinned v1 vs Unpinned v2 Source Panes */}
        {pinnedSource && unpinnedSource && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SourceCodePane
              title={`Pinned Lockfile (${pkg}@${v1Tag})`}
              badgeText={`PINNED ${v1Tag}`}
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
              title={`Unpinned Latest Catalog (${pkg}@${v2Tag})`}
              badgeText={`UNPINNED ${v2Tag}`}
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
                <strong>Why lockfile pinning matters here:</strong> Unpinned{' '}
                <code className="font-mono">docs-only</code> emitted a 100% verbatim slice (
                <code className="font-mono">valid_span=true</code>) from{' '}
                <code className="font-mono">{docsOnlyRow.receipt.source_id}</code>, yet fails{' '}
                <code className="font-mono">right_evidence</code> ({docsOnlyRow.outcome}) because{' '}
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
