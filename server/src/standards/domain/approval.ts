import { appError, err, ok, type Result } from '../../shared/result.ts';
import { fieldByCode } from './catalog.ts';
import type { Classification, Standard, TermDecision } from './standard.ts';

export const WORDING_STATEMENT =
  'The baseline file contains wording previously approved for my company. Contracts Connected does not approve legal wording.';
export const DEMO_USER = 'Demonstration user (no login)'; // A11
/** Only these catalog fields can be confirmed on every contract in P0 (BR-12; custom sensitive terms are Later). */
export const SENSITIVE_CAPABLE = new Set(['retainage_percentage']);

const OPEN_KINDS = new Set(['sensitive_candidate', 'uncertain', 'unmatched']);
const approved = () => err(appError('standards.already_approved', 'This standard is approved and locked.'));

function upsert(s: Standard, decision: TermDecision): Standard {
  return { ...s, decisions: [...s.decisions.filter((d) => d.termId !== decision.termId), decision] };
}

export function classifyTerm(
  s: Standard,
  termId: string,
  classification: Classification,
  field: string | null,
): Result<Standard> {
  if (s.status !== 'draft') return approved();
  const term = s.detection.terms.find((t) => t.id === termId);
  if (!term) return err(appError('standards.term_not_found', 'This blank does not exist.'));
  if (term.kind === 'signature_date') {
    return err(
      appError('standards.term_not_classifiable', 'Signature dates are always left empty for signing.'),
    );
  }
  if (classification === 'fixed')
    return ok(upsert(s, { termId, classification, field: null, standardValue: null }));
  if (!field || !fieldByCode(field)) {
    return err(appError('standards.unknown_field', 'Choose one of the listed kinds of blank.'));
  }
  if (classification === 'sensitive' && !SENSITIVE_CAPABLE.has(field)) {
    return err(
      appError(
        'standards.sensitive_not_available',
        'This kind of blank cannot be confirmed on every contract yet.',
      ),
    );
  }
  const previous = s.decisions.find((d) => d.termId === termId);
  const keepValue =
    classification === 'sensitive' && previous?.classification === 'sensitive'
      ? previous.standardValue
      : null;
  return ok(upsert(s, { termId, classification, field, standardValue: keepValue }));
}

/** Retainage standard value: a whole percent from 1 to 100, set by Renee (BR-14). */
export function setStandardValue(s: Standard, termId: string, value: string): Result<Standard> {
  if (s.status !== 'draft') return approved();
  const decision = s.decisions.find((d) => d.termId === termId);
  if (!decision || decision.classification !== 'sensitive') {
    return err(appError('standards.not_sensitive', 'Mark this blank as confirmed on every contract first.'));
  }
  const n = Number(value);
  if (!/^\d{1,3}$/.test(value.trim()) || n < 1 || n > 100) {
    return err(appError('standards.invalid_standard_value', 'Enter a whole percent from 1 to 100.'));
  }
  return ok(upsert(s, { ...decision, standardValue: String(n) }));
}

/** Clear matches are approved together, after the decision cards are resolved one by one (BR-17). */
export function approveClearMatches(s: Standard): Result<Standard> {
  if (s.status !== 'draft') return approved();
  const decided = new Set(s.decisions.map((d) => d.termId));
  const open = s.detection.terms.filter((t) => OPEN_KINDS.has(t.kind) && !decided.has(t.id));
  if (open.length) {
    return err(
      appError('standards.decisions_open', 'Decide the open items first.', {
        termIds: open.map((t) => t.id),
      }),
    );
  }
  let next = s;
  for (const t of s.detection.terms) {
    if (t.kind === 'clear' && !decided.has(t.id)) {
      next = upsert(next, { termId: t.id, classification: 'blank', field: t.field, standardValue: null });
    }
  }
  return ok(next);
}

export function approveStandard(
  s: Standard,
  input: { wordingConfirmed: boolean; at: Date },
): Result<Standard> {
  if (s.status !== 'draft') return approved();
  if (!input.wordingConfirmed) {
    return err(
      appError(
        'standards.wording_not_confirmed',
        'Confirm that the baseline holds wording approved for your company.',
      ),
    );
  }
  const decided = new Set(s.decisions.map((d) => d.termId));
  const open = s.detection.terms.filter((t) => t.kind !== 'signature_date' && !decided.has(t.id));
  if (open.length) {
    return err(
      appError('standards.unclassified_terms', 'Some terms are not decided yet.', {
        termIds: open.map((t) => t.id),
      }),
    );
  }
  const missing = s.decisions.filter((d) => d.classification === 'sensitive' && d.standardValue === null);
  if (missing.length) {
    return err(
      appError(
        'standards.standard_value_missing',
        'Set the standard value of every term you confirm on every contract.',
      ),
    );
  }
  const baseline = s.files.find((f) => f.fileId === s.baselineFileId)!;
  return ok({
    ...s,
    status: 'approved',
    approval: {
      approvedBy: DEMO_USER,
      approvedAt: input.at.toISOString(),
      wordingStatement: WORDING_STATEMENT,
      baselineFileName: baseline.fileName,
      baselineFingerprint: baseline.fileId,
      comparisonFiles: s.files.filter((f) => f.fileId !== s.baselineFileId).map((f) => f.fileName),
      limits: s.detection.limits,
      signatureDatesLeftEmpty: true,
    },
  });
}
