import { describe, expect, it } from 'vitest';
import {
  acknowledgeWarning,
  confirmSensitiveTerm,
  createContract,
  proposalsFor,
  setValues,
  type Contract,
  type ValueEntry,
} from '../../src/contracts/domain/contract.ts';
import { CHECK_ORDER, runValueChecks } from '../../src/contracts/domain/checks.ts';
import type { Standard } from '../../src/standards/index.ts';
import { approvedStandard, BAYSIDE, errorCode, unwrap } from '../support/standards.ts';

const at = new Date('2026-12-10T14:10:00Z');
const palmetto = 'subcontract-palmetto-drywall.docx';

function baysideEntries(): ValueEntry[] {
  return [
    ...Object.entries(BAYSIDE.typed).map(([field, value]) => ({ field, value, origin: 'typed' as const })),
    ...Object.entries(BAYSIDE.reused).map(([field, value]) => ({
      field,
      value,
      origin: 'reused_from_file' as const,
      sourceFile: palmetto,
    })),
    { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' as const },
  ];
}

function bayside(std: Standard, opts: { retainage?: string | null } = {}): Contract {
  let c = unwrap(createContract(std, 'c1', at));
  c = unwrap(setValues(c, std, baysideEntries(), at));
  const r = opts.retainage === undefined ? BAYSIDE.retainage : opts.retainage;
  if (r !== null) c = unwrap(confirmSensitiveTerm(c, std, 'retainage_percentage', r, at));
  return c;
}
const ids = (std: Standard, c: Contract) =>
  runValueChecks(std, c).map((f) => `${f.severity}:${f.check}:${f.field ?? ''}`);

describe('contract values (BR-26 to BR-33, BR-51)', () => {
  const std = approvedStandard();

  it('is created only from an approved standard and records which one (BR-24a, BR-26)', () => {
    const c = unwrap(createContract(std, 'c1', at));
    expect(c).toMatchObject({
      state: 'draft',
      standardId: std.id,
      standardFingerprint: std.approval!.baselineFingerprint,
    });
    expect(errorCode(createContract({ ...std, status: 'draft' }, 'c2', at))).toBe(
      'contracts.standard_not_approved',
    );
  });

  it('accepts only blanks of the standard; computed and sensitive values have their own path (BR-16, BR-20, BR-32)', () => {
    const c = unwrap(createContract(std, 'c1', at));
    expect(
      errorCode(setValues(c, std, [{ field: 'selling_company_tin', value: 'x', origin: 'typed' }], at)),
    ).toBe('contracts.field_not_in_standard');
    expect(
      errorCode(setValues(c, std, [{ field: 'scope_amount_in_words', value: 'x', origin: 'typed' }], at)),
    ).toBe('contracts.computed_field');
    expect(
      errorCode(setValues(c, std, [{ field: 'retainage_percentage', value: '5', origin: 'typed' }], at)),
    ).toBe('contracts.sensitive_needs_confirmation');
  });

  it('proposes the project details from the file with the same project, naming it (BR-28)', () => {
    let c = unwrap(createContract(std, 'c1', at));
    c = unwrap(
      setValues(
        c,
        std,
        [{ field: 'project_name', value: 'lakewood elementary school addition', origin: 'typed' }],
        at,
      ),
    );
    expect(proposalsFor(std, c)).toEqual([
      { field: 'project_number', value: 'NB-2026-047', sourceFile: palmetto },
      {
        field: 'project_location_address',
        value: '8800 Lakewood Ranch Road, Sarasota, FL 34240',
        sourceFile: palmetto,
      },
      { field: 'project_owner_name', value: 'Coastal County School Board', sourceFile: palmetto },
    ]);
    expect(
      errorCode(
        setValues(
          c,
          std,
          [
            {
              field: 'project_number',
              value: 'NB-2026-999',
              origin: 'reused_from_file',
              sourceFile: palmetto,
            },
          ],
          at,
        ),
      ),
    ).toBe('contracts.reuse_mismatch');
  });

  it('records "notices go to the signer" only as an explicit choice (BR-51)', () => {
    const c = bayside(std);
    expect(c.values.selling_company_notice_recipient).toEqual({
      value: '',
      origin: 'same_as_signer',
      sourceFile: null,
    });
  });
});

describe('value checks (ADR 0004; AC-M7, AC-M8)', () => {
  const std = approvedStandard();

  it('the Bayside deal raises only the retainage deviation warning', () => {
    expect(ids(std, bayside(std))).toEqual(['warning:sensitive_deviation:retainage_percentage']);
  });

  it('a value with a character a Word file cannot hold is a Must fix (regression: review 2026-12-10)', () => {
    for (const bad of ['Concrete\u000Bfoundations', 'Concrete\u0001', 'Concrete\uFFFE', 'Concrete\uD800']) {
      const c = unwrap(
        setValues(bayside(std), std, [{ field: 'scope_description', value: bad, origin: 'typed' }], at),
      );
      expect(ids(std, c)).toContain('error:invalid_value:scope_description');
    }
    const fine = unwrap(
      setValues(
        bayside(std),
        std,
        [{ field: 'scope_description', value: 'Café & Söhne\t– 5 m²', origin: 'typed' }],
        at,
      ),
    );
    expect(ids(std, fine)).toEqual(['warning:sensitive_deviation:retainage_percentage']);
  });

  it('runs the checks in a fixed order', () => {
    expect(CHECK_ORDER).toEqual([
      'required_blank_empty',
      'sensitive_unconfirmed',
      'invalid_value',
      'number_from_uploaded_file',
      'sensitive_deviation',
      'effective_after_start',
    ]);
    let c = bayside(std, { retainage: null });
    c = unwrap(setValues(c, std, [{ field: 'scope_name', value: '', origin: 'typed' }], at));
    c = unwrap(setValues(c, std, [{ field: 'effective_date', value: '2026-08-01', origin: 'typed' }], at));
    expect(ids(std, c)).toEqual([
      'error:required_blank_empty:scope_name',
      'error:sensitive_unconfirmed:retainage_percentage',
      'warning:effective_after_start:effective_date',
    ]);
  });

  it.each([
    ['project_estimated_end_date', '2026-07-01', 'invalid_value'],
    ['scope_amount', '0', 'invalid_value'],
    ['scope_amount', 'abc', 'invalid_value'],
    ['effective_date', '2026-02-30', 'invalid_value'],
    ['scope_description', 'Line one\nLine two', 'invalid_value'],
    ['scope_contract_number', 'NB-2026-047-SC-005', 'number_from_uploaded_file'],
    ['scope_contract_number', 'nb-2026-031-sc-022', 'number_from_uploaded_file'],
  ])('%s = %j is a Must fix (%s)', (field, value, check) => {
    const c = unwrap(setValues(bayside(std), std, [{ field, value, origin: 'typed' }], at));
    const found = runValueChecks(std, c).filter((f) => f.severity === 'error');
    expect(found.map((f) => [f.check, f.field])).toContainEqual([
      check,
      field === 'project_estimated_end_date' ? field : field,
    ]);
  });

  it('a notice recipient neither typed nor "same as signer" is empty', () => {
    const c = unwrap(
      setValues(
        bayside(std),
        std,
        [{ field: 'selling_company_notice_recipient', value: '', origin: 'typed' }],
        at,
      ),
    );
    expect(ids(std, c)).toContain('error:required_blank_empty:selling_company_notice_recipient');
  });

  it('an acknowledgement holds for the current values and is voided when retainage changes (BR-39, AC-M8)', () => {
    let c = bayside(std);
    const warning = runValueChecks(std, c).find((f) => f.severity === 'warning')!;
    expect(warning.acknowledged).toBe(false);
    c = unwrap(acknowledgeWarning(c, std, warning.id, at));
    expect(runValueChecks(std, c).find((f) => f.id === warning.id)!.acknowledged).toBe(true);

    c = unwrap(confirmSensitiveTerm(c, std, 'retainage_percentage', '6', at));
    expect(runValueChecks(std, c).find((f) => f.id === warning.id)!.acknowledged).toBe(false);
    c = unwrap(confirmSensitiveTerm(c, std, 'retainage_percentage', '5', at));
    expect(runValueChecks(std, c).find((f) => f.id === warning.id)!.acknowledged).toBe(false);
    expect(c.acknowledgements).toEqual([]);
  });

  it('a Must fix cannot be acknowledged (BR-35)', () => {
    const c = bayside(std, { retainage: null });
    const error = runValueChecks(std, c).find((f) => f.severity === 'error')!;
    expect(errorCode(acknowledgeWarning(c, std, error.id, at))).toBe('contracts.not_a_warning');
  });
});
