import type { TextEdit } from '../../documents/index.ts';
import { amountFigures, amountInWords, percentWording } from '../../shared/domain/words.ts';
import { fieldByCode, type Standard } from '../../standards/index.ts';
import { runValueChecks } from './checks.ts';
import type { Contract } from './contract.ts';
import { effectiveValue, fieldType, longDate, normaliseAmount } from './values.ts';

const PART_LABEL: Record<string, string> = {
  'word/document.xml': 'body',
  'word/header1.xml': 'header',
  'word/footer1.xml': 'footer',
};

export interface Placement {
  readonly field: string;
  readonly label: string;
  readonly value: string;
  readonly places: ReadonlyArray<{
    readonly where: string;
    readonly paragraph: number;
    readonly form: string;
  }>;
  readonly inTitle: boolean;
}

export interface GenerationPlan {
  readonly edits: readonly TextEdit[];
  readonly title: string | null;
  readonly fileName: string;
  readonly oldValues: readonly string[];
  readonly authorisedReuse: readonly string[];
  readonly placements: readonly Placement[];
}

/** The value in the form the document uses for this field (BR-19, BR-20). Assumes the value checks passed. */
export function formatValue(contract: Contract, field: string): string {
  if (field === 'scope_amount_in_words') {
    return amountInWords(normaliseAmount(effectiveValue(contract, 'scope_amount')) ?? '0');
  }
  const value = effectiveValue(contract, field);
  switch (fieldType(field)) {
    case 'date':
      return longDate(value);
    case 'currency':
      return amountFigures(normaliseAmount(value) ?? '0');
    case 'percent':
      return percentWording(Number(value));
    default:
      return value;
  }
}

const safeFileName = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** BR-52: the name comes from this contract's confirmed values, never from the baseline's file name. */
export function contractFileName(contract: Contract): string {
  const number = effectiveValue(contract, 'scope_contract_number');
  const sub = effectiveValue(contract, 'selling_company_name');
  const base = safeFileName(['Subcontract', number, sub ? `- ${sub}` : ''].filter(Boolean).join(' ')).replace(
    /[.\s]+$/,
    '',
  );
  return `${base}.docx`;
}

/** Edits for every place of every blank, the document title (BR-53), and what the leftover check must look for (BR-36f). */
export function planGeneration(
  standard: Standard,
  contract: Contract,
  valueOf: (field: string) => string = (field) => formatValue(contract, field),
): GenerationPlan {
  const edits: TextEdit[] = [];
  const oldValues: string[] = [];
  const authorisedReuse: string[] = [];
  const placements: Placement[] = [];
  const template = standard.detection.titleTemplate;

  for (const term of standard.detection.terms) {
    const decision = standard.decisions.find((d) => d.termId === term.id);
    const isSignatureDate = term.kind === 'signature_date';
    if (!isSignatureDate && (!decision || decision.classification === 'fixed' || !decision.field)) continue;

    const field = isSignatureDate ? null : decision!.field!;
    const value = field ? valueOf(field) : ''; // BR-21: signature dates are left empty
    for (const o of term.occurrences) {
      const placed = o.form === 'capitals' ? value.toUpperCase() : value;
      edits.push({ part: o.part, node: o.node, start: o.start, end: o.end, value: placed });
      const old = o.form === 'capitals' ? term.baselineValue.toUpperCase() : term.baselineValue;
      oldValues.push(old);
      if (placed === old) authorisedReuse.push(old);
    }
    if (field) {
      placements.push({
        field,
        label: fieldByCode(field)?.label ?? field,
        value,
        places: term.occurrences.map((o) => ({
          where: PART_LABEL[o.part] ?? o.part,
          paragraph: o.paragraph,
          form: o.form,
        })),
        inTitle: template?.field === field,
      });
    }
  }

  const titleDecided =
    template && standard.decisions.some((d) => d.field === template.field && d.classification !== 'fixed');
  const title = titleDecided ? `${template.before}${valueOf(template.field)}${template.after}` : null;
  return {
    edits,
    title,
    fileName: contractFileName(contract),
    oldValues: [...new Set(oldValues)],
    authorisedReuse: [...new Set(authorisedReuse)],
    placements,
  };
}

/** How an empty or not yet valid blank reads in the draft preview: its label, never a value from another file. */
export const blankLabel = (field: string): string => `[${fieldByCode(field)?.label ?? field}]`;

/**
 * The Deal step's preview of this contract: each blank shows this contract's value once it is valid, otherwise
 * its label. The baseline's own values are never shown: they belong to another company's contract.
 */
export function planDraftPreview(standard: Standard, contract: Contract): GenerationPlan {
  const notReady = new Set(
    runValueChecks(standard, contract)
      .filter((f) => f.severity === 'error' && f.relatedFields.length === 1)
      .flatMap((f) => f.relatedFields),
  );
  const source = (field: string) => (field === 'scope_amount_in_words' ? 'scope_amount' : field);
  return planGeneration(standard, contract, (field) =>
    notReady.has(source(field)) || !effectiveValue(contract, source(field))
      ? blankLabel(field)
      : formatValue(contract, field),
  );
}
