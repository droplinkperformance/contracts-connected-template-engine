import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { PALMETTO_TO_BAYSIDE, readSample } from './fixtures/samples.ts';
import { multipart } from './multipart.ts';

const app = await buildApp(loadConfig({ LOG_LEVEL: 'silent' }));

describe('walking skeleton over HTTP', () => {
  it('upload -> generate -> verify -> download returns a Word file', async () => {
    const { payload, headers } = multipart(
      [{ field: 'file', name: 'palmetto.docx', bytes: readSample('palmetto') }],
      {
        replacements: JSON.stringify(PALMETTO_TO_BAYSIDE.map(([from, to]) => ({ from, to }))),
        title: 'Subcontract NB-2026-047-SC-006',
      },
    );
    const gen = await app.inject({ method: 'POST', url: '/api/skeleton/generate', payload, headers });
    expect(gen.statusCode).toBe(200);
    const body = gen.json();
    expect(body.report.problems).toEqual([]);
    expect(body.report.passed).toBe(true);

    const dl = await app.inject({ method: 'GET', url: `/api/skeleton/files/${body.id}` });
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toContain('wordprocessingml');
    expect([...dl.rawPayload.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  it('a file that is not a Word document is a Problem Details 422 with a correlation id', async () => {
    const { payload, headers } = multipart([
      { field: 'file', name: 'x.docx', bytes: new TextEncoder().encode('nope') },
    ]);
    const res = await app.inject({ method: 'POST', url: '/api/skeleton/generate', payload, headers });
    expect(res.statusCode).toBe(422);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.json()).toMatchObject({ code: 'document.not_docx', status: 422 });
    expect(res.json().correlationId).toBe(res.headers['x-correlation-id']);
  });

  it('an unknown file id is a 404 problem', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/skeleton/files/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json().code).toBe('file.not_found');
  });
});
