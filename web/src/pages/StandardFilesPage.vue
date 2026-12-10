<script setup lang="ts">
// Standard step: Bring in files (screens.md section 5; BR-05a, BR-06, BR-07).
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError } from '../api';
import PageHeader from '../components/PageHeader.vue';
import ActionBar from '../components/ActionBar.vue';
import { link, primary, secondary } from '../components/buttons';

interface Row {
  key: number;
  name: string;
  status: 'reading' | 'ready' | 'error';
  fileId: string | null;
  error: string | null;
}

const router = useRouter();
const rows = ref<Row[]>([]);
const baseline = ref<string | null>(null);
const dragging = ref(false);
const busy = ref(false);
const failure = ref<string | null>(null);
const showInfo = ref(false);
let next = 0;

const ready = computed(() => rows.value.filter((r) => r.status === 'ready'));
const reading = computed(() => rows.value.some((r) => r.status === 'reading'));
const canFind = computed(() => ready.value.length >= 2 && !!baseline.value && !reading.value && !busy.value);
const leftText = computed(() => {
  if (ready.value.length < 2) return 'Add at least one more contract to compare';
  if (!baseline.value) return 'Choose the file to use as baseline';
  return `${ready.value.length} files ready`;
});

async function add(files: FileList | null) {
  for (const file of Array.from(files ?? [])) {
    const row: Row = { key: next++, name: file.name, status: 'reading', fileId: null, error: null };
    rows.value.push(row);
    const r = rows.value[rows.value.length - 1]!;
    try {
      const res = await api.upload<{ files: Array<{ fileId: string; fileName: string }> }>('/api/files', [
        file,
      ]);
      r.fileId = res.files[0]!.fileId;
      r.status = 'ready';
    } catch (e) {
      r.status = 'error';
      r.error = e instanceof ApiError ? e.message : 'This file could not be read.';
    }
  }
}

function remove(row: Row) {
  rows.value = rows.value.filter((r) => r.key !== row.key);
  if (row.fileId === baseline.value) baseline.value = null;
}

async function findBlanks() {
  busy.value = true;
  failure.value = null;
  try {
    const { standardId } = await api.post<{ standardId: string }>('/api/standards', {
      fileIds: ready.value.map((r) => r.fileId),
      baselineFileId: baseline.value,
    });
    await router.push({ name: 'standard-blanks', params: { id: standardId } });
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'The files could not be compared. Try again in a moment.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="pb-28">
    <PageHeader
      crumb="Your standard · Bring in files · Review the blanks · Approve"
      title="Bring in your past subcontracts"
    >
      <div class="relative">
        <button
          type="button"
          :class="[link, 'text-[13px]']"
          :aria-expanded="showInfo"
          @click="showInfo = !showInfo"
        >
          ⓘ How your files are used
        </button>
        <div
          v-if="showInfo"
          class="absolute right-0 top-full z-20 mt-2 w-[360px] rounded-xl border border-line bg-white p-4 text-[13px] shadow-lg"
        >
          <p>
            The baseline is the contract your standard is made from. Other files are only compared; their
            wording is never used.
          </p>
          <p class="mt-2 text-mu">
            Blanks are found where your files differ. Wording that is the same in every file is treated as
            fixed.
          </p>
        </div>
      </div>
    </PageHeader>

    <main class="mx-auto max-w-[760px] px-6 py-8">
      <label
        class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed bg-white px-6 py-12 text-center transition-colors duration-200 ease-brand"
        :class="dragging ? 'border-blue bg-pale' : 'border-line2 hover:border-blue'"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="
          dragging = false;
          add($event.dataTransfer?.files ?? null);
        "
      >
        <span class="text-[16px] font-semibold">Drop two or more Word subcontracts here</span>
        <span class="text-[13px] text-mu">or click to choose files (.docx)</span>
        <input
          type="file"
          multiple
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          class="sr-only"
          data-test="file-input"
          @change="add(($event.target as HTMLInputElement).files)"
        />
      </label>

      <ul v-if="rows.length" class="mt-6 rounded-xl border border-line bg-white">
        <li
          v-for="r in rows"
          :key="r.key"
          class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
          data-test="file-row"
        >
          <span
            class="h-2 w-2 shrink-0 rounded-full"
            :class="
              r.status === 'ready' ? 'bg-green' : r.status === 'error' ? 'bg-red' : 'animate-pulse bg-mu2'
            "
          />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-mono text-[12px]">{{ r.name }}</span>
            <span v-if="r.status === 'reading'" class="text-[12px] text-mu">Reading…</span>
            <span v-if="r.error" class="text-[12px] text-red">{{ r.error }}</span>
          </span>
          <label v-if="r.status === 'ready'" class="flex items-center gap-2 text-[13px]">
            <input
              v-model="baseline"
              type="radio"
              name="baseline"
              :value="r.fileId"
              class="h-4 w-4 accent-blue"
              data-test="baseline"
            />
            Use as baseline
          </label>
          <button
            type="button"
            class="text-[13px] text-mu hover:text-ink"
            :aria-label="`Remove ${r.name}`"
            @click="remove(r)"
          >
            Remove
          </button>
        </li>
      </ul>
      <p v-if="failure" role="alert" class="mt-4 rounded-xl border border-red/40 bg-white px-4 py-3">
        {{ failure }}
      </p>
    </main>

    <ActionBar>
      <template #left>
        <span class="h-2 w-2 rounded-full" :class="canFind ? 'bg-green' : 'bg-amber'" />{{ leftText }}
      </template>
      <RouterLink to="/" :class="secondary">Cancel</RouterLink>
      <button type="button" :class="primary" :disabled="!canFind" data-test="find-blanks" @click="findBlanks">
        {{ busy ? 'Comparing your files…' : 'Find the blanks' }}
      </button>
    </ActionBar>
  </div>
</template>
