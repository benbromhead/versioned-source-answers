export type ArmId = 'docs-only' | 'code-only' | 'pinned-docs-and-source';
export type DatasetMode = 'live' | 'fixture';
export type PackageName = 'ledgerkit' | 'retrypolicy';
export type SourceKind = 'docs' | 'source';

export interface LockfilePackageEntry {
  version: string;
  tag: string;
  repo: string;
  commit: string;
  files: Record<string, string>;
}

export interface LockfileData {
  lockfile_version: string;
  project: string;
  packages: Record<PackageName, LockfilePackageEntry>;
}

export interface CatalogEntry {
  source_id: string;
  package: PackageName;
  version: string;
  tag: string;
  repo: string;
  commit: string;
  path: string;
  source_kind: SourceKind;
  relative_file: string;
  sha256: string;
  is_latest: boolean;
}

export interface BenchmarkCase {
  case_id: string;
  package: PackageName;
  category: string;
  question: string;
}

export interface ManifestData {
  fixture_id: string;
  description: string;
  text_normalization: string;
  lockfile_path: string;
  catalog: CatalogEntry[];
  cases: BenchmarkCase[];
}

export interface GoldAcceptableEvidence {
  source_id: string;
  required_substrings: string[];
}

export interface GoldCaseEntry {
  expected_status: 'answered' | 'abstained';
  expected_package: PackageName;
  expected_version: string;
  expected_tag: string;
  expected_commit: string;
  expected_answer: string | null;
  acceptable_evidence: GoldAcceptableEvidence[];
  trap_version: string | null;
  notes: string;
}

export interface GoldData {
  fixture_id: string;
  note: string;
  cases: Record<string, GoldCaseEntry>;
}

export interface ReplayReceipt {
  status: 'answered' | 'abstained' | 'error';
  source_id: string | null;
  package: PackageName | null;
  version: string | null;
  tag: string | null;
  repo: string | null;
  commit: string | null;
  path: string | null;
  source_kind: SourceKind | null;
  submitted_text_sha256: string | null;
  start: number | null;
  end: number | null;
  quoted_text: string | null;
  line_start: number | null;
  line_end: number | null;
  text_normalization: string;
}

export interface ReplayCaseRow {
  case_id: string;
  arm: ArmId;
  mode: string;
  model: string | null;
  version: string;
  outcome:
    | 'correct_evidence'
    | 'correct_abstention'
    | 'wrong_version_evidence'
    | 'wrong_evidence'
    | 'false_abstention'
    | 'false_answer_on_absent'
    | 'invalid_span'
    | 'ambiguous'
    | 'error';
  valid_span: boolean | null;
  right_evidence: boolean | null;
  abstained: boolean;
  end_to_end_ms: number;
  provider_latency_ms: number | null;
  tool_calls: number;
  input_uncached_tokens: number | null;
  input_cached_tokens: number | null;
  output_tokens: number | null;
  selector_tokens: number | null;
  measured_cost: number | null;
  package: PackageName;
  expected_status: 'answered' | 'abstained';
  pinned_version: string;
  cited_version: string | null;
  cited_tag: string | null;
  cited_commit: string | null;
  cited_path: string | null;
  cited_lines: string | null;
  context_files_searched: number;
  context_chars_searched: number;
  answer: string | null;
  receipt: ReplayReceipt;
  validation_errors: string[];
  error_message: string | null;
  request_id?: string | null;
  spans?: ReplayReceipt[];
  evidence_spans?: ReplayReceipt[];
}

export interface ArmSummaryData {
  total_cases: number;
  answerable_cases: number;
  unanswerable_cases: number;
  answered_correctly: number;
  correct_abstentions: number;
  overall_pass_count: number;
  overall_pass_rate: number;
  answerable_recall: number;
  answerable_coverage: number;
  abstention_accuracy: number;
  emitted_spans: number;
  valid_spans: number;
  valid_span_rate: number;
  wrong_version_failures: number;
  false_abstentions: number;
  false_answers_on_absent: number;
  invalid_spans: number;
  ambiguous_cases: number;
  errors: number;
  total_context_files_searched: number;
  total_context_chars_searched: number;
  total_input_uncached_tokens: number | null;
  total_measured_cost: number | null;
  tokens_per_success: number | null;
}

export interface ReplayResultsData {
  variant: string;
  fixture_id: string;
  mode: string;
  run_label: string;
  live_api_executed: boolean;
  live_status: string;
  condition: string;
  executed_at_utc: string;
  text_normalization: string;
  lockfile: {
    project: string;
    packages: Record<
      PackageName,
      {
        pinned_version: string;
        pinned_tag: string;
        pinned_commit: string;
        repo: string;
        latest_catalog_version: string;
      }
    >;
  };
  arms: ArmId[];
  summary: Record<ArmId, ArmSummaryData>;
  cases: ReplayCaseRow[];
}

export interface BundledSourceFile {
  source_id: string;
  package: PackageName;
  version: string;
  tag: string;
  repo: string;
  commit: string;
  path: string;
  source_kind: SourceKind;
  is_latest: boolean;
  expected_sha256: string;
  actual_sha256: string;
  text: string;
  codePoints: number;
  utf16Units: number;
  utf8Bytes: number;
  lines: number;
}

export interface VersionPinSelection {
  ledgerkit: '1.4.0' | '2.0.0';
  retrypolicy: '1.2.0' | '2.1.0';
}

export interface SimulatedCaseOutcome {
  case_id: string;
  package: PackageName;
  activeVersion: string;
  pinnedVersion: string;
  versionDrifted: boolean;
  outcome: ReplayCaseRow['outcome'];
  passed: boolean;
  validSpan: boolean | null;
  rightEvidence: boolean | null;
  citedVersion: string | null;
  citedPath: string | null;
  citedLines: string | null;
  contextChars: number;
  contextFiles: number;
  answer: string | null;
  receipt: ReplayReceipt;
}
