import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app.ts';
import { loadConfig } from '../../src/config.ts';
import type { EmailProvider } from '../../src/delivery/application/ports.ts';
import { MemoryOutbox } from '../../src/delivery/infrastructure/adapters.ts';
import { SAMPLE_NAMES } from '../fixtures/samples.ts';
import { approveStandard } from '../support/journey.ts';
import { memoryAdapters } from '../support/memory.ts';
import { BAYSIDE } from '../support/standards.ts';

async function appWith(email: EmailProvider = new MemoryOutbox()) {
  const adapters = { ...memoryAdapters(), email };
  return { app: await buildApp(loadConfig({ LOG_LEVEL: 'silent' }), adapters), email };
}

/** A Bayside contract taken to Ready through the API. */
async function readyContract(app: FastifyInstance, ready = true) {
  const standardId = await approveStandard(app);
  const id = (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
    .contractId as string;
  const values = [
    ...Object.entries(BAYSIDE.typed).map(([field, value]) => ({ field, value, origin: 'typed' })),
    ...Object.entries(BAYSIDE.reused).map(([field, value]) => ({
      field,
      value,
      origin: 'reused_from_file',
      sourceFile: SAMPLE_NAMES.palmetto,
    })),
    { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' },
  ];
  await app.inject({ method: 'PUT', url: `/api/contracts/${id}/values`, payload: { values } });
  await app.inject({
    method: 'PUT',
    url: `/api/contracts/${id}/sensitive/retainage_percentage`,
    payload: { value: BAYSIDE.retainage },
  });
  expect((await app.inject({ method: 'POST', url: `/api/contracts/${id}/generate` })).statusCode).toBe(200);
  await app.inject({
    method: 'POST',
    url: `/api/contracts/${id}/acknowledgements`,
    payload: { findingId: 'sensitive_deviation:retainage_percentage' },
  });
  if (ready)
    expect(
      (await app.inject({ method: 'POST', url: `/api/contracts/${id}/ready`, payload: { reviewed: true } }))
        .statusCode,
    ).toBe(200);
  return id;
}

const send = (app: FastifyInstance, id: string, payload: object = { confirmed: true }) =>
  app.inject({ method: 'POST', url: `/api/contracts/${id}/send`, payload });
const delivery = async (app: FastifyInstance, id: string) =>
  (await app.inject({ method: 'GET', url: `/api/contracts/${id}/delivery` })).json();
const contract = async (app: FastifyInstance, id: string) =>
  (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();

describe('simulated send (N2: BR-45, 46, 47a, 48a, 49, 50a)', () => {
  it('should show a fictional recipient, the message and the attached Ready file before sending', async () => {
    const { app } = await appWith();
    const id = await readyContract(app);

    const view = await delivery(app, id);

    expect(view.delivery).toBeNull();
    expect(view.draft.to).toEqual({
      name: 'Luis Ferreira',
      email: 'luis.ferreira@bayside-concrete-co.example',
      fictional: true,
    });
    expect(view.draft.subject).toBe('Subcontract NB-2026-047-SC-006 for signature');
    expect(view.draft.attachment.fileName).toBe('Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx');
  });

  it('should send once, record the attempt, lock the contract and keep the download', async () => {
    const { app, email } = await appWith();
    const id = await readyContract(app);

    const first = await send(app, id);
    const second = await send(app, id);

    expect(first.statusCode).toBe(200);
    expect(second.json()).toEqual(first.json());
    expect((email as MemoryOutbox).sent).toHaveLength(1);
    const view = await delivery(app, id);
    expect(view.draft).toBeNull();
    expect(view.delivery.attempts).toEqual([
      { at: '2026-12-10T14:00:00.000Z', outcome: 'delivered', detail: expect.any(String) },
    ]);
    const c = await contract(app, id);
    expect(c.state).toBe('simulated_sent');
    expect(c.simulatedSentAt).toBe('2026-12-10T14:00:00.000Z');
    const changed = await app.inject({
      method: 'PUT',
      url: `/api/contracts/${id}/values`,
      payload: { values: [{ field: 'scope_name', value: 'Other', origin: 'typed' }] },
    });
    expect(changed.json().code).toBe('contracts.locked');
    expect((await app.inject({ method: 'GET', url: `/api/contracts/${id}/file` })).statusCode).toBe(200);
  });

  it('should deliver once when two confirmed submissions arrive together', async () => {
    const { app, email } = await appWith();
    const id = await readyContract(app);

    const [a, b] = await Promise.all([send(app, id), send(app, id)]);

    expect(a.json()).toEqual(b.json());
    expect((email as MemoryOutbox).sent).toHaveLength(1);
  });

  it('should refuse to send a contract that is not Ready, and a request without confirmation', async () => {
    const { app, email } = await appWith();
    const draft = await readyContract(app, false);
    expect((await send(app, draft)).json().code).toBe('delivery.not_ready');
    const ready = await readyContract(app);
    const unconfirmed = await send(app, ready, {});
    expect(unconfirmed.statusCode).toBe(400);
    expect(unconfirmed.headers['content-type']).toContain('application/problem+json');
    expect((email as MemoryOutbox).sent).toHaveLength(0);
  });

  it('should record a failed attempt and leave the contract Ready', async () => {
    const failing: EmailProvider = {
      send: async () => {
        throw new Error('outbox unavailable');
      },
    };
    const { app } = await appWith(failing);
    const id = await readyContract(app);

    const r = await send(app, id);

    expect(r.json().code).toBe('delivery.failed');
    expect((await delivery(app, id)).delivery.attempts).toMatchObject([
      { outcome: 'failed', detail: 'outbox unavailable' },
    ]);
    expect((await contract(app, id)).state).toBe('ready');
  });
});
