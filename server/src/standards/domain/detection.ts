import { partText, readPartText, type DocxPackage } from '../../documents/index.ts';
import { appError, err, ok, type Result } from '../../shared/result.ts';
import { fieldByCode } from './catalog.ts';

export interface SourceFile {
  readonly fileId: string;
  readonly fileName: string;
  readonly pkg: DocxPackage;
}

export type OccurrenceForm = 'as_is' | 'capitals';
export interface DetectedOccurrence {
  readonly part: string;
  readonly node: number;
  readonly paragraph: number;
  readonly start: number;
  readonly end: number;
  readonly form: OccurrenceForm;
}

export type TermKind = 'clear' | 'sensitive_candidate' | 'uncertain' | 'unmatched' | 'signature_date';

export interface DetectedTerm {
  readonly id: string;
  readonly kind: TermKind;
  readonly field: string | null;
  readonly label: string;
  readonly baselineValue: string;
  readonly valuesByFile: ReadonlyArray<{ readonly fileName: string; readonly value: string }>;
  readonly suggestion: { readonly value: string; readonly count: number; readonly of: number } | null;
  readonly occurrences: readonly DetectedOccurrence[];
  readonly reason: string | null;
}

export interface Detection {
  readonly baselineFileId: string;
  readonly comparedFileIds: readonly string[];
  readonly terms: readonly DetectedTerm[];
  /** How the document title holds a blank (BR-53), e.g. "Subcontract " + number. */
  readonly titleTemplate: { readonly field: string; readonly before: string; readonly after: string } | null;
  readonly unsupported: readonly string[];
  readonly limits: readonly string[];
}

/**
 * Cues: the text right before a value (same paragraph, or the previous paragraph for a table cell) that
 * names its catalog field. Product-owned and written for this family of subcontracts (plan 0004, (b)):
 * another family gets more unmatched differences, which Renee then maps or keeps as fixed wording (BR-10).
 */
const CUES: ReadonlyArray<readonly [RegExp, string]> = [
  [/Date:\s*$/, 'signature_date'],
  [/entered into as of\s*$/, 'effective_date'],
  [/Subcontract No\.\s*$|^Subcontract Number$/, 'scope_contract_number'],
  [/^Project Number$/, 'project_number'],
  [/Project:\s*$|^Project$|project known as\s*$/, 'project_name'],
  [/^Project Location$|located at\s*$/, 'project_location_address'],
  [/^Owner$|owned by\s*$/, 'project_owner_name'],
  [/^Subcontractor License No\.$/, 'selling_company_license_number'],
  [/\(“Contractor”\), and\s*$/, 'selling_company_name'],
  [/with offices at\s*$/, 'selling_company_issuing_office_address'],
  [/\(“Owner”\):\s*$/, 'scope_description'],
  [/the sum of\s*$/, 'scope_amount_in_words'],
  [/commence the Work on\s*$/, 'project_estimated_start_date'],
  [/no later than\s*$/, 'project_estimated_end_date'],
  [/retainage of\s*$/, 'retainage_percentage'],
  [/Notices to Subcontractor shall be sent to\s*$/, 'selling_company_notice_recipient'],
  [/^SUBCONTRACT AGREEMENT$/, 'scope_name'],
  [/^Name:\s*$/, 'selling_company_default_signer_name'],
  [/^Title:\s*$/, 'selling_company_default_signer_title'],
];
const RECOGNISERS: ReadonlyArray<readonly [RegExp, string]> = [[/^\$[\d,]+\.\d{2}$/, 'scope_amount']];
const SENSITIVE_FIELDS = new Set(['retainage_percentage']);
const SIGNATURE = 'signature_date';

export const DETECTION_LIMITS = [
  'Values identical in every file are treated as fixed wording: comparison cannot see them.',
  'Signature dates are always left empty for signing, even where your files filled them in.',
  'Blanks are found in this family of subcontracts; a different layout gives more differences to decide yourself.',
];

interface RawDiff {
  readonly part: string;
  readonly node: number;
  readonly paragraph: number;
  readonly start: number;
  readonly end: number;
  readonly values: readonly string[];
  readonly field: string | null;
}

const commonPrefix = (xs: readonly string[]): string => {
  let i = 0;
  while (xs.every((x) => i < x.length && x[i] === xs[0]![i])) i += 1;
  return xs[0]!.slice(0, i);
};
const commonSuffix = (xs: readonly string[]): string => {
  let i = 0;
  while (xs.every((x) => i < x.length && x[x.length - 1 - i] === xs[0]![xs[0]!.length - 1 - i])) i += 1;
  return xs[0]!.slice(xs[0]!.length - i);
};
/** Keep a common prefix only up to a label ("No. ", "Project: "); a suffix only if it is capitalised words ("Work"). */
function trimBounds(texts: readonly string[]): readonly [number, number] {
  const prefix = commonPrefix(texts);
  const cut = Math.max(prefix.lastIndexOf(': '), prefix.lastIndexOf('. '));
  const start = cut >= 0 ? cut + 2 : 0;
  const suffix = commonSuffix(texts.map((t) => t.slice(start)));
  const keepSuffix = /^( [A-Z][A-Za-z]*)+$/.test(suffix) ? suffix.length : 0;
  return [start, keepSuffix];
}

function cueFor(context: string, value: string): string | null {
  const c = context.trim() === '' ? '' : context;
  for (const [re, field] of CUES) if (re.test(c) || re.test(c.trim())) return field;
  for (const [re, field] of RECOGNISERS) if (re.test(value)) return field;
  return null;
}

