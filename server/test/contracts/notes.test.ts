import { describe, expect, it } from 'vitest';
import { parseAmount, parseDate, proposeFromNotes } from '../../src/contracts/domain/notes.ts';

// The deal paragraph of challenge/BRIEF.md, as Renee would paste it.
const BRIEF =
  '**Bayside Concrete Co.** for the **Lakewood Elementary School Addition** project. Scope: concrete foundations and slab on grade. Contract sum: $638,000. Start: July 13, 2026. Completion: November 20, 2026. Signer: Luis Ferreira, Owner. Address: 5100 Gandy Blvd, Tampa, FL 33611. License: CGC1533310.';

// Another deal, in another order and with other words for the labels.
const REORDERED = `Signed by: Dana Whitlock (President)
Licence #: CGC1599001
Subcontractor: Harbor Glass & Glazing, Inc.
Finish - February 15, 2027
Amount: $245,500.50
Begin: 1 September 2026
Office: 300 Channelside Dr, Tampa, FL 33602
Project: Bayshore Library Renovation
Work: storefront and curtain wall glazing for the reading room`;

const byField = (notes: string) => Object.fromEntries(proposeFromNotes(notes).map((p) => [p.field, p]));

describe('proposeFromNotes (BR-27b, N1)', () => {
  it('should propose the nine listed fields from the brief paragraph', () => {
    const p = byField(BRIEF);
    expect(Object.fromEntries(Object.entries(p).map(([f, x]) => [f, x.value]))).toEqual({
      selling_company_name: 'Bayside Concrete Co.',
      project_name: 'Lakewood Elementary School Addition',
      scope_description: 'Concrete foundations and slab on grade.',
      scope_amount: '638000.00',
      project_estimated_start_date: '2026-07-13',
      project_estimated_end_date: '2026-11-20',
      selling_company_default_signer_name: 'Luis Ferreira',
      selling_company_default_signer_title: 'Owner',
      selling_company_issuing_office_address: '5100 Gandy Blvd, Tampa, FL 33611',
      selling_company_license_number: 'CGC1533310',
    });
  });

  it('should keep with each proposal the exact piece of text it came from', () => {
    const p = byField(BRIEF);
    expect(p.scope_amount!.source).toBe('Contract sum: $638,000.');
    expect(p.selling_company_default_signer_title!.source).toBe('Signer: Luis Ferreira, Owner.');
    expect(p.selling_company_name!.source).toBe(
      'Bayside Concrete Co. for the Lakewood Elementary School Addition project.',
    );
    for (const x of Object.values(p)) expect(BRIEF.replace(/\*\*/g, '')).toContain(x.source);
  });

  it('should also propose values from a differently ordered paragraph for another deal', () => {
    const p = byField(REORDERED);
    expect(Object.fromEntries(Object.entries(p).map(([f, x]) => [f, x.value]))).toEqual({
      selling_company_default_signer_name: 'Dana Whitlock',
      selling_company_default_signer_title: 'President',
      selling_company_license_number: 'CGC1599001',
      selling_company_name: 'Harbor Glass & Glazing, Inc.',
      project_estimated_end_date: '2027-02-15',
      scope_amount: '245500.50',
      project_estimated_start_date: '2026-09-01',
      selling_company_issuing_office_address: '300 Channelside Dr, Tampa, FL 33602',
      project_name: 'Bayshore Library Renovation',
      scope_description: 'Storefront and curtain wall glazing for the reading room.',
    });
  });

  it('should propose nothing for text it cannot read, rather than guess', () => {
    expect(proposeFromNotes('Call Luis tomorrow about the pour schedule.')).toEqual([]);
    expect(byField('Contract sum: about 1.2M. Start: next month.')).toEqual({});
  });

  it('should keep the first value when a label is repeated', () => {
    expect(byField('License: A1. License: B2.').selling_company_license_number!.value).toBe('A1');
  });
});

describe('parseDate and parseAmount', () => {
  it.each([
    ['July 13, 2026', '2026-07-13'],
    ['Jul 13 2026', '2026-07-13'],
    ['13 July 2026', '2026-07-13'],
    ['2026-07-13', '2026-07-13'],
    ['07/13/2026', '2026-07-13'],
    ['February 30, 2026', null],
    ['soon', null],
  ])('should read the date %s as %s', (raw, iso) => {
    expect(parseDate(raw)).toBe(iso);
  });

  it.each([
    ['$638,000', '638000.00'],
    ['245500.5', '245500.50'],
    ['$0', null],
    ['six hundred', null],
    ['$63,80,00', null],
  ])('should read the amount %s as %s', (raw, amount) => {
    expect(parseAmount(raw)).toBe(amount);
  });
});
