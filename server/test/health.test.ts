import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';

describe('health', () => {
  it('answers ok and echoes a correlation id', async () => {
    const app = await buildApp(loadConfig({ LOG_LEVEL: 'silent' }));
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
    expect(res.headers['x-correlation-id']).toBeTruthy();
    await app.close();
  });

  it('rejects an invalid environment at start', () => {
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow(/Invalid environment: PORT/);
  });
});
