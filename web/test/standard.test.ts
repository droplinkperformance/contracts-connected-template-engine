import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import StandardBlanksPage from '../src/pages/StandardBlanksPage.vue';
import StandardApprovePage from '../src/pages/StandardApprovePage.vue';
import AppShell from '../src/components/AppShell.vue';
import type { Decision, StandardTerm, StandardView } from '../src/api';

const term = (id: string, kind: StandardTerm['kind'], field: string | null, value: string): StandardTerm => ({
  id,
  kind,
  field,
  label: id,
  baselineValue: value,
  valuesByFile: [
    { fileName: 'a.docx', value },
    { fileName: 'b.docx', value: `${value}x` },
  ],
  suggestion: null,
  places: [{ where: 'body', paragraph: 1, form: 'as_is' }],
  reason: null,
});

const view = (decisions: Decision[], status: StandardView['status'] = 'draft'): StandardView => ({
  id: 's1',
  status,
  files: [
    { fileId: 'f1', fileName: 'a.docx' },
    { fileId: 'f2', fileName: 'b.docx' },
  ],
  baselineFileId: 'f1',
  terms: [
    term('retainage_percentage', 'sensitive_candidate', 'retainage_percentage', '5'),
    term('selling_company_notice_recipient', 'uncertain', 'selling_company_notice_recipient', 'Angela'),
    term('project_name', 'clear', 'project_name', 'Lakewood'),
    term('signature_date', 'signature_date', null, '05/11/2026'),
  ],
  inTitle: null,
  limits: ['Only differences between files are found.'],
  decisions,
  approval: null,
  catalog: [
    { code: 'retainage_percentage', label: 'Retainage', canConfirmEveryContract: true },
    {
      code: 'selling_company_notice_recipient',
      label: 'Subcontractor Notice Recipient',
      canConfirmEveryContract: false,
    },
    { code: 'project_name', label: 'Project Name', canConfirmEveryContract: false },
  ],
  wordingStatement:
    'The baseline holds wording previously approved for my company. Contracts Connected does not approve legal wording.',
});

const RETAINAGE: Decision = {
  termId: 'retainage_percentage',
  classification: 'sensitive',
  field: 'retainage_percentage',
  standardValue: '10',
};
const NOTICE: Decision = {
  termId: 'selling_company_notice_recipient',
  classification: 'blank',
  field: 'selling_company_notice_recipient',
  standardValue: null,
};
const CLEAR: Decision = {
  termId: 'project_name',
  classification: 'blank',
  field: 'project_name',
  standardValue: null,
};

function serve(body: StandardView) {
  const calls: Array<[string, string, unknown]> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push([init?.method ?? 'GET', url, init?.body ? JSON.parse(String(init.body)) : undefined]);
      return { ok: true, status: 200, json: async () => ((init?.method ?? 'GET') === 'GET' ? body : {}) };
    }),
  );
  return calls;
}

