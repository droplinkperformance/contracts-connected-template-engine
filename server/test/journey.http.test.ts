import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { buildApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { writeDocument } from '../src/documents/index.ts';
import type { DocumentWriter } from '../src/contracts/application/ports.ts';
import { SAMPLE_NAMES } from './fixtures/samples.ts';
import { approveStandard, newApp, type Key } from './support/journey.ts';
import { memoryAdapters } from './support/memory.ts';
import { BAYSIDE, SECOND_DEAL } from './support/standards.ts';

type Deal = typeof BAYSIDE | typeof SECOND_DEAL;

function dealValues(deal: Deal) {
  return [
    ...Object.entries(deal.typed).map(([field, value]) => ({ field, value, origin: 'typed' })),
    ...Object.entries(deal.reused).map(([field, value]) => ({
      field,
      value,
      origin: 'reused_from_file',
      sourceFile: SAMPLE_NAMES.palmetto,
    })),
    { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' },
  ];
}

async function contractWithDeal(app: FastifyInstance, deal: Deal = BAYSIDE, baseline: Key = 'palmetto') {
  const standardId = await approveStandard(app, baseline);
  const id = (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
    .contractId as string;
  expect(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/contracts/${id}/values`,
        payload: { values: dealValues(deal) },
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/contracts/${id}/sensitive/retainage_percentage`,
        payload: { value: deal.retainage },
      })
    ).statusCode,
  ).toBe(200);
  return id;
}

const call = (app: FastifyInstance, id: string) => ({
  generate: () => app.inject({ method: 'POST', url: `/api/contracts/${id}/generate` }),
  review: async () => (await app.inject({ method: 'GET', url: `/api/contracts/${id}/review` })).json(),
  ready: (reviewed = true) =>
    app.inject({ method: 'POST', url: `/api/contracts/${id}/ready`, payload: { reviewed } }),
  ack: (findingId: string) =>
    app.inject({ method: 'POST', url: `/api/contracts/${id}/acknowledgements`, payload: { findingId } }),
  download: () => app.inject({ method: 'GET', url: `/api/contracts/${id}/file` }),
  set: (values: object[]) =>
    app.inject({ method: 'PUT', url: `/api/contracts/${id}/values`, payload: { values } }),
});

