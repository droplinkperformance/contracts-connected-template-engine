/**
 * BR-27b (N1): fixed rules that read Renee's pasted deal notes and propose a value per blank, each with the piece
 * of text it came from. Pure and side-effect free: nothing is used until she confirms it (BR-04). No AI.
 */

export interface NoteProposal {
  readonly field: string;
  readonly value: string;
  /** The exact piece of her notes the value was read from. */
  readonly source: string;
}

type Reader = (raw: string) => Array<{ field: string; value: string }>;

const one =
  (field: string, normalise: (v: string) => string | null = (v) => v || null): Reader =>
  (raw) => {
    const value = normalise(raw);
    return value ? [{ field, value }] : [];
  };

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function iso(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

/** "July 13, 2026", "Jul 13 2026", "13 July 2026", "2026-07-13" or "07/13/2026" (US order). */
export function parseDate(raw: string): string | null {
  const s = raw.trim().replace(/\.$/, '');
  const month = (name: string) => MONTHS.findIndex((m) => m.startsWith(name.toLowerCase().slice(0, 3))) + 1;
  let m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s);
  if (m && month(m[1]!)) return iso(Number(m[3]), month(m[1]!), Number(m[2]));
  m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s);
  if (m && month(m[2]!)) return iso(Number(m[3]), month(m[2]!), Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return iso(Number(m[3]), Number(m[1]), Number(m[2]));
  return null;
}

/** "$638,000" or "638000.5" -> "638000.00"; anything else (words, "1.2M") gives no proposal. */
export function parseAmount(raw: string): string | null {
  const m = /^(?:US)?\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?$/.exec(raw.trim().replace(/\.$/, ''));
  if (!m) return null;
  const n = Number(`${m[1]!.replace(/,/g, '')}${m[2] ?? ''}`);
  return n > 0 ? n.toFixed(2) : null;
}

const sentence = (v: string) =>
  v ? `${v[0]!.toUpperCase()}${v.slice(1)}${/[.!?]$/.test(v) ? '' : '.'}` : null;

/** "Luis Ferreira, Owner" or "Dana Whitlock (President)": name and title from one source. */
const signer: Reader = (raw) => {
  const m = /^(.+?)\s*(?:,\s*|\(\s*)([^,()]+?)\)?$/.exec(raw);
  if (!m) return raw ? [{ field: 'selling_company_default_signer_name', value: raw }] : [];
  return [
    { field: 'selling_company_default_signer_name', value: m[1]!.trim() },
    { field: 'selling_company_default_signer_title', value: m[2]!.trim() },
  ];
};

/** Labels Renee might write, longest first within each line so "Project number" wins over "Project". */
const LABELS: ReadonlyArray<{ readonly words: string; readonly read: Reader }> = [
  {
    words: 'subcontract(?:\\s+(?:no\\.?|number|#))|contract\\s+(?:no\\.?|number|#)',
    read: one('scope_contract_number'),
  },
  {
    words: 'contract\\s+(?:sum|amount|price|value)|amount|sum|price',
    read: one('scope_amount', parseAmount),
  },
  { words: 'project\\s+(?:no\\.?|number|#)', read: one('project_number') },
  { words: 'project\\s+(?:location|address)|location|site', read: one('project_location_address') },
  { words: 'project\\s+owner|owner', read: one('project_owner_name') },
  { words: 'project(?:\\s+name)?|job', read: one('project_name') },
  { words: 'scope\\s+name|trade', read: one('scope_name') },
  { words: 'scope(?:\\s+of\\s+work)?|work|description', read: one('scope_description', sentence) },
  {
    words: 'start(?:\\s+date)?|starts|begin|begins|mobili[sz]ation',
    read: one('project_estimated_start_date', parseDate),
  },
  {
    words: '(?:substantial\\s+)?completion(?:\\s+date)?|finish|end(?:\\s+date)?',
    read: one('project_estimated_end_date', parseDate),
  },
  { words: 'effective(?:\\s+date)?', read: one('effective_date', parseDate) },
  { words: 'signer|signed\\s+by|signatory|signs', read: signer },
  { words: '(?:signer\\s+)?title', read: one('selling_company_default_signer_title') },
  { words: '(?:office\\s+)?address|office', read: one('selling_company_issuing_office_address') },
  {
    words: 'licen[cs]e(?:\\s+(?:no\\.?|number|#))?|lic\\.?(?:\\s+#)?',
    read: one('selling_company_license_number'),
  },
  { words: 'subcontractor(?:\\s+name)?|company|vendor', read: one('selling_company_name') },
];

const LABEL_RE = new RegExp(
  `(?:^|(?<=[\\s;]))(?:${LABELS.map((l) => `(${l.words})`).join('|')})\\s*#?\\s*(?::|\\s[-\\u2013]\\s)\\s*`,
  'gi',
);
const ABBREVIATION = /\b(?:Inc|Co|Corp|Ltd|LLC|L\.L\.C|Jr|Sr|St|Dr|Ave|Blvd|Rd)\.$/i;

/** Trailing sentence punctuation is not part of the value, unless it ends an abbreviation such as "Co.". */
function cleanEnd(raw: string): string {
  const v = raw
    .trim()
    .replace(/[;,]+$/, '')
    .trim();
  return v.endsWith('.') && !ABBREVIATION.test(v) ? v.slice(0, -1).trim() : v;
}

/** The brief's opening sentence: "Bayside Concrete Co. for the Lakewood Elementary School Addition project." */
const LEAD_RE = /^\s*(.+?)\s+for\s+(?:the\s+)?(.+?)\s+project\b\.?/i;

export function proposeFromNotes(notes: string): NoteProposal[] {
  // Markdown emphasis and quote marks from copied notes are not part of any value.
  const text = notes.replace(/\*\*|__/g, '').replace(/^\s*>\s?/gm, '');
  const labels = [...text.matchAll(LABEL_RE)];
  const out: NoteProposal[] = [];
  const add = (field: string, value: string, source: string) => {
    if (!out.some((p) => p.field === field)) out.push({ field, value, source: source.trim() });
  };

  const lead = LEAD_RE.exec(text.slice(0, labels[0]?.index ?? text.length));
  if (lead) {
    add('selling_company_name', cleanEnd(lead[1]!), lead[0]);
    add('project_name', cleanEnd(lead[2]!), lead[0]);
  }
  labels.forEach((m, i) => {
    const group = m.slice(1).findIndex((g) => g !== undefined);
    const label = LABELS[group];
    if (!label) return;
    const end = labels[i + 1]?.index ?? text.length;
    const raw = text.slice(m.index + m[0].length, end);
    const value = cleanEnd(raw.split('\n')[0]!);
    const source = text.slice(m.index, m.index + m[0].length) + raw.split('\n')[0]!.trim();
    for (const p of label.read(value)) add(p.field, p.value, source);
  });
  return out;
}
