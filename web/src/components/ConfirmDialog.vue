<script setup lang="ts">
// Dialog: change a Ready contract (screens.md section 5; BR-39, BR-43a; AC-M9).
import { onMounted, ref } from 'vue';
import { primary, secondary } from './buttons';

defineProps<{ title: string; text: string; confirm: string; cancel: string }>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const cancelButton = ref<HTMLButtonElement | null>(null);
onMounted(() => cancelButton.value?.focus());
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-6" @keydown.esc="emit('cancel')">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      class="w-full max-w-[460px] rounded-xl bg-white p-6 shadow-lg"
    >
      <h2 id="dialog-title" class="text-[18px] font-bold tracking-tight">{{ title }}</h2>
      <p class="mt-2 text-mu">{{ text }}</p>
      <div class="mt-6 flex justify-end gap-3">
        <button
          ref="cancelButton"
          type="button"
          :class="secondary"
          data-test="dialog-cancel"
          @click="emit('cancel')"
        >
          {{ cancel }}
        </button>
        <button type="button" :class="primary" data-test="dialog-confirm" @click="emit('confirm')">
          {{ confirm }}
        </button>
      </div>
    </div>
  </div>
</template>
