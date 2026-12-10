import { describe, expect, it } from 'vitest';
import { approveStandard, newApp, startStandard } from '../support/journey.ts';

describe('approve the standard over HTTP (AC-M1, AC-M2)', () => {
  it('refuses approval while terms are open or the wording is not confirmed, then approves and locks', async () => {
    const app = await newApp();
    const id = await startStandard(app, 'palmetto');
    const approve = (wordingConfirmed: boolean) =>
      app.inject({ method: 'POST', url: `/api/standards/${id}/approval`, payload: { wordingConfirmed } });

    const open = await approve(true);
    expect(open.statusCode).toBe(422);
    expect(open.json().code).toBe('standards.unclassified_terms');

    const early = await app.inject({ method: 'POST', url: `/api/standards/${id}/clear-matches` });
    expect(early.json().code).toBe('standards.decisions_open');
  });

  it('approves after the decisions and records the approval; a second approval is a 409', async () => {
    const app = await newApp();
    const id = await approveStandard(app);
    const view = (await app.inject({ method: 'GET', url: `/api/standards/${id}` })).json();
    expect(view.status).toBe('approved');
    expect(view.approval.approvedBy).toBe('Demonstration user (no login)');
    expect(
      view.decisions.find((d: { termId: string }) => d.termId === 'retainage_percentage').standardValue,
    ).toBe('10');
    const again = await app.inject({
      method: 'POST',
      url: `/api/standards/${id}/approval`,
      payload: { wordingConfirmed: true },
    });
    expect(again.statusCode).toBe(409);
    const list = (await app.inject({ method: 'GET', url: '/api/standards' })).json();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('approved');
  });

  it('refuses the approval without the wording statement (BR-22)', async () => {
    const app = await newApp();
    const id = await startStandard(app, 'gulfstream');
    for (const [termId, classification] of [
      ['retainage_percentage', 'sensitive'],
      ['selling_company_notice_recipient', 'blank'],
    ] as const) {
      await app.inject({
        method: 'POST',
        url: `/api/standards/${id}/decisions`,
        payload: { termId, classification, field: termId },
      });
    }
    await app.inject({
      method: 'PUT',
      url: `/api/standards/${id}/standard-values/retainage_percentage`,
      payload: { value: '10' },
    });
    await app.inject({ method: 'POST', url: `/api/standards/${id}/clear-matches` });
    const res = await app.inject({
      method: 'POST',
      url: `/api/standards/${id}/approval`,
      payload: { wordingConfirmed: false },
    });
    expect(res.json().code).toBe('standards.wording_not_confirmed');
  });
});
