import lockfileJson from '../../../fixtures/project/deps.lock.json';
import manifestJson from '../../../fixtures/manifest.json';
import goldJson from '../../../fixtures/gold.json';
import replayResultsJson from '../../../examples/fixture_replay_results.json';
import liveResultsJson from '../../../examples/live_osp_gen1_report.json';

import lk14DocsRaw from '../../../fixtures/packages/ledgerkit/v1.4.0/docs/api.md?raw';
import lk14SrcRaw from '../../../fixtures/packages/ledgerkit/v1.4.0/src/ledgerkit/exporter.py?raw';
import lk20DocsRaw from '../../../fixtures/packages/ledgerkit/v2.0.0/docs/api.md?raw';
import lk20SrcRaw from '../../../fixtures/packages/ledgerkit/v2.0.0/src/ledgerkit/exporter.py?raw';
import rp12DocsRaw from '../../../fixtures/packages/retrypolicy/v1.2.0/docs/reference.md?raw';
import rp12SrcRaw from '../../../fixtures/packages/retrypolicy/v1.2.0/src/retrypolicy/policy.py?raw';
import rp21DocsRaw from '../../../fixtures/packages/retrypolicy/v2.1.0/docs/reference.md?raw';
import rp21SrcRaw from '../../../fixtures/packages/retrypolicy/v2.1.0/src/retrypolicy/policy.py?raw';

import type {
  BundledSourceFile,
  GoldData,
  LockfileData,
  ManifestData,
  ReplayResultsData,
} from '../types/versioned';
import { sha256Text, utf8ByteLength } from '../lib/sha256';
import { normalizeLf, toCodePoints } from '../lib/unicode';

export const LOCKFILE = lockfileJson as unknown as LockfileData;
export const MANIFEST = manifestJson as unknown as ManifestData;
export const GOLD = goldJson as unknown as GoldData;
export const REPLAY_RESULTS = replayResultsJson as unknown as ReplayResultsData;
export const LIVE_RESULTS = liveResultsJson as unknown as ReplayResultsData;
export const LIVE_RUN_DATE = LIVE_RESULTS.executed_at_utc.slice(0, 10);

const RAW_BY_SOURCE_ID: Record<string, string> = {
  'ledgerkit@v1.4.0:docs/api.md': lk14DocsRaw,
  'ledgerkit@v1.4.0:src/ledgerkit/exporter.py': lk14SrcRaw,
  'ledgerkit@v2.0.0:docs/api.md': lk20DocsRaw,
  'ledgerkit@v2.0.0:src/ledgerkit/exporter.py': lk20SrcRaw,
  'retrypolicy@v1.2.0:docs/reference.md': rp12DocsRaw,
  'retrypolicy@v1.2.0:src/retrypolicy/policy.py': rp12SrcRaw,
  'retrypolicy@v2.1.0:docs/reference.md': rp21DocsRaw,
  'retrypolicy@v2.1.0:src/retrypolicy/policy.py': rp21SrcRaw,
};

export const SOURCES_BY_ID: Record<string, BundledSourceFile> = Object.fromEntries(
  MANIFEST.catalog.map((entry) => {
    const raw = RAW_BY_SOURCE_ID[entry.source_id];
    if (raw === undefined) {
      throw new Error(`Missing bundled package source: ${entry.source_id}`);
    }
    const normalized = normalizeLf(raw);
    const actualSha = sha256Text(normalized);
    const bundled: BundledSourceFile = {
      source_id: entry.source_id,
      package: entry.package,
      version: entry.version,
      tag: entry.tag,
      repo: entry.repo,
      commit: entry.commit,
      path: entry.path,
      source_kind: entry.source_kind,
      is_latest: entry.is_latest,
      expected_sha256: entry.sha256,
      actual_sha256: actualSha,
      text: normalized,
      codePoints: toCodePoints(normalized).length,
      utf16Units: normalized.length,
      utf8Bytes: utf8ByteLength(normalized),
      lines: normalized.split('\n').length,
    };
    return [entry.source_id, bundled];
  }),
);

export const CASE_SHORT_LABELS: Record<string, string> = {
  'case-01-ledgerkit-default-format': 'C01 Default Format',
  'case-02-ledgerkit-pagination-param': 'C02 Pagination & Unicode',
  'case-03-ledgerkit-csv-bom-guarantee': 'C03 CSV BOM Contract',
  'case-04-retrypolicy-defaults': 'C04 Retry Defaults',
  'case-05-retrypolicy-jitter-v2-only': 'C05 Jitter (v2-only)',
  'case-06-retrypolicy-nonexistent-option': 'C06 Nonexistent Option',
};
