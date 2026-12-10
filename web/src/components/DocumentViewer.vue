<script setup lang="ts">
// The generated file in SuperDoc's viewing mode, with placed values highlighted in body and tables (ADR 0003).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import 'superdoc/style.css';

const props = defineProps<{ url: string; highlights: string[]; deviations: string[] }>();
const host = ref<HTMLElement | null>(null);
const ready = ref(false);
const failed = ref(false);
// The SuperDoc instance has no exported type we rely on; we only call the documented viewer API on it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let instance: any = null;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function paint() {
  try {
    const doc = instance?.activeEditor?.doc;
    const ui = instance?.ui;
    if (!doc || !ui?.decorations) return;
    for (const [id, values, className] of [
      ['cc-values', props.highlights, 'cc-blank'],
      ['cc-deviations', props.deviations, 'cc-deviation'],
    ] as const) {
      const targets = [];
      for (const v of values.filter((x) => x.trim())) {
        const r = await doc.query.match({ select: { type: 'text', pattern: new RegExp(escapeRe(v)) } });
        targets.push(...(r?.items ?? []).map((i: { target: unknown }) => i.target));
      }
      ui.decorations.highlight(id, { className }).replace(targets);
    }
  } catch {
    // Highlights are an aid; the document stays readable without them.
  }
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
        void paint();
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
  () => void paint(),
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
    <div ref="host" class="cc-viewer min-h-[900px]" />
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