async function mountPage(component: typeof StandardBlanksPage | typeof StandardApprovePage) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', name: 'any', component: { template: '<div/>' } }].concat(
      ['standard-files', 'standard-blanks', 'standard-approve', 'deal'].map((name) => ({
        path: `/${name}/:id?`,
        name,
        component: { template: '<div/>' },
      })),
    ),
  });
  const w = mount(component, {
    props: { id: 's1' },
    global: { plugins: [router], stubs: { DocumentViewer: true } },
  });
  await flushPromises();
  return w;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Review the blanks', () => {
  it('should show one decision card at a time as "1 of 2" and keep Approve all and Continue closed', async () => {
    serve(view([]));
    const w = await mountPage(StandardBlanksPage);
    expect(w.findAll('[data-test=decision-card]')).toHaveLength(1);
    expect(w.get('[data-test=card-count]').text()).toBe('1 of 2');
    expect(w.get('[data-test=approve-all]').attributes('disabled')).toBeDefined();
    expect(w.get('[data-test=continue]').attributes('disabled')).toBeDefined();
    expect(w.get('[data-test=left]').text()).toContain('2 decisions left');
  });

  it('should offer "confirm on every contract" only for a field that allows it, and send the decision', async () => {
    const calls = serve(view([]));
    const w = await mountPage(StandardBlanksPage);
    expect(w.find('[data-test=choose-sensitive]').exists()).toBe(true);
    await w.get('[data-test=choose-sensitive]').trigger('change');
    await flushPromises();
    expect(calls).toContainEqual([
      'POST',
      '/api/standards/s1/decisions',
      { termId: 'retainage_percentage', classification: 'sensitive', field: 'retainage_percentage' },
    ]);
  });

  it('should leave the standard value empty with the most common value only as a suggestion', async () => {
    const v = view([{ ...RETAINAGE, standardValue: null }]);
    v.terms[0] = { ...v.terms[0]!, suggestion: { value: 'ten percent (10%)', count: 2, of: 3 } };
    serve(v);
    const w = await mountPage(StandardBlanksPage);
    expect((w.get('[data-test=standard-value]').element as HTMLInputElement).value).toBe('');
    expect(w.text()).toContain('Most common in your files: 10% (2 of 3)');
    expect(w.get('[data-test=set-standard-value]').attributes('disabled')).toBeDefined();
  });

  it('should enable Approve all once every card is decided, and Continue once the clear matches are approved', async () => {
    serve(view([RETAINAGE, NOTICE]));
    const w = await mountPage(StandardBlanksPage);
    expect(w.get('[data-test=approve-all]').attributes('disabled')).toBeUndefined();
    expect(w.get('[data-test=continue]').attributes('disabled')).toBeDefined();

    serve(view([RETAINAGE, NOTICE, CLEAR]));
    const done = await mountPage(StandardBlanksPage);
    expect(done.find('[data-test=approve-all]').exists()).toBe(false);
    expect(done.get('[data-test=continue]').attributes('disabled')).toBeUndefined();
  });
});

describe('Approve the standard', () => {
  it('should keep Approve disabled until the wording statement is confirmed, which starts unticked', async () => {
    const calls = serve(view([RETAINAGE, NOTICE, CLEAR]));
    const w = await mountPage(StandardApprovePage);
    expect(w.text()).toContain('Contracts Connected does not approve legal wording.');
    expect(w.get('[data-test=blank-count]').text()).toBe('3');
    expect((w.get('[data-test=wording-confirmed]').element as HTMLInputElement).checked).toBe(false);
    expect(w.get('[data-test=approve]').attributes('disabled')).toBeDefined();
    await w.get('[data-test=wording-confirmed]').setValue(true);
    await w.get('[data-test=approve]').trigger('click');
    await flushPromises();
    expect(calls).toContainEqual(['POST', '/api/standards/s1/approval', { wordingConfirmed: true }]);
  });

  it('should say what is missing while a blank is still open', async () => {
    serve(view([RETAINAGE]));
    const w = await mountPage(StandardApprovePage);
    expect(w.get('[data-test=left]').text()).toContain('Decide every blank');
  });
});

describe('Stepper', () => {
  async function shellOnApprove(body: StandardView) {
    serve(body);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/approve', component: { template: '<div/>' }, meta: { step: 'standard' } },
        ...['home', 'standard-files', 'standard-blanks', 'standard-approve', 'deal'].map((name) => ({
          path: `/${name}/:id?`,
          name,
          component: { template: '<div/>' },
        })),
      ],
    });
    await router.push('/approve');
    const w = mount(
      { render: () => h(AppShell, null, { default: () => h(StandardApprovePage, { id: 's1' }) }) },
      {
        global: { plugins: [router], stubs: { DocumentViewer: true } },
      },
    );
    await flushPromises();
    return w
      .findAll('[data-test=step]')
      .map((s) => ({ text: s.text(), done: s.attributes('data-done') === 'true' }));
  }

  it('should show Standard as done on the approved standard page', async () => {
    const steps = await shellOnApprove({
      ...view([RETAINAGE, NOTICE, CLEAR], 'approved'),
      approval: {
        approvedBy: 'Demonstration user (no login)',
        approvedAt: '2026-12-10T10:00:00Z',
        wordingStatement: 'statement',
        baselineFingerprint: 'abc',
      },
    } as StandardView);
    expect(steps[0]).toEqual({ text: '✓ Standard', done: true });
    expect(steps[1]!.done).toBe(false);
  });

  it('should keep Standard as the current step, not done, while the standard is not approved', async () => {
    const steps = await shellOnApprove(view([RETAINAGE, NOTICE, CLEAR]));
    expect(steps[0]).toEqual({ text: '1 Standard', done: false });
  });
});
