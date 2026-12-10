<script setup lang="ts">
import { STATE_LABEL, type ContractState } from '../api';

defineProps<{ state: ContractState }>();
const TONE: Record<ContractState, [string, string]> = {
  draft: ['border-line2 bg-white text-ink', 'bg-ink'],
  ready: ['border-green/40 bg-green/10 text-green', 'bg-green'],
  simulated_sent: ['border-navy/30 bg-navy/5 text-navy', 'bg-navy'],
};
</script>

<template>
  <span
    class="inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-[12px]"
    :class="TONE[state][0]"
    data-test="state-badge"
  >
    <span class="h-2 w-2 rounded-full" :class="TONE[state][1]" />
    {{ STATE_LABEL[state] }}
  </span>
</template>
