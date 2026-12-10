<script setup lang="ts">
defineProps<{ state: 'draft' | 'ready' }>();
</script>

<template>
  <span
    class="inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-[12px]"
    :class="state === 'ready' ? 'border-green/40 bg-green/10 text-green' : 'border-line2 bg-white text-ink'"
    data-test="state-badge"
  >
    <span class="h-2 w-2 rounded-full" :class="state === 'ready' ? 'bg-green' : 'bg-ink'" />
    {{ state === 'ready' ? 'Ready' : 'Draft' }}
  </span>
</template>
