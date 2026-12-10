<script setup lang="ts">
// Merged Review screen: checks + summary of changes + final confirmation (docs/design/screens.md section 4).
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError, shortDate, type Finding, type Review } from '../api';
import StatusChip from '../components/StatusChip.vue';
import DocumentViewer from '../components/DocumentViewer.vue';

const props = defineProps<{ id: string }>();
const router = useRouter();

const review = ref<Review | null>(null);
const loading = ref(true);
const failure = ref<{ message: string; ref: string | null } | null>(null);
const reviewed = ref(false); // starts unchecked every time the screen opens (BR-42)
const busy = ref(false);
const alsoOpen = ref(false);

const LEVELS: Array<[string, string]> = [
  ['textual', 'Wording outside the blanks unchanged'],
  ['structural', 'Structure unchanged'],
  ['formatting', 'Formatting kept from your standard'],
  ['properties', 'Document title holds this contract’s values'],
  ['leftovers', 'No old values from your files (every part, document properties, file name)'],
];
const ORIGIN: Record<string, string> = {
  typed: 'typed by you',
  reused_from_file: 'reused from',
  computed: 'worked out from the amount',
  same_as_signer: 'same as the signer, confirmed by you',
  confirmed: 'confirmed by you',
  from_notes: 'from your notes, confirmed by you',
};

const problems = computed(() => {
  const order = { error: 0, warning: 1, info: 2 } as const;
  return [...(review.value?.findings ?? [])].sort((a, b) => order[a.severity] - order[b.severity]);
});
const alsoIn = computed(() =>
  (review.value?.placements ?? []).flatMap((p) => [
    ...p.places.filter((pl) => pl.where !== 'body').map((pl) => ({ where: pl.where, p, form: pl.form })),
    ...(p.inTitle ? [{ where: 'document title', p, form: 'as_is' }] : []),
  ]),
);
const bodyValues = computed(() =>
  (review.value?.placements ?? [])
    .filter((p) => !review.value?.sensitiveTerms.some((s) => s.field === p.field && s.deviates))
    .flatMap((p) =>
      p.places.some((pl) => pl.form === 'capitals') ? [p.value, p.value.toUpperCase()] : [p.value],
    ),
);
const deviationValues = computed(() =>
  (review.value?.placements ?? [])
    .filter((p) => review.value?.sensitiveTerms.some((s) => s.field === p.field && s.deviates))
    .map((p) => p.value),
);
const canConfirm = computed(() => !!review.value?.canMarkReady && reviewed.value && !busy.value);
const leftText = computed(() => {
  const r = review.value;
  if (!r) return '';
  if (r.state === 'ready') return 'This contract is Ready.';
  if (r.mustFix) return `${r.mustFix} must fix`;
  if (r.toAcknowledge) return `${r.toAcknowledge} to acknowledge`;
  if (!r.fileCheck.passed) return 'The file check must pass';
  return reviewed.value ? 'Ready to confirm' : 'Tick the box to confirm your review';
});

function showError(e: unknown) {
  failure.value =
    e instanceof ApiError && e.status < 500
      ? { message: e.message, ref: e.correlationId }
      : {
          message: 'Something went wrong on our side; nothing you entered was lost.',
          ref: e instanceof ApiError ? e.correlationId : null,
        };
}

async function load(generate: boolean) {
  loading.value = true;
  failure.value = null;
  try {
    if (generate) await api.post(`/api/contracts/${props.id}/generate`);
    review.value = await api.get<Review>(`/api/contracts/${props.id}/review`);
  } catch (e) {
    showError(e);
  } finally {
    loading.value = false;
  }
}

async function acknowledge(f: Finding) {
  busy.value = true;
  try {
    await api.post(`/api/contracts/${props.id}/acknowledgements`, { findingId: f.id });
    review.value = await api.get<Review>(`/api/contracts/${props.id}/review`);
  } catch (e) {
    showError(e);
  } finally {
    busy.value = false;
  }
}

async function markReady() {
  busy.value = true;
  try {
    await api.post(`/api/contracts/${props.id}/ready`, { reviewed: reviewed.value });
    review.value = await api.get<Review>(`/api/contracts/${props.id}/review`);
    await router.push({ name: 'ready', params: { id: props.id } }).catch(() => undefined);
  } catch (e) {
    showError(e);
  } finally {
    busy.value = false;
  }
}

