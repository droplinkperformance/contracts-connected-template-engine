import { describe, expect, it } from 'vitest';
import { approveStandard, newApp, startStandard } from '../support/journey.ts';

describe('contracts over HTTP: fill in the deal (BR-26, BR-32, BR-39)', () => {
  it('refuses a contract from a draft standard', async () => {
    const app = await newApp();
    const draftId = await startStandard(app, 'palmetto');
    const res = await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId: draftId } });
    expect(res.statusCode).toBe(422);
    expect(res.json().code).toBe('contracts.standard_not_approved');
  });

  it('creates a contract, lists the fields to ask, proposes the project and acknowledges the deviation', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const created = await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } });
    expect(created.statusCode).toBe(201);
    const id = created.json().contractId;

    const put = await app.inject({
      method: 'PUT',
      url: `/api/contracts/${id}/values`,
      payload: {
        values: [{ field: 'project_name', value: 'Lakewood Elementary School Addition', origin: 'typed' }],
      },
    });
    expect(put.statusCode).toBe(200);
    await app.inject({
      method: 'PUT',
      url: `/api/contracts/${id}/sensitive/retainage_percentage`,
      payload: { value: '5' },
    });

    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(view.fields.map((f: { field: string }) => f.field)).not.toContain('selling_company_tin');
    expect(view.fields.find((f: { field: string }) => f.field === 'retainage_percentage')).toMatchObject({
      sensitive: true,
      standardValue: '10',
    });
    expect(view.proposals).toHaveLength(3);
    expect(view.numbersInFiles.map((n: { value: string }) => n.value)).toContain('NB-2026-047-SC-005');
    const warning = view.findings.find((f: { severity: string }) => f.severity === 'warning');
    expect(warning.id).toBe('sensitive_deviation:retainage_percentage');

    const ack = await app.inject({
      method: 'POST',
      url: `/api/contracts/${id}/acknowledgements`,
      payload: { findingId: warning.id },
    });
    expect(ack.statusCode).toBe(200);
    const after = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(after.findings.find((f: { id: string }) => f.id === warning.id).acknowledged).toBe(true);

    const mustFix = after.findings.find((f: { severity: string }) => f.severity === 'error');
    const refused = await app.inject({
      method: 'POST',
      url: `/api/contracts/${id}/acknowledgements`,
      payload: { findingId: mustFix.id },
    });
    expect(refused.json().code).toBe('contracts.not_a_warning');
  });
});
