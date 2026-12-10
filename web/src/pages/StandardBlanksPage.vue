<script setup lang="ts">
// Standard step: Review the blanks (screens.md section 5, Figma "Standard · Review the blanks").
// Rules: BR-07, 08, 10, 11a, 13, 14, 15, 17, 19, 20, 21.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  api,
  ApiError,
  needsDecision,
  shortValue,
  type Decision,
  type StandardTerm,
  type StandardView,
} from '../api';
import PageHeader from '../components/PageHeader.vue';
import ActionBar from '../components/ActionBar.vue';
import DocumentViewer, { type HighlightLayer } from '../components/DocumentViewer.vue';
import { link, mono, primary, secondary } from '../components/buttons';

const props = defineProps<{ id: string }>();
const router = useRouter();

const standard = ref<StandardView | null>(null);
const failure = ref<string | null>(null);
const busy = ref(false);
const cardIndex = ref(0);
const reopened = ref<string[]>([]); // clear matches Renee chose to change
const showClear = ref(false);
const showAlso = ref(false);
const showLimits = ref(false);
const choosingLabel = ref(false);
const standardValue = ref('');

const decisionOf = (termId: string): Decision | undefined =>
  standard.value?.decisions.find((d) => d.termId === termId);
const isDecided = (t: StandardTerm) => {
  const d = decisionOf(t.id);
  return !!d && (d.classification !== 'sensitive' || !!d.standardValue);
};
const cards = computed(() =>
  (standard.value?.terms ?? []).filter((t) => needsDecision(t) || reopened.value.includes(t.id)),
);
const clear = computed(() =>
  (standard.value?.terms ?? []).filter((t) => t.kind === 'clear' && !reopened.value.includes(t.id)),
);
const card = computed(() => cards.value[Math.min(cardIndex.value, cards.value.length - 1)] ?? null);
const decisionsLeft = computed(() => cards.value.filter((t) => !isDecided(t)).length);
const clearApproved = computed(() => clear.value.every((t) => !!decisionOf(t.id)));
const canContinue = computed(() => decisionsLeft.value === 0 && clearApproved.value);
const baselineName = computed(
  () => standard.value?.files.find((f) => f.fileId === standard.value?.baselineFileId)?.fileName ?? '',
);
const catalogLabel = (code: string | null) =>
  standard.value?.catalog.find((c) => c.code === code)?.label ?? null;
const current = computed(() => (card.value ? decisionOf(card.value.id) : undefined));
const currentField = computed(() => current.value?.field ?? card.value?.field ?? null);
const canConfirm = computed(
  () => !!standard.value?.catalog.find((c) => c.code === currentField.value)?.canConfirmEveryContract,
);
const alsoIn = computed(() =>
  (standard.value?.terms ?? []).flatMap((t) =>
    t.places.filter((p) => p.where !== 'body').map((p) => ({ where: p.where, term: t, form: p.form })),
  ),
);
const layers = computed<HighlightLayer[]>(() =>
  (standard.value?.terms ?? [])
    .filter((t) => t.kind !== 'signature_date' && decisionOf(t.id)?.classification !== 'fixed')
    .map((t) => ({
      id: t.id,
      values: t.places.some((p) => p.form === 'capitals')
        ? [t.baselineValue, t.baselineValue.toUpperCase()]
        : [t.baselineValue],
      className: needsDecision(t) && !isDecided(t) ? 'cc-sensitive' : 'cc-blank',
    })),
);

async function load() {
  try {
    standard.value = await api.get<StandardView>(`/api/standards/${props.id}`);
    if (standard.value.status === 'approved')
      await router.replace({ name: 'standard-approve', params: { id: props.id } });
    standardValue.value = current.value?.standardValue ?? '';
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Your standard could not be loaded.';
  }
}

async function run(action: () => Promise<unknown>) {
  busy.value = true;
  failure.value = null;
  try {
    await action();
    await load();
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'Something went wrong on our side; your decisions are kept.';
  } finally {
    busy.value = false;
  }
}

