<script setup lang="ts">
// N1, BR-27b, BR-04: fixed rules read her pasted notes; every proposal shows the text it came from and is used
// only for the ones she ticks. Nothing is ticked for her.
import { computed, ref } from 'vue';
import { api, ApiError, type NoteProposal } from '../api';
import { link, secondary } from './buttons';

const props = defineProps<{
  contractId: string;
  labelOf: (field: string) => string;
  /** How a stored value reads for her (BR-02); what is saved stays the stored value. */
  readable: (field: string, value: string) => string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ use: [proposals: NoteProposal[]] }>();

const open = ref(false);
const text = ref('');
const busy = ref(false);
const failure = ref<string | null>(null);
const proposals = ref<NoteProposal[] | null>(null);
const ticked = ref<Record<string, boolean>>({});
const chosen = computed(() => (proposals.value ?? []).filter((p) => ticked.value[p.field]));

async function find() {
  busy.value = true;
  failure.value = null;
  try {
    const r = await api.post<{ proposals: NoteProposal[] }>(
      `/api/contracts/${props.contractId}/notes/proposals`,
      {
        text: text.value,
      },
    );
    proposals.value = r.proposals;
    ticked.value = {};
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'Your notes could not be read. Try again in a moment.';
  } finally {
    busy.value = false;
  }
}

function tickAll() {
  ticked.value = Object.fromEntries((proposals.value ?? []).map((p) => [p.field, true]));
}

function use() {
  emit('use', chosen.value);
  proposals.value = null;
  text.value = '';
  open.value = false;
}
</script>

<template>
  <div class="rounded-xl border border-line bg-white p-4" data-test="notes">
    <button
      v-if="!open"
      type="button"
      :class="link"
      :disabled="disabled"
      data-test="notes-open"
      @click="open = true"
    >
      Paste your deal notes
    </button>
    <template v-else>
      <label for="deal-notes" class="text-[13px] font-semibold">Paste your deal notes</label>
      <textarea
        id="deal-notes"
        v-model="text"
        rows="5"
        maxlength="5000"
        class="mt-2 w-full rounded-lg border border-line2 p-2 text-[13px]"
        data-test="notes-text"
      />
      <div class="mt-2 flex gap-2">
        <button
          type="button"
          :class="secondary"
          :disabled="busy || !text.trim()"
          data-test="notes-find"
          @click="find"
        >
          Find values
        </button>
        <button type="button" :class="link" @click="open = false">Close</button>
      </div>
      <p v-if="failure" class="mt-2 text-[13px] text-red" role="alert">{{ failure }}</p>

      <template v-if="proposals">
        <p v-if="!proposals.length" class="mt-3 text-[13px] text-mu" data-test="notes-none">
          No values found. Blanks stay as they are.
        </p>
        <template v-else>
          <ul class="mt-3 grid gap-2">
            <li v-for="p in proposals" :key="p.field" class="text-[13px]" data-test="notes-proposal">
              <label class="flex items-start gap-2">
                <input
                  v-model="ticked[p.field]"
                  type="checkbox"
                  class="mt-1"
                  :data-test="`notes-tick-${p.field}`"
                />
                <span>
                  <span class="text-mu">{{ labelOf(p.field) }}:</span> {{ readable(p.field, p.value) }}
                  <span v-if="p.current" class="text-mu"> (replaces {{ readable(p.field, p.current) }})</span>
                  <span class="block text-[12px] text-mu">from “{{ p.source }}”</span>
                </span>
              </label>
            </li>
          </ul>
          <div class="mt-3 flex items-center gap-3">
            <button
              type="button"
              :class="secondary"
              :disabled="!chosen.length"
              data-test="notes-use"
              @click="use"
            >
              Use {{ chosen.length }} selected
            </button>
            <button type="button" :class="link" data-test="notes-tick-all" @click="tickAll">Tick all</button>
          </div>
        </template>
      </template>
    </template>
  </div>
</template>
