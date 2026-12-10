import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';

// Import boundaries (ADR 0002, plan 0004). Flat config does not merge rule options, so each
// (context, layer) pair gets one rule with every pattern that applies to it.
const contexts = ['standards', 'contracts', 'documents', 'delivery'];
const otherContexts = (ctx) =>
  contexts
    .filter((other) => other !== ctx)
    .map((other) => ({
      group: [`**/${other}/*/**`],
      message: `Use ${other}/index.ts, the context's public surface.`,
    }));
const layerPatterns = {
  domain: [
    {
      group: ['**/application/**', '**/infrastructure/**', '**/http/**'],
      message: 'Domain depends only on domain and shared.',
    },
    { group: ['fastify', '@fastify/*', 'node:fs', 'node:fs/*'], message: 'Domain is pure.' },
  ],
  application: [
    {
      group: ['**/infrastructure/**', '**/http/**'],
      message: 'Application depends on its domain and ports only.',
    },
    { group: ['fastify', '@fastify/*'], message: 'Application knows nothing about HTTP.' },
  ],
  infrastructure: [{ group: ['**/http/**'], message: 'Infrastructure does not depend on HTTP.' }],
  http: [
    {
      group: ['**/infrastructure/**'],
      message: 'HTTP calls handlers; wiring lives in the composition root.',
    },
  ],
};
const boundaries = contexts.flatMap((ctx) =>
  Object.entries(layerPatterns).map(([layer, patterns]) => ({
    files: [`server/src/${ctx}/${layer}/**/*.ts`],
    rules: { 'no-restricted-imports': ['error', { patterns: [...patterns, ...otherContexts(ctx)] }] },
  })),
);

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', 'spikes/**', 'data/**', 'challenge/**'] },
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  { rules: { 'vue/multi-word-component-names': 'off' } },
  ...boundaries,
);
