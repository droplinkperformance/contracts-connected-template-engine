<script setup lang="ts">
// "Also in N places": header, footer and title occurrences, listed beside the page (they are not highlighted in it).
import { ref } from 'vue';
import { mono } from './buttons';

defineProps<{ items: ReadonlyArray<{ where: string; value: string; label?: string }> }>();
const open = ref(false);
</script>

<template>
  <div v-if="items.length" class="mb-3 flex justify-center">
    <div class="relative">
      <button
        type="button"
        class="flex items-center gap-2 rounded-full border border-line2 bg-white px-3 py-1 text-[13px]"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="h-2 w-2 rounded-full bg-blue" />Also in {{ items.length }} places
        <span class="text-mu2">▾</span>
      </button>
      <ul
        v-if="open"
        class="absolute left-1/2 top-full z-20 mt-2 grid w-[440px] -translate-x-1/2 gap-1 rounded-xl border border-line bg-white p-3 text-[13px] shadow-lg"
      >
        <li v-for="(a, i) in items" :key="i" class="flex gap-3">
          <span :class="[mono, 'w-28 shrink-0']">{{ a.where }}</span>
          <span class="rounded bg-pale px-1">{{ a.value || '—' }}</span>
          <span v-if="a.label" class="text-mu">{{ a.label }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
