<script setup lang="ts">
// TEMPORARY walking-skeleton page (plan 0004, slice 1). Replaced by the real screens from slice 6.
import { computed, ref } from 'vue';

interface Report {
  passed: boolean;
  levels: Record<string, boolean>;
  problems: string[];
}

const file = ref<File | null>(null);
const from = ref('');
const to = ref('');
const title = ref('');
const result = ref<{ id: string | null; fileName: string; report: Report } | null>(null);
const error = ref<string | null>(null);
const busy = ref(false);

const canGenerate = computed(() => file.value !== null && !busy.value);

function onFile(e: Event) {
  file.value = (e.target as HTMLInputElement).files?.[0] ?? null;
}

async function generate() {
  if (!file.value) return;
  busy.value = true;
  error.value = null;
  result.value = null;
  const form = new FormData();
  form.append('replacements', JSON.stringify(from.value ? [{ from: from.value, to: to.value }] : []));
  form.append('title', title.value);
  form.append('file', file.value);
  try {
    const res = await fetch('/api/skeleton/generate', { method: 'POST', body: form });
    const body = await res.json();
    if (!res.ok) error.value = `${body.title} (reference ${body.correlationId})`;
    else result.value = body;
  } catch {
    error.value = 'Something went wrong on our side; nothing you entered was lost.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="mx-auto max-w-2xl p-8 font-sans">
    <h1 class="text-2xl font-bold">Walking skeleton</h1>
    <form class="mt-6 grid gap-3" @submit.prevent="generate">
      <label class="grid gap-1">
        <span class="font-mono text-[11px] uppercase tracking-wider text-mu">Word file</span>
        <input type="file" accept=".docx" data-test="file" @change="onFile" />
      </label>
      <label class="grid gap-1">
        <span class="font-mono text-[11px] uppercase tracking-wider text-mu">Replace</span>
        <input v-model="from" class="rounded-md border border-line2 bg-white px-3 py-2" data-test="from" />
      </label>
      <label class="grid gap-1">
        <span class="font-mono text-[11px] uppercase tracking-wider text-mu">With</span>
        <input v-model="to" class="rounded-md border border-line2 bg-white px-3 py-2" data-test="to" />
      </label>
      <label class="grid gap-1">
        <span class="font-mono text-[11px] uppercase tracking-wider text-mu">Document title</span>
        <input v-model="title" class="rounded-md border border-line2 bg-white px-3 py-2" data-test="title" />
      </label>
      <button
        type="submit"
        :disabled="!canGenerate"
        class="rounded-md bg-blue px-4 py-2 font-semibold text-white hover:bg-deep disabled:opacity-50"
        data-test="generate"
      >
        Generate
      </button>
    </form>
    <p v-if="error" class="mt-4 text-red" role="alert">{{ error }}</p>
    <section v-if="result" class="mt-6 rounded-xl border border-line bg-white p-4" data-test="report">
      <p class="font-semibold">File check: {{ result.report.passed ? 'Passed' : 'Failed' }}</p>
      <ul class="mt-2 text-sm">
        <li v-for="(passed, level) in result.report.levels" :key="level">
          {{ level }}: {{ passed ? 'ok' : 'failed' }}
        </li>
      </ul>
      <ul v-if="result.report.problems.length" class="mt-2 text-sm text-red">
        <li v-for="p in result.report.problems" :key="p">{{ p }}</li>
      </ul>
      <a
        v-if="result.id"
        :href="`/api/skeleton/files/${result.id}`"
        class="mt-3 inline-block font-semibold text-blue"
        data-test="download"
        >Download {{ result.fileName }}</a
      >
    </section>
  </main>
</template>