export function detect(baseline: SourceFile, others: readonly SourceFile[]): Result<Detection> {
  if (others.length < 1) {
    return err(appError('standards.needs_two_files', 'Add at least one more contract to compare.'));
  }
  const files = [baseline, ...others];
  const diffs: RawDiff[] = [];

  for (const part of baseline.pkg.textParts) {
    const texts = files.map((f) => readPartText(partText(f.pkg, part)));
    const base = texts[0]!;
    if (
      texts.some(
        (t) => t.nodes.length !== base.nodes.length || t.paragraphs.length !== base.paragraphs.length,
      )
    ) {
      return err(
        appError(
          'standards.unsupported_structure',
          'Your files do not line up: a value may be stored in pieces that cannot be replaced safely. Fix it in Word or choose another baseline.',
          { part },
        ),
      );
    }
    for (const node of base.nodes) {
      const values = texts.map((t) => t.nodes[node.index]!.text);
      if (new Set(values).size === 1) continue;
      const [start, suffixLen] = trimBounds(values);
      const sliced = values.map((v) => v.slice(start, v.length - suffixLen));
      const before =
        base.nodes
          .filter((n) => n.paragraph === node.paragraph && n.index < node.index)
          .map((n) => n.text)
          .join('') + node.text.slice(0, start);
      const context = before.trim() === '' ? (base.paragraphs[node.paragraph - 1] ?? '') : before;
      diffs.push({
        part,
        node: node.index,
        paragraph: node.paragraph,
        start,
        end: node.text.length - suffixLen,
        values: sliced,
        field: cueFor(context, sliced[0]!),
      });
    }
  }

  // BR-19: one value in several places and forms is one blank; a different cue in the group is a different role.
  const groups = new Map<string, RawDiff[]>();
  for (const d of diffs) {
    const key = d.values.map((v) => v.toLowerCase()).join('\u0001');
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const termDiffs: Array<{ field: string | null; diffs: RawDiff[] }> = [];
  for (const group of groups.values()) {
    const cued = [...new Set(group.map((d) => d.field).filter((f): f is string => f !== null))];
    if (cued.length === 0) {
      termDiffs.push({ field: null, diffs: group });
      continue;
    }
    for (const field of cued) {
      const own = group.filter((d) => d.field === field || (d.field === null && field === cued[0]));
      termDiffs.push({ field, diffs: own });
    }
  }

  const partOrder = (p: string) => baseline.pkg.textParts.indexOf(p);
  const position = (d: RawDiff) => partOrder(d.part) * 1e6 + d.node;
  termDiffs.forEach((t) => t.diffs.sort((a, b) => position(a) - position(b)));
  termDiffs.sort((a, b) => position(a.diffs[0]!) - position(b.diffs[0]!));

  const signerTuples = new Set(
    termDiffs
      .filter((t) => t.field === 'selling_company_default_signer_name')
      .map((t) => t.diffs[0]!.values.join('\u0001')),
  );
  const usedIds = new Set<string>();
  let unmatched = 0;
  const terms: DetectedTerm[] = termDiffs.map(({ field, diffs: ds }) => {
    const canonical = ds.find((d) => d.values[0] !== d.values[0]!.toUpperCase()) ?? ds[0]!;
    const occurrences = ds.map((d) => ({
      part: d.part,
      node: d.node,
      paragraph: d.paragraph,
      start: d.start,
      end: d.end,
      form: (d.values[0] !== canonical.values[0] ? 'capitals' : 'as_is') as OccurrenceForm,
    }));
    const valuesByFile = files.map((f, i) => ({ fileName: f.fileName, value: canonical.values[i]! }));
    const counts = new Map<string, number>();
    for (const v of valuesByFile) counts.set(v.value, (counts.get(v.value) ?? 0) + 1);
    const [topValue, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]!;
    const suggestion = { value: topValue, count: topCount, of: files.length };

    let kind: TermKind;
    let reason: string | null = null;
    if (field === SIGNATURE) kind = 'signature_date';
    else if (field === null) {
      kind = 'unmatched';
      reason =
        'This differs between your files but matches no known blank. It stays fixed wording unless you map it.';
    } else if (SENSITIVE_FIELDS.has(field)) kind = 'sensitive_candidate';
    else if (
      field === 'selling_company_notice_recipient' &&
      signerTuples.has(canonical.values.join('\u0001'))
    ) {
      kind = 'uncertain';
      reason =
        'In every file this is the same person as the signer. The notice recipient is a separate role.';
    } else kind = 'clear';

    const realField = field === SIGNATURE ? null : field;
    let id = realField ?? (kind === 'signature_date' ? 'signature_date' : `unmatched_${++unmatched}`);
    while (usedIds.has(id)) id += '_2';
    usedIds.add(id);
    const label =
      kind === 'signature_date'
        ? 'Signature date'
        : realField
          ? (fieldByCode(realField)?.label ?? realField)
          : 'Unmatched difference';
    return {
      id,
      kind,
      field: realField,
      label,
      baselineValue: canonical.values[0]!,
      valuesByFile,
      suggestion,
      occurrences,
      reason,
    };
  });

  const title =
    /<dc:title>([\s\S]*?)<\/dc:title>/.exec(partText(baseline.pkg, 'docProps/core.xml'))?.[1] ?? '';
  const titleTerm = terms
    .filter((t) => t.field && t.baselineValue && title.includes(t.baselineValue))
    .sort((a, b) => b.baselineValue.length - a.baselineValue.length)[0];
  const titleTemplate = titleTerm
    ? {
        field: titleTerm.field!,
        before: title.slice(0, title.indexOf(titleTerm.baselineValue)),
        after: title.slice(title.indexOf(titleTerm.baselineValue) + titleTerm.baselineValue.length),
      }
    : null;

  return ok({
    baselineFileId: baseline.fileId,
    comparedFileIds: others.map((o) => o.fileId),
    terms,
    titleTemplate,
    unsupported: [],
    limits: DETECTION_LIMITS,
  });
}
