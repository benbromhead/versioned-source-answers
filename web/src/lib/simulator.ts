/**
 * Pure TypeScript Lockfile & Version-Pin Simulator.
 * Evaluates live lockfile SHA-256 verification and simulates how unpinning/bumping
 * ledgerkit or retrypolicy to v2.x introduces wrong_version_evidence and
 * false_answer_on_absent (jitter_ratio) failures against the installed lockfile.
 */

import { LOCKFILE, MANIFEST, REPLAY_RESULTS, SOURCES_BY_ID } from '../data/fixtures';
import type {
  ArmId,
  PackageName,
  ReplayCaseRow,
  ReplayResultsData,
  SimulatedCaseOutcome,
  VersionPinSelection,
} from '../types/versioned';

export interface LockfileFileAudit {
  path: string;
  sourceId: string;
  lockedSha256: string;
  activeSha256: string;
  sha256Match: boolean;
  codePoints: number;
}

export interface PackageLockAudit {
  pkg: PackageName;
  pinnedVersion: string;
  pinnedTag: string;
  pinnedCommit: string;
  activeVersion: string;
  activeTag: string;
  activeCommit: string;
  isDrifted: boolean;
  files: LockfileFileAudit[];
}

export function auditPackagePin(
  pkg: PackageName,
  activeVersion: string,
): PackageLockAudit {
  const locked = LOCKFILE.packages[pkg];
  const activeTag = `v${activeVersion}`;
  const matchingCatalog = MANIFEST.catalog.filter(
    (c) => c.package === pkg && c.version === activeVersion,
  );
  const activeCommit = matchingCatalog[0]?.commit ?? locked.commit;

  const files: LockfileFileAudit[] = Object.entries(locked.files).map(([relPath, lockedSha]) => {
    const sourceId = `${pkg}@${activeTag}:${relPath}`;
    const src = SOURCES_BY_ID[sourceId];
    const actualSha = src?.actual_sha256 ?? '';
    return {
      path: relPath,
      sourceId,
      lockedSha256: lockedSha,
      activeSha256: actualSha,
      sha256Match: actualSha === lockedSha,
      codePoints: src?.codePoints ?? 0,
    };
  });

  return {
    pkg,
    pinnedVersion: locked.version,
    pinnedTag: locked.tag,
    pinnedCommit: locked.commit,
    activeVersion,
    activeTag,
    activeCommit,
    isDrifted: activeVersion !== locked.version,
    files,
  };
}

export interface SimulationSummary {
  arm: ArmId;
  pins: VersionPinSelection;
  passCount: number;
  totalCases: number;
  wrongVersionCount: number;
  falseAnswerOnAbsentCount: number;
  falseAbstentionCount: number;
  totalContextChars: number;
  totalContextFiles: number;
  rows: SimulatedCaseOutcome[];
}

function findReplayRow(
  caseId: string,
  arm: ArmId,
  results: ReplayResultsData,
): ReplayCaseRow {
  const found = results.cases.find((r) => r.case_id === caseId && r.arm === arm);
  if (!found) {
    throw new Error(`Missing replay row for ${caseId} (${arm})`);
  }
  return found;
}

export function runVersionPinSimulation(
  arm: ArmId,
  pins: VersionPinSelection,
  results: ReplayResultsData = REPLAY_RESULTS,
): SimulationSummary {
  const rows: SimulatedCaseOutcome[] = MANIFEST.cases.map((task) => {
    const lockedVer = LOCKFILE.packages[task.package].version;
    const activeVer = pins[task.package];
    const drifted = activeVer !== lockedVer;

    // Determine effective row:
    // - docs-only always queries latest v2.x docs (ignoring lockfile)
    // - code-only / pinned-docs-and-source follow the user's selected pin version;
    //   if the user simulates unpinning/bumping a package to v2.x, it falls back to
    //   unpinned v2 behavior (producing wrong_version_evidence & false_answer_on_absent).
    let effectiveRow: ReplayCaseRow;
    if (arm === 'docs-only') {
      effectiveRow = findReplayRow(task.case_id, 'docs-only', results);
    } else if (drifted) {
      effectiveRow = findReplayRow(task.case_id, 'docs-only', results);
    } else {
      effectiveRow = findReplayRow(task.case_id, arm, results);
    }

    const passed =
      effectiveRow.outcome === 'correct_evidence' ||
      effectiveRow.outcome === 'correct_abstention';

    // Compute accurate context chars searched for the chosen arm & version
    const activeTag = arm === 'docs-only'
      ? (task.package === 'ledgerkit' ? 'v2.0.0' : 'v2.1.0')
      : `v${activeVer}`;
    const searchedSources = MANIFEST.catalog.filter((c) => {
      if (c.package !== task.package || c.tag !== activeTag) return false;
      if (arm === 'docs-only') return c.source_kind === 'docs';
      if (arm === 'code-only') return c.source_kind === 'source';
      return true;
    });
    const contextChars = searchedSources.reduce(
      (sum, c) => sum + (SOURCES_BY_ID[c.source_id]?.codePoints ?? 0),
      0,
    );

    return {
      case_id: task.case_id,
      package: task.package,
      activeVersion: arm === 'docs-only' ? (task.package === 'ledgerkit' ? '2.0.0' : '2.1.0') : activeVer,
      pinnedVersion: lockedVer,
      versionDrifted: arm === 'docs-only' || drifted,
      outcome: effectiveRow.outcome,
      passed,
      validSpan: effectiveRow.valid_span,
      rightEvidence: effectiveRow.right_evidence,
      citedVersion: effectiveRow.cited_version,
      citedPath: effectiveRow.cited_path,
      citedLines: effectiveRow.cited_lines,
      contextChars,
      contextFiles: searchedSources.length,
      answer: effectiveRow.answer,
      receipt: effectiveRow.receipt,
    };
  });

  return {
    arm,
    pins,
    passCount: rows.filter((r) => r.passed).length,
    totalCases: rows.length,
    wrongVersionCount: rows.filter((r) => r.outcome === 'wrong_version_evidence').length,
    falseAnswerOnAbsentCount: rows.filter((r) => r.outcome === 'false_answer_on_absent').length,
    falseAbstentionCount: rows.filter((r) => r.outcome === 'false_abstention').length,
    totalContextChars: rows.reduce((acc, r) => acc + r.contextChars, 0),
    totalContextFiles: rows.reduce((acc, r) => acc + r.contextFiles, 0),
    rows,
  };
}
