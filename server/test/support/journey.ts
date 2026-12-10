import { expect } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';
import { multipart } from '../multipart.ts';
import { memoryAdapters } from './memory.ts';

export type Key = keyof typeof SAMPLE_NAMES;
export const newApp = () => buildApp(loadConfig({ LOG_LEVEL: 'silent' }), memoryAdapters());

export async function uploadFiles(app: FastifyInstance, keys: Key[]) {
  const { payload, headers } = multipart(
    keys.map((k) => ({ field: 'files', name: SAMPLE_NAMES[k], bytes: readSample(k) })),
  );
  const res = await app.inject({ method: 'POST', url: '/api/files', payload, headers });
  expect(res.statusCode).toBe(201);
  return res.json().files as Array<{ fileId: string; fileName: string }>;
}

export async function startStandard(
  app: FastifyInstance,
  baseline: Key,
  keys: Key[] = ['gulfstream', 'palmetto', 'summit'],
) {
  const files = await uploadFiles(app, keys);
  const base = files.find((f) => f.fileName === SAMPLE_NAMES[baseline])!;
  const res = await app.inject({
    method: 'POST',
    url: '/api/standards',
    payload: { fileIds: files.map((f) => f.fileId), baselineFileId: base.fileId },
  });
  expect(res.statusCode).toBe(201);
  return res.json().standardId as string;
}

/** Decide the two cards, set retainage to 10%, approve clear matches, confirm wording, approve. */
export async function approveStandard(app: FastifyInstance, baseline: Key = 'palmetto') {
  const id = await startStandard(app, baseline);
  const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
  expect(
    (
      await post(`/api/standards/${id}/decisions`, {
        termId: 'retainage_percentage',
        classification: 'sensitive',
        field: 'retainage_percentage',
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/standards/${id}/standard-values/retainage_percentage`,
        payload: { value: '10' },
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (
      await post(`/api/standards/${id}/decisions`, {
        termId: 'selling_company_notice_recipient',
        classification: 'blank',
        field: 'selling_company_notice_recipient',
      })
    ).statusCode,
  ).toBe(200);
  expect((await post(`/api/standards/${id}/clear-matches`, {})).statusCode).toBe(200);
  expect((await post(`/api/standards/${id}/approval`, { wordingConfirmed: true })).statusCode).toBe(200);
  return id;
}
