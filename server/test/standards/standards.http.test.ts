import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';
import { multipart } from '../multipart.ts';
import { memoryAdapters } from '../support/memory.ts';

const newApp = () => buildApp(loadConfig({ LOG_LEVEL: 'silent' }), memoryAdapters());

async function upload(app: Awaited<ReturnType<typeof newApp>>, keys: Array<keyof typeof SAMPLE_NAMES>) {
  const { payload, headers } = multipart(
    keys.map((k) => ({ field: 'files', name: SAMPLE_NAMES[k], bytes: readSample(k) })),
  );
  const res = await app.inject({ method: 'POST', url: '/api/files', payload, headers });
  expect(res.statusCode).toBe(201);
  return res.json().files as Array<{ fileId: string; fileName: string }>;
}

describe('standards over HTTP: bring files in and find the blanks', () => {
  it('uploads three files, picks a baseline and returns the detected blanks', async () => {
    const app = await newApp();
    const files = await upload(app, ['gulfstream', 'palmetto', 'summit']);
    const baseline = files.find((f) => f.fileName === SAMPLE_NAMES.palmetto)!;
    const start = await app.inject({
      method: 'POST',
      url: '/api/standards',
      payload: { fileIds: files.map((f) => f.fileId), baselineFileId: baseline.fileId },
    });
    expect(start.statusCode).toBe(201);
    const view = (
      await app.inject({ method: 'GET', url: `/api/standards/${start.json().standardId}` })
    ).json();
    expect(view.status).toBe('draft');
    expect(view.baselineFileId).toBe(baseline.fileId);
    expect(view.terms.filter((t: { kind: string }) => t.kind === 'clear')).toHaveLength(17);
    expect(view.inTitle).toBe('scope_contract_number');
  });

  it('refuses one file only (BR-05a) and a baseline outside the files (BR-06)', async () => {
    const app = await newApp();
    const [one] = await upload(app, ['palmetto']);
    const single = await app.inject({
      method: 'POST',
      url: '/api/standards',
      payload: { fileIds: [one!.fileId], baselineFileId: one!.fileId },
    });
    expect(single.statusCode).toBe(422);
    expect(single.json().code).toBe('standards.needs_two_files');
    const wrong = await app.inject({
      method: 'POST',
      url: '/api/standards',
      payload: { fileIds: [one!.fileId], baselineFileId: 'a'.repeat(64) },
    });
    expect(wrong.json().code).toBe('standards.baseline_not_selected');
  });

  it('rejects a file that is not a Word document, naming it', async () => {
    const app = await newApp();
    const { payload, headers } = multipart([
      { field: 'files', name: 'notes.docx', bytes: new TextEncoder().encode('x') },
    ]);
    const res = await app.inject({ method: 'POST', url: '/api/files', payload, headers });
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ code: 'document.not_docx', details: { fileName: 'notes.docx' } });
  });

  it('an unknown standard is a 404 problem', async () => {
    const app = await newApp();
    const res = await app.inject({ method: 'GET', url: '/api/standards/nope' });
    expect(res.statusCode).toBe(404);
  });
});
