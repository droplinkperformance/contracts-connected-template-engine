import { createHash } from 'node:crypto';
import { fieldByCode, type FieldType, type Standard } from '../../standards/index.ts';
import type { Contract } from './contract.ts';

/** Fields computed from another entry (BR-20); never typed. */
export const COMPUTED_FIELDS = new Set(['scope_amount_in_words']);
export const NOTICE_RECIPIENT = 'selling_company_notice_recipient';
export const SIGNER = 'selling_company_default_signer_name';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function parseIsoDate(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return { y, m, d };
}

/** "2026-07-13" -> "July 13, 2026". */
export function longDate(value: string): string {
  const p = parseIsoDate(value);
  if (!p) throw new RangeError('longDate expects a valid ISO date');
  return `${MONTHS[p.m - 1]} ${p.d}, ${p.y}`;
}

/** "$638,000" or "638000.00" -> "638000.00"; null when not a plain positive-looking amount. */
export function normaliseAmount(value: string): string | null {
  const plain = value.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(plain)) return null;
  const [whole = '0', cents = ''] = plain.split('.');
  return `${Number(whole)}.${cents.padEnd(2, '0')}`;
}

export const isWholePercent = (value: string): boolean =>
  /^\d{1,3}$/.test(value.trim()) && +value >= 1 && +value <= 100;

export const fieldType = (field: string): FieldType => fieldByCode(field)?.type ?? 'text';

/** Fields of the standard that receive a value on a contract (BR-26, BR-33). */
export function blankFields(standard: Standard): string[] {
  return standard.decisions
    .filter((d) => d.classification !== 'fixed' && d.field)
    .map((d) => d.field!)
    .filter((f, i, all) => all.indexOf(f) === i);
}

export const sensitiveDecisions = (standard: Standard) =>
  standard.decisions.filter((d) => d.classification === 'sensitive');

/** The value as it will be used: "same as the signer" resolves to the signer; sensitive terms come from confirmations. */
export function effectiveValue(contract: Contract, field: string): string {
  const sensitive = contract.sensitive[field];
  if (sensitive) return sensitive.value;
  const v = contract.values[field];
  if (!v) return '';
  if (v.origin === 'same_as_signer') return contract.values[SIGNER]?.value ?? '';
  return v.value;
}

export function relatedHash(contract: Contract, fields: readonly string[]): string {
  return createHash('sha256')
    .update(JSON.stringify(fields.map((f) => [f, effectiveValue(contract, f)])))
    .digest('hex');
}
