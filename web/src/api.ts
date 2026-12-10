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
  state: 'draft' | 'ready';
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
