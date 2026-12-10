import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import DealPage from '../src/pages/DealPage.vue';
import ReadyPage from '../src/pages/ReadyPage.vue';
import { todayIso, type ContractView, type Review, type StandardView } from '../src/api';

const contract = (over: Partial<ContractView> = {}): ContractView => ({
  id: 'c1',
  standardId: 's1',
  state: 'draft',
  returnedToDraftAt: null,
  fields: [
    {
      field: 'selling_company_name',
      label: 'Subcontractor Name',
      type: 'text',
      computed: false,
      sensitive: false,
      standardValue: null,
    },
    {
      field: 'effective_date',
      label: 'Effective Date',
      type: 'date',
      computed: false,
      sensitive: false,
      standardValue: null,
    },
    {
      field: 'retainage_percentage',
      label: 'Retainage',
      type: 'percent',
      computed: false,
      sensitive: true,
      standardValue: '10',
    },
    {
      field: 'selling_company_notice_recipient',
      label: 'Subcontractor Notice Recipient',
      type: 'text',
      computed: false,
      sensitive: false,
      standardValue: null,
    },
  ],
  values: {},
  sensitive: {},
  proposals: [],
  numbersInFiles: [],
  findings: [
    {
      id: 'required_blank_empty:effective_date',
      check: 'required_blank_empty',
      severity: 'error',
      field: 'effective_date',
      message: 'This blank is empty.',
      acknowledged: false,
    },
    {
      id: 'sensitive_unconfirmed:retainage_percentage',
      check: 'sensitive_unconfirmed',
      severity: 'error',
      field: 'retainage_percentage',
      message: 'Confirm this term for this contract.',
      acknowledged: false,
    },
  ],
  hasCurrentFile: false,
  simulatedSentAt: null,
  readsAs: {},
  standardApprovedAt: '2026-12-10T10:00:00Z',
  preview: [
    { field: 'selling_company_name', value: '[Subcontractor Name]' },
    { field: 'effective_date', value: '[Effective Date]' },
  ],
  ...over,
});

const standard = { id: 's1', decisions: [], terms: [] } as unknown as StandardView;

function serve(routes: Record<string, unknown>) {
  const calls: Array<[string, string, unknown]> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push([method, url, init?.body ? JSON.parse(String(init.body)) : undefined]);
      return {
        ok: true,
        status: 200,
        json: async () => routes[`${method} ${url}`] ?? (method === 'GET' ? routes[url] : {}),
      };
    }),
  );
  return calls;
}

