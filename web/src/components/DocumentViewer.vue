<script setup lang="ts">
// A Word file in SuperDoc's viewing mode, with highlight layers over its body text (ADR 0003).
// Layers use the documented superdoc.ui.decorations API (docs.superdoc.dev/editor/custom-ui/review-highlights).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import 'superdoc/style.css';
import { toVisualTargets, type SelectionTarget } from './highlight-targets';

export interface HighlightLayer {
  /** Emitted back on click, e.g. a field or term id. */
  readonly id: string;
  readonly values: readonly string[];
  readonly className: 'cc-blank' | 'cc-empty' | 'cc-deviation' | 'cc-sensitive';
}

const props = defineProps<{ url: string; layers: readonly HighlightLayer[] }>();
const emit = defineEmits<{ select: [id: string] }>();
const host = ref<HTMLElement | null>(null);
const ready = ref(false);
const failed = ref(false);
const painted = ref(0);
// The SuperDoc instance has no exported type we rely on; we only call its documented API.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let instance: any = null;
const handles = new Map<string, { replace(t: unknown[]): void }>();
let unsubscribe: (() => void) | null = null;

/** Highlights each layer's values in the body (header, footer and title are listed beside the page). */
async function paint() {
  const doc = instance?.activeEditor?.doc;
  const decorations = instance?.ui?.decorations;
  if (!doc || !decorations) return;
  let count = 0;
  const seen = new Set<string>();
  for (const layer of props.layers) {
    const found: SelectionTarget[] = [];
    for (const pattern of [...new Set(layer.values.filter((v) => v.trim()))]) {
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
    seen.add(layer.id);
    if (!handles.has(layer.id))
      handles.set(layer.id, decorations.highlight(layer.id, { className: layer.className }));
    handles.get(layer.id)!.replace(targets);
  }
  for (const [id, h] of handles) if (!seen.has(id)) h.replace([]);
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
        unsubscribe = instance.ui.decorations.subscribe((e: { type: string; id: string }) => {
          if (e.type === 'click') emit('select', e.id);
        });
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
  () => props.layers,
  () => paint().catch(() => undefined),
  { deep: true },
);
onBeforeUnmount(() => {
  unsubscribe?.();
  instance?.destroy?.();
});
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
.cc-viewer .cc-empty {
  background: #eef0f3;
  outline: 1px dashed #9aa3af;
  cursor: pointer;
}
.cc-viewer .cc-blank {
  background: #e6f4fa;
  cursor: pointer;
}
.cc-viewer .cc-sensitive,
.cc-viewer .cc-deviation {
  background: #fbefd9;
  box-shadow: inset 0 -2px 0 #bd7b0a;
  cursor: pointer;
}
</style>
