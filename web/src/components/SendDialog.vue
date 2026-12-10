<script setup lang="ts">
// N2 simulated send (BR-45, BR-46): Renee sees and confirms recipient, message and attachment. Nothing is sent
// until she clicks Send, and the button cannot be pressed twice while the send runs (BR-47a).
import { onMounted, ref } from 'vue';
import type { DeliveryMessage } from '../api';
import { mono, primary, secondary } from './buttons';

defineProps<{ message: DeliveryMessage; busy: boolean }>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const cancelButton = ref<HTMLButtonElement | null>(null);
onMounted(() => cancelButton.value?.focus());
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-6" @keydown.esc="emit('cancel')">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-title"
      class="w-full max-w-[560px] rounded-xl bg-white p-6 shadow-lg"
      data-test="send-dialog"
    >
      <h2 id="send-title" class="text-[18px] font-bold tracking-tight">Send this contract (simulated)</h2>
      <p class="mt-1 text-[13px] text-mu">No email leaves this computer. The recipient is fictional.</p>
      <dl class="mt-4 grid grid-cols-[110px_1fr] gap-x-3 gap-y-3 text-[13px]">
        <dt :class="mono">To</dt>
        <dd data-test="send-to">
          {{ message.to.name }} · <span class="font-mono text-[12px]">{{ message.to.email }}</span>
          <span
            class="ml-2 rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[11px] text-amber"
            >Fictional</span
          >
        </dd>
        <dt :class="mono">Subject</dt>
        <dd>{{ message.subject }}</dd>
        <dt :class="mono">Message</dt>
        <dd class="whitespace-pre-line">{{ message.body }}</dd>
        <dt :class="mono">Attached</dt>
        <dd class="font-mono text-[12px]" data-test="send-attachment">{{ message.attachment.fileName }}</dd>
      </dl>
      <div class="mt-6 flex justify-end gap-3">
        <button ref="cancelButton" type="button" :class="secondary" @click="emit('cancel')">Cancel</button>
        <button
          type="button"
          :class="primary"
          :disabled="busy"
          data-test="send-confirm"
          @click="emit('confirm')"
        >
          Send (simulated)
        </button>
      </div>
    </div>
  </div>
</template>
