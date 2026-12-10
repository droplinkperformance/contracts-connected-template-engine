<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { Step } from '../router';
import { completedStep } from '../step-progress';

const STEPS: Array<{ id: Exclude<Step, null>; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'deal', label: 'Deal' },
  { id: 'review', label: 'Review' },
  { id: 'ready', label: 'Ready' },
];
const route = useRoute();
const current = computed(() => (route.meta.step as Step) ?? null);
const index = computed(() => STEPS.findIndex((s) => s.id === current.value));
watch(
  () => route.path,
  () => {
    completedStep.value = null;
  },
  { immediate: true },
);
const isDone = (i: number) => i < index.value || (i === index.value && completedStep.value === current.value);
</script>

<template>
  <div class="min-h-screen bg-ground font-sans text-[14px] font-medium text-ink">
    <header class="sticky top-0 z-30 border-b border-line bg-white">
      <div class="mx-auto flex h-14 max-w-[1440px] items-center gap-8 px-6">
        <RouterLink to="/" class="flex items-center gap-2 font-bold tracking-tight">
          <span class="grid h-7 w-7 place-items-center rounded-md bg-navy text-[11px] text-white">CC</span>
          Contracts Connected
        </RouterLink>
        <ol v-if="current" class="flex items-center gap-1" aria-label="Steps">
          <li v-for="(s, i) in STEPS" :key="s.id" class="flex items-center gap-1">
            <span
              class="flex items-center gap-2 rounded-full px-3 py-1 text-[13px]"
              :class="isDone(i) ? 'text-ink' : i === index ? 'bg-pale text-deep' : 'text-mu2'"
              :aria-current="i === index ? 'step' : undefined"
              :data-done="isDone(i) || undefined"
              data-test="step"
            >
              <span
                class="grid h-5 w-5 place-items-center rounded-full text-[11px]"
                :class="
                  isDone(i)
                    ? 'bg-green text-white'
                    : i === index
                      ? 'bg-blue text-white'
                      : 'border border-line2'
                "
                >{{ isDone(i) ? '✓' : i + 1 }}</span
              >
              {{ s.label }}
            </span>
            <span v-if="i < STEPS.length - 1" class="h-px w-6 bg-line2" aria-hidden="true" />
          </li>
        </ol>
      </div>
    </header>
    <slot />
  </div>
</template>
