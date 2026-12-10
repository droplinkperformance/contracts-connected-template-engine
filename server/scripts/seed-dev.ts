// Dev only: drives the running API (pnpm dev) through the Bayside journey up to Review, using the supplied files.
// Usage: pnpm --filter @cc/server seed [baseUrl]. Prints the Review URL. Never used by the app or the tests.
import { readSample, SAMPLE_NAMES } from '../test/fixtures/samples.ts';
import { BAYSIDE } from '../test/support/standards.ts';

const api = process.argv[2] ?? 'http://127.0.0.1:3100';
const web = process.argv[3] ?? 'http://127.0.0.1:5173';

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit =
    body instanceof FormData
      ? { method, body }
      : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) };
  const res = await fetch(api + path, init);
  const data = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data as T;
}

const form = new FormData();
for (const key of ['gulfstream', 'palmetto', 'summit'] as const) {
  form.append('files', new Blob([new Uint8Array(readSample(key))]), SAMPLE_NAMES[key]);
}
const { files } = await call<{ files: Array<{ fileId: string; fileName: string }> }>(
  'POST',
  '/api/files',
  form,
);
const baseline = files.find((f) => f.fileName === SAMPLE_NAMES.palmetto)!;
const { standardId } = await call<{ standardId: string }>('POST', '/api/standards', {
  fileIds: files.map((f) => f.fileId),
  baselineFileId: baseline.fileId,
});
const s = `/api/standards/${standardId}`;
await call('POST', `${s}/decisions`, {
  termId: 'retainage_percentage',
  classification: 'sensitive',
  field: 'retainage_percentage',
});
await call('PUT', `${s}/standard-values/retainage_percentage`, { value: '10' });
await call('POST', `${s}/decisions`, {
  termId: 'selling_company_notice_recipient',
  classification: 'blank',
  field: 'selling_company_notice_recipient',
});
await call('POST', `${s}/clear-matches`);
await call('POST', `${s}/approval`, { wordingConfirmed: true });

const { contractId } = await call<{ contractId: string }>('POST', '/api/contracts', { standardId });
await call('PUT', `/api/contracts/${contractId}/values`, {
  values: [
    ...Object.entries(BAYSIDE.typed).map(([field, value]) => ({ field, value, origin: 'typed' })),
    ...Object.entries(BAYSIDE.reused).map(([field, value]) => ({
      field,
      value,
      origin: 'reused_from_file',
      sourceFile: SAMPLE_NAMES.palmetto,
    })),
    { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' },
  ],
});
await call('PUT', `/api/contracts/${contractId}/sensitive/retainage_percentage`, {
  value: BAYSIDE.retainage,
});
console.log(`${web}/contracts/${contractId}/review`);
