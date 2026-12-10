<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{
  label: string;
  value: string;
  tone: 'green' | 'red' | 'neutral' | 'amber';
  startOpen?: boolean;
}>();
const open = ref(props.startOpen ?? false);
const DOT = { green: 'bg-green', red: 'bg-red', neutral: 'bg-mu2', amber: 'bg-amber' } as const;
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="flex items-center gap-2 rounded-full border border-line2 bg-white px-3 py-1.5 text-[13px] transition-colors duration-200 ease-brand hover:border-blue"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="font-mono text-[11px] uppercase tracking-wider text-mu">{{ label }}</span>
      <span class="h-2 w-2 rounded-full" :class="DOT[tone]" aria-hidden="true" />
      <span>{{ value }}</span>
      <span class="text-mu2" aria-hidden="true">{{ open ? '▴' : '▾' }}</span>
    </button>
    <div
      v-if="open"
      class="absolute left-0 top-full z-20 mt-2 w-[380px] rounded-xl border border-line bg-white p-4 shadow-lg"
    >
      <slot />
    </div>
  </div>
</template>