describe('happy path over HTTP (R5: replaces the Playwright path; AC-M3, AC-M8, AC-M9, AC-M12)', () => {
  it('Bayside reaches Ready only after the warning is acknowledged and the review confirmed, then downloads', async () => {
    const app = await newApp();
    const c = call(app, await contractWithDeal(app));
    expect((await c.generate()).statusCode).toBe(200);

    const review = await c.review();
    expect(review.fileCheck).toMatchObject({ ran: true, passed: true });
    expect(review.mustFix).toBe(0);
    expect(review.toAcknowledge).toBe(1);
    expect(review.canMarkReady).toBe(false);
    expect(review.sensitiveTerms).toEqual([
      {
        field: 'retainage_percentage',
        label: 'Retainage',
        standardValue: '10',
        contractValue: '5',
        deviates: true,
        acknowledged: false,
      },
    ]);
    expect(review.legalWording.by).toBe('Demonstration user (no login)');
    expect(review.fileName).toBe('Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx');
    expect(review.documentTitle).toBe('Subcontract NB-2026-047-SC-006');
    expect(review.aiProposed).toBe(false);
    expect(review.placements.find((p: { field: string }) => p.field === 'project_number')).toMatchObject({
      value: 'NB-2026-047',
      origin: 'reused_from_file',
      sourceFile: SAMPLE_NAMES.palmetto,
    });
    expect(
      review.placements.find((p: { field: string }) => p.field === 'scope_amount_in_words'),
    ).toMatchObject({ origin: 'computed' });

    expect((await c.ready()).json().code).toBe('contracts.warnings_open');
    expect((await c.ack('sensitive_deviation:retainage_percentage')).statusCode).toBe(200);
    expect((await c.ready(false)).json().code).toBe('contracts.review_not_confirmed');
    expect((await c.download()).statusCode).toBe(404);

    expect((await c.ready(true)).statusCode).toBe(200);
    const ready = await c.review();
    expect(ready.state).toBe('ready');
    expect(ready.acknowledgedWarnings).toHaveLength(1);
    const file = await c.download();
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-disposition']).toContain(
      encodeURIComponent('Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx'),
    );
    expect([...file.rawPayload.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  it('AC-M9: changing a value of a Ready contract returns it to Draft and the earlier file is no longer offered', async () => {
    const app = await newApp();
    const c = call(app, await contractWithDeal(app, SECOND_DEAL));
    await c.generate();
    expect((await c.ready()).statusCode).toBe(200);
    expect((await c.download()).statusCode).toBe(200);

    expect((await c.set([{ field: 'scope_name', value: 'Glass', origin: 'typed' }])).statusCode).toBe(200);
    const review = await c.review();
    expect(review.state).toBe('draft');
    expect(review.fileCheck.ran).toBe(false);
    expect((await c.download()).statusCode).toBe(404);
    expect((await c.ready()).json().code).toBe('contracts.not_generated');
  });

  it.each(['gulfstream', 'summit'] as const)(
    'AC-M10: the second deal reaches Ready with %s as baseline',
    async (baseline) => {
      const app = await newApp();
      const c = call(app, await contractWithDeal(app, SECOND_DEAL, baseline));
      await c.generate();
      expect((await c.review()).fileCheck.passed).toBe(true);
      expect((await c.ready()).statusCode).toBe(200);
    },
  );
});

describe('Ready is refused on the server (AC-M7)', () => {
  it.each([
    [
      'a required blank is empty',
      [{ field: 'selling_company_license_number', value: '', origin: 'typed' }],
      'required_blank_empty',
    ],
    [
      'completion precedes start',
      [{ field: 'project_estimated_end_date', value: '2026-07-01', origin: 'typed' }],
      'invalid_value',
    ],
    [
      'the number equals an uploaded file',
      [{ field: 'scope_contract_number', value: 'NB-2026-047-SC-005', origin: 'typed' }],
      'number_from_uploaded_file',
    ],
    [
      'a value has a character a Word file cannot hold (regression: review 2026-12-10)',
      [
        {
          field: 'scope_description',
          value: 'Storefront glazing\u000Bfor the reading room.',
          origin: 'typed',
        },
      ],
      'invalid_value',
    ],
  ])('when %s', async (_, values, check) => {
    const app = await newApp();
    const c = call(app, await contractWithDeal(app, SECOND_DEAL));
    await c.set(values);
    await c.generate();
    const review = await c.review();
    expect(review.findings.map((f: { check: string }) => f.check)).toContain(check);
    expect(review.fileCheck.ran).toBe(false);
    expect((await c.ready()).json().code).toBe('contracts.must_fix_open');
  });

  it('when retainage is not confirmed', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const id = (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
      .contractId;
    const c = call(app, id);
    await c.set(dealValues(SECOND_DEAL));
    await c.generate();
    expect((await c.review()).findings.map((f: { check: string }) => f.check)).toEqual([
      'sensitive_unconfirmed',
    ]);
    expect((await c.ready()).json().code).toBe('contracts.must_fix_open');
  });

  it('when the generated file fails the integrity check (shown with a tampered file)', async () => {
    const tampering: DocumentWriter = {
      write(baseline, edits, title) {
        const r = writeDocument(baseline, edits, title);
        if (!r.ok) return r;
        const entries = unzipSync(r.value);
        entries['word/document.xml'] = strToU8(
          strFromU8(entries['word/document.xml']!).replace('Time is of the essence.', 'Time is flexible.'),
        );
        return { ok: true, value: zipSync(entries) };
      },
    };
    const app = await buildApp(loadConfig({ LOG_LEVEL: 'silent' }), {
      ...memoryAdapters(),
      writer: tampering,
    });
    const c = call(app, await contractWithDeal(app, SECOND_DEAL));
    await c.generate();
    const review = await c.review();
    expect(review.fileCheck).toMatchObject({ ran: true, passed: false });
    expect(review.fileCheck.levels.textual).toBe(false);
    expect(review.findings.map((f: { check: string }) => f.check)).toContain('integrity_failed');
    expect(review.previewAvailable).toBe(false);
    expect((await c.ready()).json().code).toBe('contracts.file_check_failed');
    expect((await c.download()).statusCode).toBe(404);
  });

  it('answers Problem Details with a correlation id', async () => {
    const app = await newApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/contracts/nope/ready',
      payload: { reviewed: true },
    });
    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.json()).toMatchObject({ code: 'contracts.not_found', status: 404 });
    expect(res.json().correlationId).toBe(res.headers['x-correlation-id']);
    const bad = await app.inject({
      method: 'POST',
      url: '/api/contracts/x/ready',
      payload: { reviewed: 'yes' },
    });
    expect(bad.statusCode).toBe(400);
  });
});

