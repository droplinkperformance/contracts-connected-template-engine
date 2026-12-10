import { describe, expect, it } from 'vitest';
import { readPackage } from '../../src/documents/index.ts';
import { detect, type SourceFile } from '../../src/standards/domain/detection.ts';
import {
  approveClearMatches,
  approveStandard,
  classifyTerm,
  setStandardValue,
  WORDING_STATEMENT,
} from '../../src/standards/domain/approval.ts';
import type { Standard } from '../../src/standards/domain/standard.ts';
import type { Result } from '../../src/shared/result.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';

const src = (k: keyof typeof SAMPLE_NAMES): SourceFile => {
  const r = readPackage(readSample(k));
  if (!r.ok) throw new Error();
  return { fileId: k, fileName: SAMPLE_NAMES[k], pkg: r.value };
};
const value = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
};
const code = <T>(r: Result<T>) => (r.ok ? null : r.error.code);

function draft(): Standard {
  const detection = value(detect(src('palmetto'), [src('gulfstream'), src('summit')]));
  return {
    id: 's1',
    status: 'draft',
    createdAt: '2026-12-10T14:00:00.000Z',
    files: ['palmetto', 'gulfstream', 'summit'].map((k) => ({
      fileId: k,
      fileName: SAMPLE_NAMES[k as 'palmetto'],
    })),
    baselineFileId: 'palmetto',
    detection,
    decisions: [],
    approval: null,
  };
}
const at = new Date('2026-12-10T14:05:00Z');

function decided(): Standard {
  let s = draft();
  s = value(classifyTerm(s, 'retainage_percentage', 'sensitive', 'retainage_percentage'));
  s = value(setStandardValue(s, 'retainage_percentage', '10'));
  s = value(classifyTerm(s, 'selling_company_notice_recipient', 'blank', 'selling_company_notice_recipient'));
  return value(approveClearMatches(s));
}

describe('classify and approve the standard (AC-M1, AC-M2)', () => {
  it('approves with every blank tied to a catalog field and retainage as a sensitive term with the value Renee set', () => {
    const s = value(approveStandard(decided(), { wordingConfirmed: true, at }));
    expect(s.status).toBe('approved');
    const blanks = s.decisions.filter((d) => d.classification !== 'fixed');
    expect(blanks.every((d) => d.field)).toBe(true);
    expect(blanks).toHaveLength(19);
    expect(s.decisions.find((d) => d.termId === 'retainage_percentage')).toEqual({
      termId: 'retainage_percentage',
      classification: 'sensitive',
      field: 'retainage_percentage',
      standardValue: '10',
    });
  });

  it('records who, when, the baseline and its fingerprint, the comparison files, the statement and the limits (BR-23)', () => {
    const s = value(approveStandard(decided(), { wordingConfirmed: true, at }));
    expect(s.approval).toEqual({
      approvedBy: 'Demonstration user (no login)',
      approvedAt: '2026-12-10T14:05:00.000Z',
      wordingStatement: WORDING_STATEMENT,
      baselineFileName: SAMPLE_NAMES.palmetto,
      baselineFingerprint: 'palmetto',
      comparisonFiles: [SAMPLE_NAMES.gulfstream, SAMPLE_NAMES.summit],
      limits: s.detection.limits,
      signatureDatesLeftEmpty: true,
    });
  });

  it('refuses approval before the wording statement is confirmed (BR-22)', () => {
    expect(code(approveStandard(decided(), { wordingConfirmed: false, at }))).toBe(
      'standards.wording_not_confirmed',
    );
  });

  it('refuses approval while a differing term is unclassified (BR-13)', () => {
    let s = draft();
    s = value(
      classifyTerm(s, 'selling_company_notice_recipient', 'blank', 'selling_company_notice_recipient'),
    );
    const r = approveStandard(s, { wordingConfirmed: true, at });
    expect(code(r)).toBe('standards.unclassified_terms');
  });

  it('approves clear matches together only after every decision card is resolved (BR-17)', () => {
    expect(code(approveClearMatches(draft()))).toBe('standards.decisions_open');
  });

  it('never presets the standard value, and requires one for a sensitive term (BR-14)', () => {
    let s = draft();
    s = value(classifyTerm(s, 'retainage_percentage', 'sensitive', 'retainage_percentage'));
    expect(s.decisions.find((d) => d.termId === 'retainage_percentage')!.standardValue).toBeNull();
    s = value(
      classifyTerm(s, 'selling_company_notice_recipient', 'blank', 'selling_company_notice_recipient'),
    );
    s = value(approveClearMatches(s));
    expect(code(approveStandard(s, { wordingConfirmed: true, at }))).toBe('standards.standard_value_missing');
    expect(code(setStandardValue(s, 'retainage_percentage', '0'))).toBe('standards.invalid_standard_value');
    expect(code(setStandardValue(s, 'retainage_percentage', '7.5'))).toBe('standards.invalid_standard_value');
  });

  it('lets Renee remap or turn a blank into fixed wording, never invent a field (BR-17)', () => {
    let s = draft();
    s = value(classifyTerm(s, 'project_owner_name', 'fixed', null));
    expect(s.decisions.find((d) => d.termId === 'project_owner_name')).toMatchObject({
      classification: 'fixed',
      field: null,
    });
    expect(code(classifyTerm(s, 'project_name', 'blank', 'my_custom_field'))).toBe('standards.unknown_field');
    expect(code(classifyTerm(s, 'project_name', 'sensitive', 'project_name'))).toBe(
      'standards.sensitive_not_available',
    );
    expect(code(classifyTerm(s, 'signature_date', 'blank', 'effective_date'))).toBe(
      'standards.term_not_classifiable',
    );
  });

  it('an approved standard is immutable (BR-24a)', () => {
    const s = value(approveStandard(decided(), { wordingConfirmed: true, at }));
    expect(code(approveStandard(s, { wordingConfirmed: true, at }))).toBe('standards.already_approved');
    expect(code(classifyTerm(s, 'project_name', 'fixed', null))).toBe('standards.already_approved');
    expect(code(setStandardValue(s, 'retainage_percentage', '5'))).toBe('standards.already_approved');
  });
});
