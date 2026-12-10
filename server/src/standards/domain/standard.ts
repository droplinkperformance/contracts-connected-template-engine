import type { Detection } from './detection.ts';

export type Classification = 'blank' | 'sensitive' | 'fixed';

export interface TermDecision {
  readonly termId: string;
  readonly classification: Classification;
  /** The catalog field the blank maps to (Renee may change it, BR-17). Null for fixed wording. */
  readonly field: string | null;
  /** Sensitive terms only: the standard value Renee set (BR-14), as a number of percent for retainage. */
  readonly standardValue: string | null;
}

export interface ApprovalRecord {
  readonly approvedBy: string;
  readonly approvedAt: string;
  readonly wordingStatement: string;
  readonly baselineFileName: string;
  readonly baselineFingerprint: string;
  readonly comparisonFiles: readonly string[];
  readonly limits: readonly string[];
  readonly signatureDatesLeftEmpty: true;
}

export interface Standard {
  readonly id: string;
  readonly status: 'draft' | 'approved';
  readonly createdAt: string;
  readonly files: ReadonlyArray<{ readonly fileId: string; readonly fileName: string }>;
  readonly baselineFileId: string;
  readonly detection: Detection;
  readonly decisions: readonly TermDecision[];
  readonly approval: ApprovalRecord | null;
}
