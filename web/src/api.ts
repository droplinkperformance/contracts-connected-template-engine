// Thin client for the server API. Errors arrive as RFC 9457 Problem Details.
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly correlationId: string | null;
  constructor(code: string, message: string, status: number, correlationId: string | null) {
    super(message);
    this.code = code;
    this.status = status;
    this.correlationId = correlationId;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(
      data.code ?? 'unknown',
      data.title ?? 'Something went wrong on our side.',
      res.status,
      data.correlationId ?? null,
    );
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body: unknown = {}) => request<T>('POST', url, body),
  put: <T>(url: string, body: unknown) => request<T>('PUT', url, body),
  async upload<T>(url: string, files: File[]): Promise<T> {
    const form = new FormData();
    for (const f of files) form.append('files', f);
    const res = await fetch(url, { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new ApiError(
        data.code ?? 'unknown',
        data.title ?? 'Upload failed.',
        res.status,
        data.correlationId ?? null,
      );
    return data as T;
  },
};

export interface Finding {
  id: string;
  check: string;
  severity: 'error' | 'warning' | 'info';
  field: string | null;
  message: string;
  acknowledged: boolean;
}

export interface Placement {
  field: string;
  label: string;
  value: string;
  origin: string;
  sourceFile: string | null;
  places: Array<{ where: string; paragraph: number; form: string }>;
  inTitle: boolean;
}

export interface Review {
  id: string;
  state: ContractState;
  findings: Finding[];
  mustFix: number;
  toAcknowledge: number;
  canMarkReady: boolean;
  fileCheck: {
    ran: boolean;
    passed: boolean;
    levels: Record<string, boolean> | null;
    leftovers: Array<{ value: string; where: string }>;
    problems: string[];
  };
  legalWording: { statement: string; by: string; at: string; baselineFileName: string };
  placements: Placement[];
  sensitiveTerms: Array<{
    field: string;
    label: string;
    standardValue: string | null;
    contractValue: string | null;
    deviates: boolean;
    acknowledged: boolean;
  }>;
  acknowledgedWarnings: Finding[];
  fileName: string | null;
  documentTitle: string | null;
  previewAvailable: boolean;
  aiProposed: boolean;
  generatedAt: string | null;
  readyAt: string | null;
  signatureDates: string;
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export interface StandardTerm {
  id: string;
  kind: 'clear' | 'sensitive_candidate' | 'uncertain' | 'unmatched' | 'signature_date';
  field: string | null;
  label: string;
  baselineValue: string;
  valuesByFile: Array<{ fileName: string; value: string }>;
  suggestion: { value: string; count: number; of: number } | null;
  places: Array<{ where: string; paragraph: number; form: string }>;
  reason: string | null;
}

export interface Decision {
  termId: string;
  classification: 'blank' | 'sensitive' | 'fixed';
  field: string | null;
  standardValue: string | null;
}

export interface StandardView {
  id: string;
  status: 'draft' | 'approved';
  files: Array<{ fileId: string; fileName: string }>;
  baselineFileId: string;
  terms: StandardTerm[];
  inTitle: string | null;
  limits: string[];
  decisions: Decision[];
  approval: {
    approvedBy: string;
    approvedAt: string;
    wordingStatement: string;
    baselineFileName: string;
    baselineFingerprint: string;
    comparisonFiles: string[];
    limits: string[];
  } | null;
  catalog: Array<{ code: string; label: string; canConfirmEveryContract: boolean }>;
  wordingStatement: string;
}

export interface StandardSummary {
  id: string;
  status: 'draft' | 'approved';
  createdAt: string;
  approvedAt: string | null;
  baselineFileName: string;
}

export interface ContractSummary {
  id: string;
  state: ContractState;
  createdAt: string;
  subcontractor: string;
  number: string;
}

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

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
const DOLLARS = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

/**
 * BR-02: a stored value as Renee writes it: "2026-07-13" -> "July 13, 2026", "638000.00" -> "$638,000.00".
 * The date is read from its parts, never through Date, so no time zone can shift the day. Other values unchanged.
 */
export function readableValue(type: string, value: string): string {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (type === 'date' && date) return `${MONTHS[Number(date[2]) - 1]} ${Number(date[3])}, ${date[1]}`;
  if (type === 'currency' && /^\d+(\.\d{1,2})?$/.test(value)) return DOLLARS.format(Number(value));
  return value;
}

/** Every decision a person must take one by one (the rest are clear matches approved together). */
export const needsDecision = (t: StandardTerm) =>
  t.kind === 'sensitive_candidate' || t.kind === 'uncertain' || t.kind === 'unmatched';

/** "ten percent (10%)" reads as "10%" in a compact list (Figma "Review the blanks"); other values unchanged. */
export const shortValue = (v: string) => /\((\d+(?:\.\d+)?)%\)/.exec(v)?.[1]?.concat('%') ?? v;

export interface ContractField {
  field: string;
  label: string;
  type: 'text' | 'address' | 'date' | 'currency' | 'long_text' | 'percent';
  computed: boolean;
  sensitive: boolean;
  standardValue: string | null;
}

export interface ContractValue {
  value: string;
  origin: 'typed' | 'reused_from_file' | 'same_as_signer' | 'from_notes';
  sourceFile: string | null;
  sourceText?: string;
}

/** N1: a value read from her pasted notes, with the text it came from. Used only once she ticks it. */
export interface NoteProposal {
  field: string;
  value: string;
  source: string;
  current: string | null;
}

export interface ContractView {
  id: string;
  standardId: string;
  state: ContractState;
  returnedToDraftAt: string | null;
  fields: ContractField[];
  values: Record<string, ContractValue>;
  sensitive: Record<string, { value: string; confirmedAt: string }>;
  proposals: Array<{ field: string; value: string; sourceFile: string }>;
  numbersInFiles: Array<{ fileName: string; value: string }>;
  findings: Finding[];
  hasCurrentFile: boolean;
  simulatedSentAt: string | null;
  readsAs: Record<string, string>;
  standardApprovedAt: string | null;
  /** What each blank reads in the Deal preview: this contract's value, or `[Label]` while it is empty. */
  preview: Array<{ field: string; value: string }>;
}

/** Today in the user's time zone, as an ISO date (YYYY-MM-DD). */
export const todayIso = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** BR-49: distinct states, never shown as one another. */
export type ContractState = 'draft' | 'ready' | 'simulated_sent';
export const STATE_LABEL: Record<ContractState, string> = {
  draft: 'Draft',
  ready: 'Ready',
  simulated_sent: 'Simulated sent',
};

/** N2: the simulated delivery (BR-45, 46, 48a). */
export interface DeliveryMessage {
  to: { name: string; email: string; fictional: true };
  subject: string;
  body: string;
  attachment: { fileId: string; fileName: string };
}
export interface DeliveryView {
  draft: DeliveryMessage | null;
  delivery: {
    id: string;
    message: DeliveryMessage;
    attempts: Array<{ at: string; outcome: 'delivered' | 'failed'; detail: string }>;
  } | null;
}
