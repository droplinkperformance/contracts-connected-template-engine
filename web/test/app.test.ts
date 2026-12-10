import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import App from '../src/App.vue';

describe('walking skeleton page', () => {
  it('generates and offers the download only when the file check passed', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'abc',
        fileName: 'x.docx',
        report: { passed: true, levels: { textual: true }, problems: [] },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(App);
    expect(wrapper.get('[data-test=generate]').attributes('disabled')).toBeDefined();

    const input = wrapper.get('[data-test=file]').element as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'a.docx')] });
    await wrapper.get('[data-test=file]').trigger('change');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/skeleton/generate',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(wrapper.get('[data-test=report]').text()).toContain('File check: Passed');
    expect(wrapper.get('[data-test=download]').attributes('href')).toBe('/api/skeleton/files/abc');
    vi.unstubAllGlobals();
  });
});
