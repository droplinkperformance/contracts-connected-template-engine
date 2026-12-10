<script setup lang="ts">
// The generated file in SuperDoc's viewing mode, with placed values highlighted in body and tables (ADR 0003).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import 'superdoc/style.css';
import { toVisualTargets, type SelectionTarget } from './highlight-targets';

const props = defineProps<{ url: string; highlights: string[]; deviations: string[] }>();
const host = ref<HTMLElement | null>(null);
const ready = ref(false);
const failed = ref(false);
// The SuperDoc instance has no exported type we rely on; we only call the documented viewer API on it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let instance: any = null;

const painted = ref(0);
// One handle per layer; replace() swaps its targets (a second highlight() with the same id is not needed).
const layers = new Map<string, { replace(t: unknown[]): void }>();

/** Highlights each placed value in the body (header, footer and title are listed in the "Also in" strip). */
async function paint() {
  const doc = instance?.activeEditor?.doc;
  const decorations = instance?.ui?.decorations;
  if (!doc || !decorations) return;
  let count = 0;
  for (const [id, values, className] of [
    ['cc-values', props.highlights, 'cc-blank'],
    ['cc-deviations', props.deviations, 'cc-deviation'],
  ] as const) {
    const found: SelectionTarget[] = [];
    for (const pattern of [...new Set(values.filter((v) => v.trim()))]) {
      try {
        const r = await doc.query.match({
          select: { type: 'text', pattern, mode: 'contains', caseSensitive: true },
          require: 'any',
        });
        found.push(...(r?.items ?? []).map((i: { target: SelectionTarget }) => i.target));
      } catch {
        // A value that cannot be matched is not highlighted; the document stays readable.
      }
    }
    const targets = toVisualTargets(found);
    count += targets.length;
    if (!layers.has(id)) layers.set(id, decorations.highlight(id, { className }));
    layers.get(id)!.replace(targets);
  }
  painted.value = count;
}

onMounted(async () => {
  try {
    const { SuperDoc } = await import('superdoc');
    instance = new SuperDoc({
      selector: host.value!,
      document: props.url,
      documentMode: 'viewing',
      user: { name: 'Renee', email: 'renee@example.com' },
      onReady: () => {
        ready.value = true;
        paint().catch(() => undefined);
      },
      onException: () => {
        failed.value = true;
      },
    });
  } catch {
    failed.value = true;
  }
});
watch(
  () => [props.highlights, props.deviations],
  () => paint().catch(() => undefined),
);
onBeforeUnmount(() => instance?.destroy?.());
</script>

<template>
  <div class="relative">
    <div v-if="!ready && !failed" class="absolute inset-0 grid place-items-center" aria-busy="true">
      <div class="h-[70%] w-[80%] animate-pulse rounded-xl bg-ground2" />
    </div>
    <p v-if="failed" class="p-6 text-mu">
      The document preview could not be shown. The file itself is not affected.
    </p>
    <div ref="host" class="cc-viewer min-h-[900px]" :data-highlighted="painted" />
  </div>
</template>

<style>
.cc-viewer .cc-blank {
  background: #e6f4fa;
}
.cc-viewer .cc-deviation {
  background: #fbefd9;
  box-shadow: inset 0 -2px 0 #bd7b0a;
}
</style>
