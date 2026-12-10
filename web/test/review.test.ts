import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import ReviewPage from '../src/pages/ReviewPage.vue';
import type { Review } from '../src/api';

const base: Review = {
  id: 'c1',
  state: 'draft',
  findings: [
    {
      id: 'sensitive_deviation:retainage_percentage',
      check: 'sensitive_deviation',
      severity: 'warning',
      field: 'retainage_percentage',
      message: 'Retainage differs from your standard (10%).',
      acknowledged: false,
    },
  ],
  mustFix: 0,
  toAcknowledge: 1,
  canMarkReady: false,
  fileCheck: {
    ran: true,
    passed: true,
    levels: {
      textual: true,
      structural: true,
      formatting: true,
      properties: true,
      leftovers: true,
      readBack: true,
    },
    leftovers: [],
    problems: [],
  },
  legalWording: {
    statement: 's',
    by: 'Demonstration user (no login)',
    at: '2026-12-10T10:00:00Z',
    baselineFileName: 'a.docx',
  },
  placements: [],
  sensitiveTerms: [
    {
      field: 'retainage_percentage',
      label: 'Retainage',
      standardValue: '10',
      contractValue: '5',
      deviates: true,
      acknowledged: false,
    },
  ],
  acknowledgedWarnings: [],
  fileName: 'Subcontract X - Y.docx',
  documentTitle: 'Subcontract X',
  previewAvailable: false,
  aiProposed: false,
  generatedAt: '2026-12-10T10:00:00Z',
  readyAt: null,
  signatureDates: 'left empty for signing',
};

function serve(reviews: Review[]) {
  const calls: Array<[string, string]> = [];
  let i = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push([method, url]);
      const body = method === 'GET' ? reviews[Math.min(i++, reviews.length - 1)] : { contractId: 'c1' };
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  return calls;
}

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', name: 'any', component: { template: '<div/>' } }],
  });
  const wrapper = mount(ReviewPage, {
    props: { id: 'c1' },
    global: { plugins: [router], stubs: { DocumentViewer: true } },
  });
  await flushPromises();
  return wrapper;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Review screen', () => {
  it('should run check-and-generate when a Draft opens and keep Mark as Ready disabled while a warning is open', async () => {
    const calls = serve([base]);
    const w = await mountPage();
    expect(calls).toContainEqual(['POST', '/api/contracts/c1/generate']);
    expect(w.get('[data-test=counts]').text()).toContain('1 to acknowledge');
    expect(w.get('[data-test=sensitive]').text()).toContain('standard 10%');
    expect(w.get('[data-test=sensitive]').text()).toContain('this contract 5%');
    await w.get('[data-test=reviewed]').setValue(true);
    expect(w.get('[data-test=mark-ready]').attributes('disabled')).toBeDefined();
  });

  it('should send the acknowledgement for the finding the user ticks', async () => {
    const acked = {
      ...base,
      toAcknowledge: 0,
      canMarkReady: true,
      findings: [{ ...base.findings[0]!, acknowledged: true }],
    };
    const calls = serve([base, base, acked]);
    const w = await mountPage();
    await w.get('[data-test=acknowledge]').setValue(true);
    await flushPromises();
    expect(calls).toContainEqual(['POST', '/api/contracts/c1/acknowledgements']);
    expect(w.get('[data-test=counts]').text()).toContain('Nothing to fix');
  });

  it('should enable Mark as Ready only after the review box is ticked, starting unticked', async () => {
    const calls = serve([{ ...base, findings: [], toAcknowledge: 0, canMarkReady: true }]);
    const w = await mountPage();
    expect((w.get('[data-test=reviewed]').element as HTMLInputElement).checked).toBe(false);
    expect(w.get('[data-test=mark-ready]').attributes('disabled')).toBeDefined();
    await w.get('[data-test=reviewed]').setValue(true);
    expect(w.get('[data-test=mark-ready]').attributes('disabled')).toBeUndefined();
    await w.get('[data-test=mark-ready]').trigger('click');
    await flushPromises();
    expect(calls).toContainEqual(['POST', '/api/contracts/c1/ready']);
  });

  it('should not allow Mark as Ready when the file check failed', async () => {
    serve([
      {
        ...base,
        findings: [],
        toAcknowledge: 0,
        canMarkReady: false,
        fileCheck: { ...base.fileCheck, passed: false },
      },
    ]);
    const w = await mountPage();
    await w.get('[data-test=reviewed]').setValue(true);
    expect(w.get('[data-test=mark-ready]').attributes('disabled')).toBeDefined();
    expect(w.get('[data-test=left]').text()).toBe('The file check must pass');
  });
});