describe('views for the Standard and Deal screens', () => {
  it('should serve the baseline Word file of a standard and 404 for an unknown one', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const res = await app.inject({ method: 'GET', url: `/api/standards/${standardId}/baseline` });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-disposition']).toContain(encodeURIComponent(SAMPLE_NAMES.palmetto));
    expect([...res.rawPayload.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const missing = await app.inject({ method: 'GET', url: '/api/standards/nope/baseline' });
    expect(missing.json().code).toBe('standards.not_found');
  });

  it('should give the catalog labels and the wording statement with the standard', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const view = (await app.inject({ method: 'GET', url: `/api/standards/${standardId}` })).json();
    expect(view.catalog).toContainEqual({
      code: 'retainage_percentage',
      label: 'Retainage',
      canConfirmEveryContract: true,
    });
    expect(view.catalog).toContainEqual({
      code: 'scope_name',
      label: 'Scope Name',
      canConfirmEveryContract: false,
    });
    expect(view.wordingStatement).toBe(view.approval.wordingStatement);
  });

  it('should show how the amount and the confirmed retainage read, and nothing before they are entered', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const id = (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
      .contractId;
    const empty = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(empty.readsAs).toEqual({});
    expect(empty.standardApprovedAt).toBeTruthy();
    const contractId = await contractWithDeal(app);
    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${contractId}` })).json();
    expect(view.readsAs).toEqual({
      scope_amount_in_words: 'Six Hundred Thirty-Eight Thousand and 00/100 Dollars',
      retainage_percentage: 'five percent (5%)',
    });
  });

  it('should preview the Deal with this contract values or blank labels, never the baseline company data', async () => {
    const app = await newApp();
    const standardId = await approveStandard(app);
    const id = (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
      .contractId as string;
    await call(app, id).set([
      { field: 'selling_company_name', value: 'Bayside Concrete Co.', origin: 'typed' },
    ]);

    const r = await app.inject({ method: 'GET', url: `/api/contracts/${id}/draft` });

    expect(r.statusCode).toBe(200);
    expect(r.headers['content-disposition']).toMatch(/^inline;/);
    const parts = unzipSync(new Uint8Array(r.rawPayload));
    const text = Object.entries(parts)
      .filter(([name]) => name.endsWith('.xml'))
      .map(([, bytes]) => strFromU8(bytes).replace(/<[^>]+>/g, ''))
      .join('\n');
    for (const palmetto of ['Palmetto Drywall', 'Angela Brooks-Whitfield', '412,750', 'NB-2026-047-SC-005'])
      expect(text).not.toContain(palmetto);
    expect(text).toContain('Bayside Concrete Co.');
    expect(text).toContain('[Subcontractor Signer Name]');
    expect(text).toContain('[Contract Sum]');

    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(view.preview).toContainEqual({ field: 'selling_company_name', value: 'Bayside Concrete Co.' });
    expect(view.preview).toContainEqual({ field: 'retainage_percentage', value: '[Retainage]' });
  });

  it('should show every value and no label in the Deal preview once the deal is complete', async () => {
    const app = await newApp();
    const id = await contractWithDeal(app);
    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(view.preview.filter((p: { value: string }) => p.value.startsWith('['))).toEqual([]);
    expect(view.preview).toContainEqual({ field: 'retainage_percentage', value: 'five percent (5%)' });
  });
});

describe('paste deal notes (N1, BR-27b, BR-04)', () => {
  const BRIEF_NOTES =
    'Bayside Concrete Co. for the Lakewood Elementary School Addition project. Scope: concrete foundations and slab on grade. Contract sum: $638,000. Start: July 13, 2026. Completion: November 20, 2026. Signer: Luis Ferreira, Owner. Address: 5100 Gandy Blvd, Tampa, FL 33611. License: CGC1533310.';

  async function newContract(app: FastifyInstance) {
    const standardId = await approveStandard(app);
    return (await app.inject({ method: 'POST', url: '/api/contracts', payload: { standardId } })).json()
      .contractId as string;
  }

  it('should propose values with their source text and change nothing until she confirms', async () => {
    const app = await newApp();
    const id = await newContract(app);

    const r = await app.inject({
      method: 'POST',
      url: `/api/contracts/${id}/notes/proposals`,
      payload: { text: BRIEF_NOTES },
    });

    expect(r.statusCode).toBe(200);
    const proposals = r.json().proposals as Array<{ field: string; value: string; source: string }>;
    expect(proposals.map((p) => p.field).sort()).toEqual(
      [
        'project_estimated_end_date',
        'project_estimated_start_date',
        'project_name',
        'scope_amount',
        'scope_description',
        'selling_company_default_signer_name',
        'selling_company_default_signer_title',
        'selling_company_issuing_office_address',
        'selling_company_license_number',
        'selling_company_name',
      ].sort(),
    );
    expect(proposals.find((p) => p.field === 'scope_amount')).toMatchObject({
      value: '638000.00',
      source: 'Contract sum: $638,000.',
    });
    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(view.values).toEqual({});
    expect(view.values.effective_date).toBeUndefined();
  });

  it('should record a confirmed proposal as from her notes, with the text it came from', async () => {
    const app = await newApp();
    const id = await newContract(app);
    const ok = await call(app, id).set([
      {
        field: 'selling_company_license_number',
        value: 'CGC1533310',
        origin: 'from_notes',
        sourceText: 'License: CGC1533310.',
      },
    ]);
    expect(ok.statusCode).toBe(200);
    const view = (await app.inject({ method: 'GET', url: `/api/contracts/${id}` })).json();
    expect(view.values.selling_company_license_number).toMatchObject({
      value: 'CGC1533310',
      origin: 'from_notes',
      sourceText: 'License: CGC1533310.',
    });

    const missing = await call(app, id).set([
      { field: 'selling_company_license_number', value: 'X', origin: 'from_notes' },
    ]);
    expect(missing.json().code).toBe('contracts.invalid_origin');
  });

  it('should refuse empty notes as an invalid request', async () => {
    const app = await newApp();
    const id = await newContract(app);
    const r = await app.inject({
      method: 'POST',
      url: `/api/contracts/${id}/notes/proposals`,
      payload: { text: '' },
    });
    expect(r.statusCode).toBe(400);
  });
});
