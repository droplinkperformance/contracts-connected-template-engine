import type { Standard } from '../../standards/index.ts';
import { isWritableXmlText } from '../../documents/index.ts';
import type { Contract } from './contract.ts';
import {
  blankFields,
  COMPUTED_FIELDS,
  effectiveValue,
  fieldType,
  normaliseAmount,
  parseIsoDate,
  relatedHash,
  sensitiveDecisions,
} from './values.ts';

export type Severity = 'error' | 'warning' | 'info';

export interface Finding {
  readonly id: string;
  readonly check: string;
  readonly severity: Severity;
  /** The blank to go to (Must fix -> "Go to the blank"). */
  readonly field: string | null;
  readonly relatedFields: readonly string[];
  readonly message: string;
  readonly acknowledged: boolean;
}

type Raw = Omit<Finding, 'id' | 'acknowledged' | 'check'>;

interface CheckContext {
  readonly standard: Standard;
  readonly contract: Contract;
}

interface ValueCheck {
  readonly id: string;
  run(ctx: CheckContext): Raw[];
}

const START = 'project_estimated_start_date';
const END = 'project_estimated_end_date';
const EFFECTIVE = 'effective_date';
const NUMBER = 'scope_contract_number';

/** "Same as the signer" counts as filled only while the signer is filled (BR-51). */
const isEmpty = (c: Contract, field: string) => !effectiveValue(c, field).trim();

const typedFields = (s: Standard) =>
  blankFields(s).filter((f) => !COMPUTED_FIELDS.has(f) && !sensitiveDecisions(s).some((d) => d.field === f));

/** ADR 0004: an ordered list of pure checks. N4 adds entries here; the engine knows no rule. */
const VALUE_CHECKS: readonly ValueCheck[] = [
  {
    id: 'required_blank_empty', // BR-36a, BR-33
    run: ({ standard, contract }) =>
      typedFields(standard)
        .filter((f) => isEmpty(contract, f))
        .map((f) => ({ severity: 'error', field: f, relatedFields: [f], message: 'This blank is empty.' })),
  },
  {
    id: 'sensitive_unconfirmed', // BR-36b, BR-32
    run: ({ standard, contract }) =>
      sensitiveDecisions(standard)
        .filter((d) => !contract.sensitive[d.field!])
        .map((d) => ({
          severity: 'error',
          field: d.field,
          relatedFields: [d.field!],
          message: 'Confirm this term for this contract.',
        })),
  },
  {
    id: 'invalid_value', // BR-36d
    run: ({ standard, contract }) => {
      const out: Raw[] = [];
      for (const f of typedFields(standard)) {
        const v = effectiveValue(contract, f);
        if (!v.trim()) continue;
        const type = fieldType(f);
        if (/[\r\n]/.test(v))
          out.push({
            severity: 'error',
            field: f,
            relatedFields: [f],
            message: 'Use a single paragraph, without line breaks.',
          });
        else if (!isWritableXmlText(v))
          out.push({
            severity: 'error',
            field: f,
            relatedFields: [f],
            message: 'This value has a hidden character that a Word file cannot hold. Type it again.',
          });
        else if (type === 'date' && !parseIsoDate(v))
          out.push({ severity: 'error', field: f, relatedFields: [f], message: 'This is not a valid date.' });
        else if (type === 'currency') {
          const n = normaliseAmount(v);
          if (n === null || Number(n) <= 0)
            out.push({
              severity: 'error',
              field: f,
              relatedFields: [f],
              message: 'Enter an amount above zero.',
            });
        }
      }
      const start = parseIsoDate(effectiveValue(contract, START));
      const end = parseIsoDate(effectiveValue(contract, END));
      if (start && end && effectiveValue(contract, END) < effectiveValue(contract, START)) {
        out.push({
          severity: 'error',
          field: END,
          relatedFields: [START, END],
          message: 'Completion is before the start date.',
        });
      }
      return out;
    },
  },
  {
    id: 'number_from_uploaded_file', // BR-36e
    run: ({ standard, contract }) => {
      const n = effectiveValue(contract, NUMBER).trim().toLowerCase();
      const term = standard.detection.terms.find((t) => t.field === NUMBER);
      const seen = term?.valuesByFile.find((v) => v.value.toLowerCase() === n);
      return n && seen
        ? [
            {
              severity: 'error',
              field: NUMBER,
              relatedFields: [NUMBER],
              message: `This number is already used in ${seen.fileName}.`,
            },
          ]
        : [];
    },
  },
  {
    id: 'sensitive_deviation', // BR-37a
    run: ({ standard, contract }) =>
      sensitiveDecisions(standard)
        .filter(
          (d) => contract.sensitive[d.field!] && contract.sensitive[d.field!]!.value !== d.standardValue,
        )
        .map((d) => ({
          severity: 'warning',
          field: d.field,
          relatedFields: [d.field!],
          message: `Differs from your standard value (${d.standardValue}%).`,
        })),
  },
  {
    id: 'effective_after_start', // BR-37b
    run: ({ contract }) => {
      const e = effectiveValue(contract, EFFECTIVE);
      const s = effectiveValue(contract, START);
      return parseIsoDate(e) && parseIsoDate(s) && e > s
        ? [
            {
              severity: 'warning',
              field: EFFECTIVE,
              relatedFields: [EFFECTIVE, START],
              message: 'The Effective Date is after the start date.',
            },
          ]
        : [];
    },
  },
];

export const CHECK_ORDER = VALUE_CHECKS.map((c) => c.id);

export function runValueChecks(standard: Standard, contract: Contract): Finding[] {
  return VALUE_CHECKS.flatMap((check) =>
    check.run({ standard, contract }).map((raw) => {
      const id = `${check.id}:${raw.field ?? ''}`;
      const ack = contract.acknowledgements.find((a) => a.findingId === id);
      const acknowledged =
        raw.severity === 'warning' && !!ack && ack.relatedHash === relatedHash(contract, raw.relatedFields);
      return { id, check: check.id, ...raw, acknowledged };
    }),
  );
}