function goTo(i: number) {
  cardIndex.value = (i + cards.value.length) % cards.value.length;
  choosingLabel.value = false;
  standardValue.value = current.value?.standardValue ?? '';
}

function nextOpen() {
  const i = cards.value.findIndex((t) => !isDecided(t));
  if (i >= 0) goTo(i);
}

const classify = (classification: Decision['classification'], field = currentField.value) =>
  run(async () => {
    await api.post(`/api/standards/${props.id}/decisions`, {
      termId: card.value!.id,
      classification,
      field: classification === 'fixed' ? null : field,
    });
  }).then(() => {
    if (classification !== 'sensitive') nextOpen();
  });

const setStandardValue = () =>
  run(() =>
    api.put(`/api/standards/${props.id}/standard-values/${card.value!.id}`, {
      value: standardValue.value.trim(),
    }),
  ).then(nextOpen);

function changeLabel(code: string) {
  choosingLabel.value = false;
  const c = current.value?.classification;
  if (c && c !== 'fixed')
    void classify(
      c === 'sensitive' && !standard.value?.catalog.find((x) => x.code === code)?.canConfirmEveryContract
        ? 'blank'
        : c,
      code,
    );
}

function reopen(t: StandardTerm) {
  if (!reopened.value.includes(t.id)) reopened.value.push(t.id);
  goTo(cards.value.findIndex((c) => c.id === t.id));
}

function select(id: string) {
  const i = cards.value.findIndex((t) => t.id === id);
  if (i >= 0) goTo(i);
  else showClear.value = true;
}

onMounted(async () => {
  await load();
  nextOpen();
});
</script>