const goToBlank = (field: string | null) =>
  router
    .push({ name: 'deal', params: { id: props.id }, query: field ? { field } : {} })
    .catch(() => undefined);

onMounted(async () => {
  // Opening Review runs "check and generate" on the server unless the contract is already Ready.
  await load(false);
  if (review.value?.state === 'draft') await load(true);
});
</script>

<template>
  <div class="pb-28">
    <!-- Status bar -->
    <div class="sticky top-14 z-20 border-b border-line bg-ground/95 backdrop-blur">
      <div class="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-6 py-3">
        <span
          v-if="review"
          class="flex items-center gap-2 rounded-full px-3 py-1 text-[13px]"
          :class="review.state === 'ready' ? 'bg-green/10 text-green' : 'bg-ink/5 text-ink'"
          data-test="state"
        >
          <span class="h-2 w-2 rounded-full" :class="review.state === 'ready' ? 'bg-green' : 'bg-mu2'" />
          {{ review.state === 'ready' ? 'Ready' : 'Draft' }}
        </span>
        <span v-if="review && !loading" class="flex items-center gap-3 text-[13px]" data-test="counts">
          <template v-if="review.mustFix || review.toAcknowledge">
            <span v-if="review.mustFix" class="flex items-center gap-1.5"
              ><span class="h-2 w-2 rounded-full bg-red" />{{ review.mustFix }} must fix</span
            >
            <span v-if="review.toAcknowledge" class="flex items-center gap-1.5"
              ><span class="h-2 w-2 rounded-full bg-amber" />{{ review.toAcknowledge }} to acknowledge</span
            >
          </template>
          <span v-else class="flex items-center gap-1.5 text-green"
            ><span class="h-2 w-2 rounded-full bg-green" />Nothing to fix</span
          >
        </span>
        <span class="mx-1 h-5 w-px bg-line2" aria-hidden="true" />
        <template v-if="review && !loading">
          <StatusChip
            label="File check"
            :value="!review.fileCheck.ran ? 'Not run' : review.fileCheck.passed ? 'Passed' : 'Failed'"
            :tone="!review.fileCheck.ran ? 'neutral' : review.fileCheck.passed ? 'green' : 'red'"
            :start-open="review.fileCheck.ran && !review.fileCheck.passed"
          >
            <ul class="grid gap-2 text-[13px]">
              <li v-for="[key, text] in LEVELS" :key="key" class="flex items-start gap-2">
                <span
                  class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  :class="
                    !review.fileCheck.levels ? 'bg-mu2' : review.fileCheck.levels[key] ? 'bg-green' : 'bg-red'
                  "
                />
                {{ text }}
              </li>
              <li class="flex items-start gap-2 text-mu">
                <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-mu2" />
                Page appearance not checked (it can differ between applications)
              </li>
            </ul>
            <p v-if="!review.fileCheck.ran" class="mt-3 text-[13px] text-mu">
              The file is generated once every Must fix is resolved.
            </p>
          </StatusChip>
          <StatusChip
            label="Legal wording"
            :value="`Your statement, ${shortDate(review.legalWording.at)}`"
            tone="neutral"
          >
            <p class="text-[13px]">
              {{ review.legalWording.by }} confirmed on {{ shortDate(review.legalWording.at) }} that
              <span class="font-mono text-[12px]">{{ review.legalWording.baselineFileName }}</span> holds
              wording previously approved for your company.
            </p>
            <p class="mt-2 text-[13px] text-mu">Contracts Connected does not approve legal wording.</p>
          </StatusChip>
        </template>
        <span
          v-if="loading"
          class="flex items-center gap-4 font-mono text-[11px] uppercase tracking-wider text-mu"
          aria-live="polite"
        >
          <span>Generating the Word file</span><span>·</span><span>Reading it back</span><span>·</span
          ><span>Running checks</span>
        </span>
      </div>
    </div>

    <div class="mx-auto max-w-[1440px] px-6">
      <div
        v-if="failure"
        role="alert"
        class="mt-4 flex items-center justify-between rounded-xl border border-red/40 bg-white px-4 py-3"
      >
        <span>
          {{ failure.message }}
          <span v-if="failure.ref" class="ml-2 font-mono text-[11px] text-mu"
            >Reference {{ failure.ref }}</span
          >
        </span>
        <button
          type="button"
          class="rounded-md border border-line2 px-3 py-1.5 hover:border-blue"
          @click="load(true)"
        >
          Try again
        </button>
      </div>

      <!-- Problems -->
      <section
        v-if="review && problems.length && !loading"
        class="mt-4 rounded-xl border border-line bg-white"
        aria-label="Problems"
      >
        <ul>
          <li
            v-for="f in problems"
            :key="f.id"
            class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
            data-test="problem"
          >
            <span
              class="h-2 w-2 shrink-0 rounded-full"
              :class="f.severity === 'error' ? 'bg-red' : f.severity === 'warning' ? 'bg-amber' : 'bg-blue'"
            />
            <span class="w-28 shrink-0 font-mono text-[11px] uppercase tracking-wider text-mu">
              {{
                f.severity === 'error'
                  ? 'Must fix'
                  : f.severity === 'warning'
                    ? 'Acknowledge'
                    : 'For your info'
              }}
            </span>
            <span class="flex-1">
              <span v-if="f.field" class="font-semibold"
                >{{
                  review.placements.find((p) => p.field === f.field)?.label ?? f.field.replace(/_/g, ' ')
                }}
                · </span
              >{{ f.message }}
            </span>
            <button
              v-if="f.severity === 'error' && f.field"
              type="button"
              class="text-[13px] font-semibold text-blue hover:text-deep"
              @click="goToBlank(f.field)"
            >
              Go to the blank
            </button>
            <button
              v-else-if="f.severity === 'error'"
              type="button"
              class="text-[13px] font-semibold text-blue hover:text-deep"
              @click="load(true)"
            >
              Try again
            </button>
            <label v-else-if="f.severity === 'warning'" class="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                class="h-4 w-4 accent-amber"
                :checked="f.acknowledged"
                :disabled="f.acknowledged || busy"
                data-test="acknowledge"
                @change="acknowledge(f)"
              />
              {{ f.acknowledged ? 'Acknowledged' : 'I acknowledge this' }}
            </label>
          </li>
        </ul>
      </section>

      <div class="mt-4 grid grid-cols-[minmax(0,1fr)_360px] gap-6">
        <!-- Document -->
        <section class="min-w-0 overflow-x-auto rounded-xl bg-ground2 p-6" aria-label="Generated contract">
          <div v-if="review && alsoIn.length" class="mx-auto mb-3 max-w-[860px]">
            <button
              type="button"
              class="flex items-center gap-2 text-[13px] text-mu hover:text-ink"
              :aria-expanded="alsoOpen"
              @click="alsoOpen = !alsoOpen"
            >
              <span class="font-mono text-[11px] uppercase tracking-wider"
                >Also in {{ alsoIn.length }} places</span
              >
              <span class="text-mu2">header, footer and document title {{ alsoOpen ? '▴' : '▾' }}</span>
            </button>
            <ul
              v-if="alsoOpen"
              class="mt-2 grid gap-1 rounded-lg border border-line bg-white p-3 text-[13px]"
            >
              <li v-for="(a, i) in alsoIn" :key="i" class="flex gap-3">
                <span class="w-32 shrink-0 font-mono text-[11px] uppercase tracking-wider text-mu">{{
                  a.where
                }}</span>
                <span class="rounded bg-pale px-1">{{
                  a.form === 'capitals'
                    ? a.p.value.toUpperCase()
                    : a.where === 'document title'
                      ? review.documentTitle
                      : a.p.value
                }}</span>
                <span class="text-mu">{{ a.p.label }}</span>
              </li>
            </ul>
          </div>
          <div class="mx-auto max-w-[860px] overflow-hidden rounded-xl bg-white shadow-sm">
            <div v-if="loading" class="grid gap-3 p-12" aria-busy="true">
              <div
                v-for="n in 14"
                :key="n"
                class="h-3 animate-pulse rounded bg-ground2"
                :style="{ width: `${60 + ((n * 37) % 40)}%` }"
              />
            </div>
            <DocumentViewer
              v-else-if="review?.previewAvailable"
              :url="`/api/contracts/${id}/preview`"
              :layers="[
                { id: 'values', values: bodyValues, className: 'cc-blank' },
                { id: 'deviations', values: deviationValues, className: 'cc-deviation' },
              ]"
            />
            <div v-else-if="review" class="p-12 text-mu">
              {{
                review.fileCheck.ran
                  ? 'The file did not pass the check, so it is not shown or offered.'
                  : 'Fix the Must fix items to generate the Word file.'
              }}
            </div>
          </div>
        </section>

        <!-- Side panel -->
        <aside v-if="review" class="grid content-start gap-4">
          <section class="rounded-xl border border-line bg-white p-4">
            <h2 class="font-mono text-[11px] uppercase tracking-wider text-mu">
              Confirmed on every contract
            </h2>
            <div v-for="s in review.sensitiveTerms" :key="s.field" class="mt-3" data-test="sensitive">
              <p class="font-semibold">{{ s.label }}</p>
              <p class="mt-1 flex flex-wrap items-center gap-x-2 text-[13px]">
                <span class="text-mu">standard {{ s.standardValue }}%</span>
                <span class="text-mu2">·</span>
                <span :class="s.deviates ? 'font-semibold text-[#8a5a07]' : ''"
                  >this contract {{ s.contractValue ?? '—' }}{{ s.contractValue ? '%' : '' }}</span
                >
                <template v-if="s.deviates">
                  <span class="text-mu2">·</span>
                  <span :class="s.acknowledged ? 'text-green' : 'text-[#8a5a07]'">{{
                    s.acknowledged ? 'acknowledged' : 'to acknowledge'
                  }}</span>
                </template>
              </p>
            </div>
          </section>
          <section class="rounded-xl border border-line bg-white p-4">
            <h2 class="font-mono text-[11px] uppercase tracking-wider text-mu">File name</h2>
            <p class="mt-1 break-words font-mono text-[12px]">{{ review.fileName ?? '—' }}</p>
            <h2 class="mt-3 font-mono text-[11px] uppercase tracking-wider text-mu">Signature dates</h2>
            <p class="mt-1 text-[13px]">Left empty for signing</p>
          </section>
          <section class="rounded-xl border border-line bg-white p-4">
            <details>
              <summary class="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-mu">
                Values placed ({{ review.placements.length }})
              </summary>
              <ul class="mt-2 grid gap-2 text-[13px]">
                <li v-for="p in review.placements" :key="p.field">
                  <span class="font-semibold">{{ p.label }}</span>
                  <span class="text-mu">
                    · {{ ORIGIN[p.origin] ?? p.origin
                    }}<template v-if="p.sourceFile"> {{ p.sourceFile }}</template> ·
                    {{ p.places.length + (p.inTitle ? 1 : 0) }} place(s)</span
                  >
                </li>
              </ul>
            </details>
            <p class="mt-3 flex items-center gap-2 text-[13px] text-mu">
              <span
                class="grid h-4 w-4 place-items-center rounded-full border border-mu2 text-[10px]"
                title="Every value came from you or from your files; no AI was used."
                >i</span
              >
              AI proposed nothing
            </p>
          </section>
        </aside>
      </div>
    </div>

    <!-- Action bar -->
    <div v-if="review" class="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
      <div class="mx-auto flex max-w-[1440px] items-center gap-4 px-6 py-3">
        <span class="text-[13px] text-mu" data-test="left">{{ leftText }}</span>
        <span class="flex-1" />
        <template v-if="review.state === 'draft'">
          <label class="flex items-center gap-2">
            <input v-model="reviewed" type="checkbox" class="h-4 w-4 accent-blue" data-test="reviewed" />
            I have reviewed this contract
          </label>
          <button
            type="button"
            class="rounded-md border border-line2 px-4 py-2 hover:border-blue"
            @click="goToBlank(null)"
          >
            Back to Deal
          </button>
          <button
            type="button"
            class="rounded-md bg-blue px-4 py-2 font-semibold text-white transition-colors duration-200 ease-brand hover:bg-deep disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!canConfirm"
            data-test="mark-ready"
            @click="markReady"
          >
            Mark as Ready
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
