import type { ArmId, ReplayCaseRow } from '../types/versioned';

export const APPROACH_LABELS: Record<ArmId, string> = {
  'docs-only': 'Latest v2 docs only',
  'code-only': 'Installed v1 source code only',
  'pinned-docs-and-source': 'Installed v1 docs + source code',
};

export const APPROACH_SHORT_LABELS: Record<ArmId, string> = {
  'docs-only': 'Latest v2 docs',
  'code-only': 'v1 source only',
  'pinned-docs-and-source': 'v1 docs + source',
};

export const APPROACH_ORDER: ArmId[] = [
  'docs-only',
  'code-only',
  'pinned-docs-and-source',
];

export function formatOutcomeLabel(outcome: ReplayCaseRow['outcome']): string {
  switch (outcome) {
    case 'correct_evidence':
      return 'Correct (v1)';
    case 'correct_abstention':
      return "Correct 'Not found'";
    case 'wrong_version_evidence':
      return 'Wrong version (v2)';
    case 'false_answer_on_absent':
      return 'Answered v2-only feature';
    case 'false_abstention':
      return "Missed (said 'Not found')";
    default:
      return outcome;
  }
}
