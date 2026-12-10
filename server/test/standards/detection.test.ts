import { describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readPackage, type DocxPackage } from '../../src/documents/index.ts';
import { detect, type SourceFile } from '../../src/standards/domain/detection.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';

type Key = keyof typeof SAMPLE_NAMES;
const pkg = (bytes: Uint8Array): DocxPackage => {
  const r = readPackage(bytes);
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
};
const source = (key: Key): SourceFile => ({
  fileId: key,
  fileName: SAMPLE_NAMES[key],
  pkg: pkg(readSample(key)),
});
const run = (baseline: Key, others: Key[]) => {
  const r = detect(source(baseline), others.map(source));
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
};

const CLEAR_FIELDS = [
  'effective_date',
  'project_estimated_end_date',
  'project_estimated_start_date',
  'project_location_address',
  'project_name',
  'project_number',
  'project_owner_name',
  'scope_amount',
  'scope_amount_in_words',
  'scope_contract_number',
  'scope_description',
  'scope_name',
  'selling_company_default_signer_name',
  'selling_company_default_signer_title',
  'selling_company_issuing_office_address',
  'selling_company_license_number',
  'selling_company_name',
];

describe('detection by comparison (BR-11a)', () => {
  it.each([
    ['palmetto', ['gulfstream', 'summit']],
    ['gulfstream', ['palmetto', 'summit']],
    ['summit', ['gulfstream', 'palmetto']],
  ] as const)('with %s as baseline finds the same blanks', (baseline, others) => {
    const d = run(baseline, [...others]);
    const clear = d.terms
      .filter((t) => t.kind === 'clear')
      .map((t) => t.field)
      .sort();
    expect(clear).toEqual(CLEAR_FIELDS);
    const decisions = d.terms.filter((t) => t.kind !== 'clear' && t.kind !== 'signature_date');
    expect(decisions.map((t) => [t.kind, t.field])).toEqual([
      ['sensitive_candidate', 'retainage_percentage'],
      ['uncertain', 'selling_company_notice_recipient'],
    ]);
    expect(d.unsupported).toEqual([]);
  });

  it('groups every place and form of one value into one blank (BR-19)', () => {
    const d = run('palmetto', ['gulfstream', 'summit']);
    const name = d.terms.find((t) => t.field === 'selling_company_name')!;
    expect(name.baselineValue).toBe('Palmetto Drywall & Framing Co.');
    expect(name.occurrences.map((o) => [o.part, o.form])).toEqual([
      ['word/document.xml', 'as_is'],
      ['word/document.xml', 'as_is'],
      ['word/document.xml', 'capitals'],
      ['word/footer1.xml', 'as_is'],
    ]);
    const number = d.terms.find((t) => t.field === 'scope_contract_number')!;
    expect(number.occurrences.map((o) => o.part)).toEqual(['word/document.xml', 'word/header1.xml']);
    expect(d.titleTemplate).toEqual({ field: 'scope_contract_number', before: 'Subcontract ', after: '' });
  });

  it('shows each value with its source file and the most common one as a suggestion (BR-14)', () => {
    const d = run('palmetto', ['gulfstream', 'summit']);
    const retainage = d.terms.find((t) => t.field === 'retainage_percentage')!;
    expect(retainage.valuesByFile).toEqual([
      { fileName: SAMPLE_NAMES.palmetto, value: 'five percent (5%)' },
      { fileName: SAMPLE_NAMES.gulfstream, value: 'ten percent (10%)' },
      { fileName: SAMPLE_NAMES.summit, value: 'ten percent (10%)' },
    ]);
    expect(retainage.suggestion).toEqual({ value: 'ten percent (10%)', count: 2, of: 3 });
  });

  it('trims a label before a value and a word after it', () => {
    const d = run('palmetto', ['gulfstream', 'summit']);
    expect(d.terms.find((t) => t.field === 'scope_name')!.baselineValue).toBe('Metal Framing and Drywall');
    const project = d.terms.find((t) => t.field === 'project_name')!;
    const header = project.occurrences.find((o) => o.part === 'word/header1.xml')!;
    expect([header.start, header.end]).toEqual([
      'Project: '.length,
      'Project: Lakewood Elementary School Addition'.length,
    ]);
  });

  it('marks signature dates as left empty, never as a blank to fill (BR-21)', () => {
    const d = run('palmetto', ['gulfstream', 'summit']);
    const sig = d.terms.filter((t) => t.kind === 'signature_date');
    expect(sig).toHaveLength(1);
    expect(sig[0]!.occurrences).toHaveLength(2);
    expect(sig[0]!.field).toBeNull();
  });

  it('treats values identical in every file as fixed wording and says so (BR-07, F13)', () => {
    const d = run('gulfstream', ['summit']);
    const fields = d.terms.map((t) => t.field);
    expect(fields).not.toContain('project_name');
    expect(fields).not.toContain('project_number');
    expect(fields).not.toContain('retainage_percentage');
    expect(d.limits.join(' ')).toMatch(/identical in every file/);
  });

  it('refuses a single file (BR-05a)', () => {
    const r = detect(source('palmetto'), []);
    expect(r.ok ? null : r.error.code).toBe('standards.needs_two_files');
  });

  it('reports a value stored in pieces as unsupported instead of guessing (ADR 0003)', () => {
    const entries = unzipSync(readSample('palmetto'));
    entries['word/document.xml'] = strToU8(
      strFromU8(entries['word/document.xml']!).replace(
        /<w:r>((?:<w:rPr>(?:(?!<\/w:rPr>).)*<\/w:rPr>)?)<w:t>NB-2026-047-SC-005<\/w:t><\/w:r>/,
        '<w:r>$1<w:t>NB-2026-047-</w:t></w:r><w:r>$1<w:t>SC-005</w:t></w:r>',
      ),
    );
    const split: SourceFile = { fileId: 'split', fileName: 'split.docx', pkg: pkg(zipSync(entries)) };
    const r = detect(split, [source('gulfstream'), source('summit')]);
    expect(r.ok ? null : r.error.code).toBe('standards.unsupported_structure');
  });
});