async function mountPage(component: typeof DealPage | typeof ReadyPage, query: Record<string, string> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['home', 'deal', 'review', 'ready'].map((name) => ({
      path: `/${name}/:id?`,
      name,
      component: { template: '<div/>' },
    })),
  });
  await router.push({ name: 'deal', params: { id: 'c1' }, query });
  const w = mount(component, {
    props: { id: 'c1' },
    global: { plugins: [router], stubs: { DocumentViewer: true } },
  });
  await flushPromises();
  return { w, router };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Fill in the deal', () => {
  it('should show note proposals as Renee writes them and still save the stored values (BR-02)', async () => {
    const base = contract();
    const calls = serve({
      '/api/contracts/c1': contract({
        fields: [
          ...base.fields,
          {
            field: 'scope_amount',
            label: 'Contract Sum',
            type: 'currency',
            computed: false,
            sensitive: false,
            standardValue: null,
          },
        ],
      }),
      '/api/standards/s1': standard,
      'POST /api/contracts/c1/notes/proposals': {
        proposals: [
          { field: 'scope_amount', value: '638000.00', source: 'Contract sum: $638,000.', current: null },
          {
            field: 'effective_date',
            value: '2026-07-13',
            source: 'Effective: July 13, 2026.',
            current: null,
          },
        ],
      },
    });
    const { w } = await mountPage(DealPage);
    await w.get('[data-test=notes-open]').trigger('click');
    await w.get('[data-test=notes-text]').setValue('Contract sum: $638,000. Effective: July 13, 2026.');
    await w.get('[data-test=notes-find]').trigger('click');
    await flushPromises();

    const shown = w.findAll('[data-test=notes-proposal]').map((p) => p.text());
    expect(shown[0]).toContain('Contract Sum: $638,000.00');
    expect(shown[1]).toContain('Effective Date: July 13, 2026');
    expect(shown.join(' ')).not.toMatch(/638000\.00|2026-07-13/);

    await w.get('[data-test=notes-tick-all]').trigger('click');
    await w.get('[data-test=notes-use]').trigger('click');
    await flushPromises();
    const put = calls.find(([m]) => m === 'PUT')![2] as { values: Array<{ field: string; value: string }> };
    expect(put.values.map((v) => [v.field, v.value])).toEqual([
      ['scope_amount', '638000.00'],
      ['effective_date', '2026-07-13'],
    ]);
  });

  it('should keep a value from her notes as it is when she leaves the field without changing it', async () => {
    const calls = serve({
      '/api/contracts/c1': contract({
        values: {
          selling_company_name: {
            value: 'Bayside Concrete Co.',
            origin: 'from_notes',
            sourceFile: null,
            sourceText: 'Bayside Concrete Co. for the X project.',
          },
        },
      }),
      '/api/standards/s1': standard,
    });
    const { w } = await mountPage(DealPage);
    const input = w.get('#field-selling_company_name');
    expect((input.element as HTMLInputElement).value).toBe('Bayside Concrete Co.');

    await input.trigger('focus');
    await input.trigger('blur');
    await flushPromises();

    expect(calls.filter(([m]) => m === 'PUT')).toEqual([]);
  });

  it('should use only the note proposals she ticks, each sent with the text it came from', async () => {
    const calls = serve({
      '/api/contracts/c1': contract(),
      '/api/standards/s1': standard,
      'POST /api/contracts/c1/notes/proposals': {
        proposals: [
          {
            field: 'selling_company_name',
            value: 'Bayside Concrete Co.',
            source: 'Bayside Concrete Co. for the X project.',
            current: null,
          },
          {
            field: 'effective_date',
            value: '2026-06-22',
            source: 'Effective: June 22, 2026.',
            current: null,
          },
        ],
      },
    });
    const { w } = await mountPage(DealPage);
    await w.get('[data-test=notes-open]').trigger('click');
    await w
      .get('[data-test=notes-text]')
      .setValue('Bayside Concrete Co. for the X project. Effective: June 22, 2026.');
    await w.get('[data-test=notes-find]').trigger('click');
    await flushPromises();

    expect(w.findAll('[data-test=notes-proposal]')).toHaveLength(2);
    expect(w.text()).toContain('from “Effective: June 22, 2026.”');
    expect((w.get('[data-test=notes-tick-effective_date]').element as HTMLInputElement).checked).toBe(false);
    expect(w.get('[data-test=notes-use]').attributes('disabled')).toBeDefined();
    expect(calls.filter(([m]) => m === 'PUT')).toEqual([]);

    await w.get('[data-test=notes-tick-selling_company_name]').setValue(true);
    await w.get('[data-test=notes-use]').trigger('click');
    await flushPromises();

    expect(calls.filter(([m]) => m === 'PUT')).toEqual([
      [
        'PUT',
        '/api/contracts/c1/values',
        {
          values: [
            {
              field: 'selling_company_name',
              value: 'Bayside Concrete Co.',
              origin: 'from_notes',
              sourceText: 'Bayside Concrete Co. for the X project.',
            },
          ],
        },
      ],
    ]);
  });

  it('should preview this contract with blank labels and never the baseline company values', async () => {
    const palmetto = {
      id: 's1',
      decisions: [{ termId: 't1', classification: 'per_deal', field: 'selling_company_name' }],
      terms: [
        {
          id: 't1',
          baselineValue: 'Palmetto Drywall & Framing Co.',
          places: [{ where: 'body', form: 'as_is' }],
        },
      ],
    } as unknown as StandardView;
    serve({ '/api/contracts/c1': contract(), '/api/standards/s1': palmetto });
    const { w } = await mountPage(DealPage);

    const viewer = w.findComponent({ name: 'DocumentViewer' });
    expect(viewer.props('url')).toBe('/api/contracts/c1/draft?v=0');
    const layers = viewer.props('layers') as Array<{ id: string; values: string[]; className: string }>;
    expect(JSON.stringify(layers)).not.toContain('Palmetto');
    expect(layers).toContainEqual({
      id: 'selling_company_name',
      values: ['[Subcontractor Name]'],
      className: 'cc-empty',
    });
  });

  it('should leave the Effective Date empty and offer Today, which fills it only when clicked', async () => {
    const calls = serve({ '/api/contracts/c1': contract(), '/api/standards/s1': standard });
    const { w } = await mountPage(DealPage);
    await w
      .findAll('[data-test=section]')
      .find((s) => s.text() === 'Dates')!
      .trigger('click');
    expect((w.get('[data-test=date-effective_date]').element as HTMLInputElement).value).toBe('');
    await w.get('[data-test=today]').trigger('click');
    await flushPromises();
    expect(calls).toContainEqual([
      'PUT',
      '/api/contracts/c1/values',
      { values: [{ field: 'effective_date', value: todayIso(), origin: 'typed' }] },
    ]);
  });

  it('should preselect no retainage choice and show the standard value beside it', async () => {
    serve({ '/api/contracts/c1': contract(), '/api/standards/s1': standard });
    const { w } = await mountPage(DealPage);
    await w
      .findAll('[data-test=section]')
      .find((s) => s.text() === 'Confirm on every contract')!
      .trigger('click');
    const card = w.get('[data-test=sensitive-card]');
    expect(card.text()).toContain('Standard 10%');
    expect((w.get('[data-test=use-standard]').element as HTMLInputElement).checked).toBe(false);
    expect((w.get('[data-test=use-different]').element as HTMLInputElement).checked).toBe(false);
  });

  it('should confirm the standard value when chosen, and warn in amber when a different value is confirmed', async () => {
    const calls = serve({ '/api/contracts/c1': contract(), '/api/standards/s1': standard });
    const { w } = await mountPage(DealPage);
    await w
      .findAll('[data-test=section]')
      .find((s) => s.text() === 'Confirm on every contract')!
      .trigger('click');
    await w.get('[data-test=use-standard]').trigger('change');
    await flushPromises();
    expect(calls).toContainEqual([
      'PUT',
      '/api/contracts/c1/sensitive/retainage_percentage',
      { value: '10' },
    ]);

    serve({
      '/api/contracts/c1': contract({
        sensitive: { retainage_percentage: { value: '5', confirmedAt: 'x' } },
        readsAs: { retainage_percentage: 'five percent (5%)' },
      }),
      '/api/standards/s1': standard,
    });
    const deviating = (await mountPage(DealPage)).w;
    await deviating
      .findAll('[data-test=section]')
      .find((s) => s.text() === 'Confirm on every contract')!
      .trigger('click');
    expect((deviating.get('[data-test=use-different]').element as HTMLInputElement).checked).toBe(true);
    expect(deviating.get('[data-test=sensitive-card]').text()).toContain('Reads: five percent (5%)');
    expect(deviating.get('[data-test=sensitive-card]').text()).toContain(
      'You will acknowledge it in Review.',
    );
  });

  it('should send notices to the signer only when the box is ticked', async () => {
    const calls = serve({ '/api/contracts/c1': contract(), '/api/standards/s1': standard });
    const { w } = await mountPage(DealPage);
    await w
      .findAll('[data-test=section]')
      .find((s) => s.text() === 'Notices')!
      .trigger('click');
    expect((w.get('[data-test=notices-to-signer]').element as HTMLInputElement).checked).toBe(false);
    await w.get('[data-test=notices-to-signer]').setValue(true);
    await flushPromises();
    expect(calls).toContainEqual([
      'PUT',
      '/api/contracts/c1/values',
      { values: [{ field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' }] },
    ]);
  });

  it('should count what is still empty and link Check and generate to Review', async () => {
    serve({ '/api/contracts/c1': contract(), '/api/standards/s1': standard });
    const { w } = await mountPage(DealPage);
    expect(w.get('[data-test=left]').text()).toContain('Still empty (2)');
    expect(w.get('[data-test=check-and-generate]').attributes('href')).toBe('/review/c1');
  });

  it('should ask before changing a Ready contract, and go back to Ready when kept', async () => {
    serve({ '/api/contracts/c1': contract({ state: 'ready', findings: [] }), '/api/standards/s1': standard });
    const { w, router } = await mountPage(DealPage);
    expect(w.text()).toContain('Changing a value returns this contract to Draft.');
    expect(w.find('[data-test=check-and-generate]').exists()).toBe(false);
    await w.get('[data-test=dialog-cancel]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('ready');
  });
});

describe('Ready', () => {
  const review = {
    id: 'c1',
    state: 'ready',
    fileCheck: { ran: true, passed: true, levels: { textual: true }, leftovers: [], problems: [] },
    legalWording: {
      statement: 's',
      by: 'Demonstration user (no login)',
      at: '2026-12-10T10:00:00Z',
      baselineFileName: 'a.docx',
    },
    fileName: 'Subcontract X - Y.docx',
    readyAt: '2026-12-10T12:00:00Z',
  } as unknown as Review;

  it('should offer the download of the current file and ask before a change', async () => {
    serve({ '/api/contracts/c1/review': review });
    const { w, router } = await mountPage(ReadyPage);
    expect(w.get('[data-test=download]').attributes('href')).toBe('/api/contracts/c1/file');
    expect(w.get('[data-test=file-name]').text()).toBe('Subcontract X - Y.docx');
    await w.get('[data-test=change-value]').trigger('click');
    await w.get('[data-test=dialog-confirm]').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('deal');
    expect(router.currentRoute.value.query.change).toBe('1');
  });

  const message = {
    to: { name: 'Luis Ferreira', email: 'luis.ferreira@bayside-concrete-co.example', fictional: true },
    subject: 'Subcontract X for signature',
    body: 'Hello Luis Ferreira',
    attachment: { fileId: 'f1', fileName: 'Subcontract X - Y.docx' },
  };

  it('should send only after she confirms the fictional recipient, message and attachment (N2)', async () => {
    const calls = serve({
      '/api/contracts/c1/review': review,
      '/api/contracts/c1/delivery': { draft: message, delivery: null },
    });
    const { w } = await mountPage(ReadyPage);
    await w.get('[data-test=send]').trigger('click');

    const dialog = w.get('[data-test=send-dialog]');
    expect(dialog.get('[data-test=send-to]').text()).toContain('luis.ferreira@bayside-concrete-co.example');
    expect(dialog.get('[data-test=send-to]').text()).toContain('Fictional');
    expect(dialog.get('[data-test=send-attachment]').text()).toBe('Subcontract X - Y.docx');
    expect(dialog.text()).toContain('No email leaves this computer');
    expect(calls.filter(([m]) => m === 'POST')).toEqual([]);

    await dialog.get('[data-test=send-confirm]').trigger('click');
    await flushPromises();
    expect(calls.filter(([m]) => m === 'POST')).toEqual([
      ['POST', '/api/contracts/c1/send', { confirmed: true }],
    ]);
  });

  it('should show Simulated sent, the recorded delivery and keep the download, with no way to change it', async () => {
    serve({
      '/api/contracts/c1/review': { ...review, state: 'simulated_sent' },
      '/api/contracts/c1/delivery': {
        draft: null,
        delivery: {
          id: 'd1',
          message,
          attempts: [{ at: '2026-12-10T15:00:00Z', outcome: 'delivered', detail: 'outbox' }],
        },
      },
    });
    const { w } = await mountPage(ReadyPage);
    expect(w.get('[data-test=state-badge]').text()).toBe('Simulated sent');
    expect(w.get('[data-test=delivery-record]').text()).toContain('Luis Ferreira (fictional)');
    expect(w.get('[data-test=delivery-record]').text()).toContain('delivered');
    expect(w.find('[data-test=change-value]').exists()).toBe(false);
    expect(w.find('[data-test=send]').exists()).toBe(false);
    expect(w.get('[data-test=download]').attributes('href')).toBe('/api/contracts/c1/file');
  });
});

describe('Fill in the deal while a save is in flight', () => {
  it('should keep what she types in the next field while the previous one saves, without disabling the form', async () => {
    const fields = contract().fields.slice(0, 1).concat({
      field: 'selling_company_license_number',
      label: 'Subcontractor License Number',
      type: 'text',
      computed: false,
      sensitive: false,
      standardValue: null,
    });
    let release: () => void = () => undefined;
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        calls.push(`${method} ${url}`);
        if (method === 'PUT') await new Promise<void>((r) => (release = r));
        const body = url === '/api/standards/s1' ? standard : contract({ fields });
        return { ok: true, status: 200, json: async () => (method === 'GET' ? body : {}) };
      }),
    );
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['deal', 'review', 'ready'].map((name) => ({
        path: `/${name}/:id?`,
        name,
        component: { template: '<div/>' },
      })),
    });
    const w = mount(DealPage, {
      props: { id: 'c1' },
      attachTo: document.body,
      global: { plugins: [router], stubs: { DocumentViewer: true } },
    });
    await flushPromises();
    const name = w.get('#field-selling_company_name');
    const license = w.get('#field-selling_company_license_number');
    await name.setValue('Bayside Concrete Co.');
    await name.trigger('blur');
    (license.element as HTMLInputElement).focus();
    expect(w.get('fieldset').attributes('disabled')).toBeUndefined();
    await license.setValue('CGC15');
    release();
    await flushPromises();
    expect(calls).toContain('PUT /api/contracts/c1/values');
    expect((license.element as HTMLInputElement).value).toBe('CGC15');
    w.unmount();
  });
});