<template>
  <div class="pb-28">
    <PageHeader
      crumb="Your standard · Bring in files ✓ · Review the blanks · Approve"
      title="Review the blanks"
    >
      <span
        v-if="standard"
        class="flex items-center gap-2 rounded-full border border-line2 bg-white px-3 py-1.5 text-[13px]"
      >
        <span class="h-2 w-2 rounded-full bg-ink" />Baseline ·
        <span class="font-mono text-[12px]">{{ baselineName }}</span>
      </span>
      <div v-if="standard" class="relative">
        <button
          type="button"
          :class="[link, 'text-[13px]']"
          :aria-expanded="showLimits"
          @click="showLimits = !showLimits"
        >
          ⓘ What comparison cannot see
        </button>
        <ul
          v-if="showLimits"
          class="absolute right-0 top-full z-20 mt-2 grid w-[380px] gap-2 rounded-xl border border-line bg-white p-4 text-[13px] shadow-lg"
        >
          <li v-for="l in standard.limits" :key="l">{{ l }}</li>
        </ul>
      </div>
    </PageHeader>

    <p v-if="failure" role="alert" class="mx-auto mt-4 max-w-[1440px] px-6">
      <span class="block rounded-xl border border-red/40 bg-white px-4 py-3">{{ failure }}</span>
    </p>

    <div class="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_380px] gap-6 px-6 pt-4">
      <section class="min-w-0 overflow-x-auto rounded-xl bg-ground2 p-6" aria-label="Baseline">
        <div v-if="alsoIn.length" class="mb-3 flex justify-center">
          <div class="relative">
            <button
              type="button"
              class="flex items-center gap-2 rounded-full border border-line2 bg-white px-3 py-1 text-[13px]"
              :aria-expanded="showAlso"
              @click="showAlso = !showAlso"
            >
              <span class="h-2 w-2 rounded-full bg-blue" />Also in {{ alsoIn.length }} places
              <span class="text-mu2">▾</span>
            </button>
            <ul
              v-if="showAlso"
              class="absolute left-1/2 top-full z-20 mt-2 grid w-[420px] -translate-x-1/2 gap-1 rounded-xl border border-line bg-white p-3 text-[13px] shadow-lg"
            >
              <li v-for="(a, i) in alsoIn" :key="i" class="flex gap-3">
                <span :class="[mono, 'w-20 shrink-0']">{{ a.where }}</span>
                <span class="rounded bg-pale px-1">{{
                  a.form === 'capitals' ? a.term.baselineValue.toUpperCase() : a.term.baselineValue
                }}</span>
              </li>
            </ul>
          </div>
        </div>
        <div class="mx-auto max-w-[860px] overflow-hidden rounded-xl bg-white shadow-sm">
          <div v-if="!standard" class="grid gap-3 p-12" aria-busy="true">
            <p class="text-mu">Comparing your files…</p>
            <div
              v-for="n in 12"
              :key="n"
              class="h-3 animate-pulse rounded bg-ground2"
              :style="{ width: `${60 + ((n * 37) % 40)}%` }"
            />
          </div>
          <DocumentViewer v-else :url="`/api/standards/${id}/baseline`" :layers="layers" @select="select" />
        </div>
      </section>

      <aside v-if="standard" class="grid content-start gap-4">
        <section v-if="card" class="rounded-xl border border-line bg-white p-5" data-test="decision-card">
          <div class="flex items-center gap-3">
            <span :class="mono">Needs your decision</span>
            <span class="text-[13px] font-semibold" data-test="card-count"
              >{{ cardIndex + 1 }} of {{ cards.length }}</span
            >
            <span class="flex-1" />
            <button
              type="button"
              class="px-1 text-mu hover:text-ink"
              aria-label="Previous decision"
              @click="goTo(cardIndex - 1)"
            >
              ‹
            </button>
            <button
              type="button"
              class="px-1 text-mu hover:text-ink"
              aria-label="Next decision"
              @click="goTo(cardIndex + 1)"
            >
              ›
            </button>
          </div>
          <h2 class="mt-3 text-[20px] font-bold tracking-tight">
            {{ catalogLabel(currentField) ?? card.label }}
          </h2>
          <p class="mt-1 text-[13px] text-mu">{{ card.reason ?? 'Differs between your files.' }}</p>

          <ul class="mt-4 grid gap-2 rounded-lg bg-ground p-3">
            <li v-for="v in card.valuesByFile" :key="v.fileName" class="text-[13px]">
              <span class="block font-semibold">{{ shortValue(v.value) }}</span>
              <span class="block truncate font-mono text-[11px] text-mu" :title="v.fileName"
                >{{ v.fileName }}{{ v.fileName === baselineName ? ' · baseline' : '' }}</span
              >
            </li>
          </ul>

          <p class="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span
              >Label: <span class="font-semibold">{{ catalogLabel(currentField) ?? 'none yet' }}</span></span
            >
            <button type="button" :class="link" @click="choosingLabel = !choosingLabel">
              {{ currentField ? 'Change' : 'Choose' }}
            </button>
          </p>
          <select
            v-if="choosingLabel"
            class="mt-2 w-full rounded-md border border-line2 bg-white px-2 py-1.5 text-[13px]"
            aria-label="Use a different label"
            :value="currentField ?? ''"
            @change="changeLabel(($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>Choose a label</option>
            <option v-for="c in standard.catalog" :key="c.code" :value="c.code">{{ c.label }}</option>
          </select>

          <fieldset class="mt-4 grid gap-3" :disabled="busy">
            <legend class="sr-only">What is this text?</legend>
            <label class="flex items-center gap-3">
              <input
                type="radio"
                class="h-4 w-4 accent-blue"
                :checked="current?.classification === 'blank'"
                :disabled="!currentField"
                data-test="choose-blank"
                @change="classify('blank')"
              />
              A blank, filled in on each contract
            </label>
            <label v-if="canConfirm" class="flex items-center gap-3">
              <input
                type="radio"
                class="h-4 w-4 accent-blue"
                :checked="current?.classification === 'sensitive'"
                data-test="choose-sensitive"
                @change="classify('sensitive')"
              />
              A blank I confirm on every contract
            </label>
            <label class="flex items-center gap-3">
              <input
                type="radio"
                class="h-4 w-4 accent-blue"
                :checked="current?.classification === 'fixed'"
                data-test="choose-fixed"
                @change="classify('fixed')"
              />
              Fixed wording
            </label>
          </fieldset>

          <form
            v-if="current?.classification === 'sensitive'"
            class="mt-4 rounded-lg border border-line2 p-4"
            @submit.prevent="setStandardValue"
          >
            <label :class="mono" for="standard-value">Standard value</label>
            <div
              class="mt-2 flex w-32 items-center rounded-md border border-line2 bg-white px-2 focus-within:border-blue"
            >
              <input
                id="standard-value"
                v-model="standardValue"
                inputmode="numeric"
                class="w-full py-1.5 outline-none"
                data-test="standard-value"
              />
              <span class="text-mu">%</span>
            </div>
            <p v-if="card.suggestion" class="mt-2 text-[12px] text-mu">
              ⓘ Most common in your files: {{ shortValue(card.suggestion.value) }} ({{
                card.suggestion.count
              }}
              of {{ card.suggestion.of }}), a suggestion only
            </p>
            <button
              type="submit"
              :class="[secondary, 'mt-3']"
              :disabled="!standardValue.trim() || busy"
              data-test="set-standard-value"
            >
              {{
                current.standardValue
                  ? `Standard value: ${current.standardValue}% · Update`
                  : 'Set standard value'
              }}
            </button>
          </form>
        </section>

        <section class="rounded-xl border border-line bg-white p-4" data-test="clear-matches">
          <div class="flex items-center gap-3 text-[13px]">
            <span class="h-2 w-2 rounded-full bg-green" />
            <span class="font-semibold">{{ clear.length }} clear matches</span>
            <span class="flex-1" />
            <span v-if="clearApproved" class="text-green">Approved</span>
            <button
              v-else
              type="button"
              :class="link"
              class="disabled:cursor-not-allowed disabled:text-mu2"
              :disabled="decisionsLeft > 0 || busy"
              data-test="approve-all"
              @click="run(() => api.post(`/api/standards/${id}/clear-matches`))"
            >
              Approve all
            </button>
            <button type="button" :class="link" :aria-expanded="showClear" @click="showClear = !showClear">
              {{ showClear ? 'Hide' : 'Show' }}
            </button>
          </div>
          <p v-if="decisionsLeft > 0" class="mt-1 pl-5 text-[12px] text-mu">
            Approve all opens after the {{ decisionsLeft }} decision{{ decisionsLeft === 1 ? '' : 's' }}.
          </p>
          <ul v-if="showClear" class="mt-3 grid gap-2 border-t border-line pt-3 text-[13px]">
            <li v-for="t in clear" :key="t.id" class="flex items-center gap-2">
              <span class="w-40 shrink-0 font-semibold">{{
                catalogLabel(decisionOf(t.id)?.field ?? t.field) ?? t.label
              }}</span>
              <span class="min-w-0 flex-1 truncate text-mu">{{ t.baselineValue }}</span>
              <button type="button" :class="link" @click="reopen(t)">Change</button>
            </li>
          </ul>
        </section>
      </aside>
    </div>

    <ActionBar>
      <template #left>
        <span class="h-2 w-2 rounded-full" :class="canContinue ? 'bg-green' : 'bg-amber'" />
        <span v-if="decisionsLeft"
          >{{ decisionsLeft }} decision{{ decisionsLeft === 1 ? '' : 's' }} left</span
        >
        <span v-else-if="!clearApproved">Approve the clear matches</span>
        <span v-else>Every blank is decided</span>
      </template>
      <RouterLink :to="{ name: 'standard-files' }" :class="secondary">Back to files</RouterLink>
      <RouterLink
        v-if="canContinue"
        :to="{ name: 'standard-approve', params: { id } }"
        :class="primary"
        data-test="continue"
        >Continue to approve</RouterLink
      >
      <button v-else type="button" :class="primary" disabled data-test="continue">Continue to approve</button>
    </ActionBar>
  </div>
</template>
