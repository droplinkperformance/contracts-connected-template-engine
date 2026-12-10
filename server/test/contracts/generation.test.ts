import { describe, expect, it } from 'vitest';
import {
  readPackage,
  readPartText,
  partText,
  verifyGenerated,
  writeDocument,
} from '../../src/documents/index.ts';
import {
  confirmSensitiveTerm,
  createContract,
  setValues,
  type ValueEntry,
} from '../../src/contracts/domain/contract.ts';
import { planGeneration } from '../../src/contracts/domain/generation.ts';
import { runValueChecks } from '../../src/contracts/domain/checks.ts';
import type { Standard } from '../../src/standards/index.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';
import { approvedStandard, BAYSIDE, SECOND_DEAL, unwrap, type Key } from '../support/standards.ts';

const at = new Date('2026-12-10T14:10:00Z');
type Deal = typeof BAYSIDE | typeof SECOND_DEAL;

function entries(deal: Deal): ValueEntry[] {
  return [
    ...Object.entries(deal.typed).map(([field, value]) => ({ field, value, origin: 'typed' as const })),
    ...Object.entries(deal.reused).map(([field, value]) => ({
      field,
      value: value as string,
      origin: 'reused_from_file' as const,
      sourceFile: SAMPLE_NAMES.palmetto,
    })),
    { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' as const },
  ];
}

function generate(baseline: Key, deal: Deal) {
  const std: Standard = approvedStandard(baseline);
  let c = unwrap(createContract(std, 'c1', at));
  c = unwrap(setValues(c, std, entries(deal), at));
  c = unwrap(confirmSensitiveTerm(c, std, 'retainage_percentage', deal.retainage, at));
  expect(runValueChecks(std, c).filter((f) => f.severity === 'error')).toEqual([]);
  const pkg = unwrap(readPackage(readSample(baseline)));
  const plan = planGeneration(std, c);
  const bytes = unwrap(writeDocument(pkg, plan.edits, plan.title));
  const report = verifyGenerated({
    baseline: pkg,
    edits: plan.edits,
    expectedTitle: plan.title,
    bytes,
    oldValues: plan.oldValues,
    authorisedReuse: plan.authorisedReuse,
    fileName: plan.fileName,
  });
  const out = unwrap(readPackage(bytes));
  const text = out.textParts.map((p) => readPartText(partText(out, p)).paragraphs.join('\n')).join('\n');
  return { plan, report, text, out };
}

const count = (hay: string, needle: string) => hay.split(needle).length - 1;

describe('generated Word file (AC-M4, AC-M5, AC-M6)', () => {
  it('SC2: every place of every blank shows the Bayside value in the right form; signature dates are empty', () => {
    const { plan, report, text, out } = generate('palmetto', BAYSIDE);
    expect(report.problems).toEqual([]);
    const expected: Array<[string, number]> = [
      ['Bayside Concrete Co.', 3],
      ['BAYSIDE CONCRETE CO.', 1],
      ['Subcontract No. NB-2026-047-SC-006', 1],
      ['NB-2026-047-SC-006', 2],
      ['entered into as of June 22, 2026 (the “Effective Date”)', 1],
      ['5100 Gandy Blvd, Tampa, FL 33611', 2],
      ['CGC1533310', 1],
      ['Concrete Work', 1],
      ['Concrete foundations and slab on grade.', 1],
      ['the sum of Six Hundred Thirty-Eight Thousand and 00/100 Dollars ($638,000.00)', 1],
      ['commence the Work on July 13, 2026', 1],
      ['no later than November 20, 2026', 1],
      ['retainage of five percent (5%)', 1],
      [
        'Notices to Subcontractor shall be sent to Luis Ferreira, Bayside Concrete Co., 5100 Gandy Blvd, Tampa, FL 33611',
        1,
      ],
      ['Name: Luis Ferreira', 1],
      ['Title: Owner', 1],
      ['Project: Lakewood Elementary School Addition', 1],
      ['Lakewood Elementary School Addition', 3],
      ['8800 Lakewood Ranch Road, Sarasota, FL 34240', 2],
      ['Coastal County School Board', 2],
    ];
    for (const [value, n] of expected) expect([value, count(text, value)]).toEqual([value, n]);
    expect(text.split('\n').filter((p) => p.startsWith('Date:'))).toEqual(['Date: ', 'Date: ']);
    expect(plan.title).toBe('Subcontract NB-2026-047-SC-006');
    expect(plan.fileName).toBe('Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx');
    const core = partText(out, 'docProps/core.xml');
    expect(core).toContain('<dc:title>Subcontract NB-2026-047-SC-006</dc:title>');
  });

  it.each([
    ['palmetto', 'Bayside'],
    ['gulfstream', 'Bayside'],
    ['summit', 'Bayside'],
    ['palmetto', 'second deal'],
    ['gulfstream', 'second deal'],
    ['summit', 'second deal'],
  ] as const)(
    'SC3, SC4, AC-M10: %s baseline with the %s deal passes every level with no old value',
    (baseline, dealName) => {
      const { report, plan } = generate(baseline, dealName === 'Bayside' ? BAYSIDE : SECOND_DEAL);
      expect(report.problems).toEqual([]);
      expect(report.levels).toEqual({
        textual: true,
        structural: true,
        formatting: true,
        properties: true,
        leftovers: true,
      });
      expect(plan.fileName).not.toMatch(/palmetto|gulfstream|summit/i);
    },
  );

  it('the old project number may be reused whole; the old subcontract number may not appear (BR-36f)', () => {
    const { plan } = generate('palmetto', BAYSIDE);
    expect(plan.authorisedReuse).toContain('NB-2026-047');
    expect(plan.oldValues).toContain('NB-2026-047-SC-005');
    expect(plan.authorisedReuse).not.toContain('NB-2026-047-SC-005');
  });
});
