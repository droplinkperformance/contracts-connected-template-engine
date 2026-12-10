<script setup lang="ts">
// Deal step: Fill in the deal (screens.md section 5, Figma "Deal · Fill in the deal").
// Rules: BR-16, 20, 21, 26, 27a, 28 to 33, 36d, 37a, 51.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  api,
  ApiError,
  longDate,
  readableValue,
  todayIso,
  type ContractField,
  type ContractView,
  type NoteProposal,
  type StandardView,
} from '../api';
import PageHeader from '../components/PageHeader.vue';
import ActionBar from '../components/ActionBar.vue';
import StateBadge from '../components/StateBadge.vue';
import AlsoInPill from '../components/AlsoInPill.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import DocumentViewer, { type HighlightLayer } from '../components/DocumentViewer.vue';
import NotesPanel from '../components/NotesPanel.vue';
import { link, mono, primary, secondary } from '../components/buttons';

const props = defineProps<{ id: string }>();
const router = useRouter();
const route = useRoute();

const SECTIONS = [
  { id: 'subcontractor', label: 'Subcontractor' },
  { id: 'project', label: 'Project' },
  { id: 'scope', label: 'Scope and amount' },
  { id: 'confirm', label: 'Confirm on every contract' },
  { id: 'dates', label: 'Dates' },
  { id: 'notices', label: 'Notices' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];
const NOTICE = 'selling_company_notice_recipient';
const SIGNER = 'selling_company_default_signer_name';

function sectionOf(f: ContractField): SectionId {
  if (f.sensitive) return 'confirm';
  if (f.field.endsWith('notice_recipient')) return 'notices';
  if (f.type === 'date') return 'dates';
  if (f.field.startsWith('project_')) return 'project';
  if (f.field.startsWith('scope_')) return 'scope';
  return 'subcontractor';
}

const contract = ref<ContractView | null>(null);
const standard = ref<StandardView | null>(null);
const form = ref<Record<string, string>>({});
const retainageChoice = ref<Record<string, 'standard' | 'different' | null>>({});
const section = ref<SectionId>('subcontractor');
const failure = ref<string | null>(null);
const saving = ref(false);
const unlocked = ref(route.query.change === '1');
const showNumbers = ref(false);
const showInfo = ref(false);

const fields = computed(() => contract.value?.fields ?? []);
const inSection = (s: SectionId) => fields.value.filter((f) => sectionOf(f) === s);
const visibleSections = computed(() => SECTIONS.filter((s) => inSection(s.id).length || s.id === 'dates'));
const current = computed(() => inSection(section.value));
const nextSection = computed(() => {
  const list = visibleSections.value;
  const i = list.findIndex((s) => s.id === section.value);
  return list[i + 1] ?? null;
});
const findingFor = (field: string) =>
  contract.value?.findings.find(
    (f) =>
      f.field === field &&
      !['required_blank_empty', 'sensitive_unconfirmed', 'sensitive_deviation'].includes(f.check),
  );
/** Section order, then field order, so "Still empty" walks the form from the top. */
const order = (field: string | null) => {
  const f = fields.value.find((x) => x.field === field);
  if (!f) return Number.MAX_SAFE_INTEGER;
  return SECTIONS.findIndex((s) => s.id === sectionOf(f)) * 100 + fields.value.indexOf(f);
};
const empty = computed(() =>
  (contract.value?.findings ?? [])
    .filter((f) => f.check === 'required_blank_empty' || f.check === 'sensitive_unconfirmed')
    .sort((a, b) => order(a.field) - order(b.field)),
);
const sectionDone = (s: SectionId) =>
  inSection(s).every((f) => !empty.value.some((e) => e.field === f.field));
const proposals = computed(() =>
  (contract.value?.proposals ?? []).filter((p) => fields.value.some((f) => f.field === p.field)),
);
const proposalPending = computed(
  () =>
    proposals.value.length > 0 &&
    proposals.value.some(
      (p) =>
        contract.value?.values[p.field]?.origin !== 'reused_from_file' &&
        !contract.value?.values[p.field]?.value,
    ),
);
const noticesToSigner = computed(() => contract.value?.values[NOTICE]?.origin === 'same_as_signer');
// BR-50a: a sent contract is locked for good; a Ready one only until she chooses to change a value.
const locked = computed(
  () => contract.value?.state === 'simulated_sent' || (contract.value?.state === 'ready' && !unlocked.value),
);
const readableOf = (field: string, value: string) =>
  readableValue(fields.value.find((f) => f.field === field)?.type ?? 'text', value);
const labelOf = (field: string | null) => fields.value.find((f) => f.field === field)?.label ?? '';

const termsByField = computed(() => {
  const out = new Map<string, { capitals: boolean; places: Array<{ where: string; form: string }> }>();
  for (const d of standard.value?.decisions ?? []) {
    if (!d.field || d.classification === 'fixed') continue;
    const t = standard.value?.terms.find((x) => x.id === d.termId);
    if (t)
      out.set(d.field, {
        capitals: t.places.some((p) => p.form === 'capitals'),
        places: t.places,
      });
  }
  return out;
});
// The preview is this contract's own document (never the baseline company's values). It is rebuilt when she
// moves to another section, so the page does not reload the document under her while she types.
const previewVersion = ref(0);
const shownPreview = ref<ContractView['preview']>([]);
function refreshPreview() {
  shownPreview.value = contract.value?.preview ?? [];
  previewVersion.value++;
}
watch(section, refreshPreview);
const layers = computed<HighlightLayer[]>(() =>
  shownPreview.value.map(({ field, value }) => {
    const capitals = termsByField.value.get(field)?.capitals ?? false;
    const f = fields.value.find((x) => x.field === field);
    const empty = value === `[${f?.label ?? field}]`;
    return {
      id: field,
      values: capitals ? [value, value.toUpperCase()] : [value],
      className: empty ? 'cc-empty' : f?.sensitive ? 'cc-sensitive' : 'cc-blank',
    };
  }),
);
const alsoIn = computed(() =>
  [...termsByField.value].flatMap(([field, t]) =>
    t.places
      .filter((p) => p.where !== 'body')
      .map((p) => ({
        where: p.where,
        value: displayValue(field, p.form === 'capitals'),
        label: labelOf(field),
      })),
  ),
);
function displayValue(field: string, capitals: boolean) {
  const v = contract.value?.values[field]?.value ?? '';
  return capitals ? v.toUpperCase() : v;
}

async function load() {
  const c = await api.get<ContractView>(`/api/contracts/${props.id}`);
  contract.value = c;
  if (!shownPreview.value.length) shownPreview.value = c.preview;
  // Saves run on blur while she is already typing in the next field: never overwrite the field in focus.
  const editing = document.activeElement?.id?.replace(/^field-/, '');
  const next: Record<string, string> = {};
  for (const f of c.fields) {
    const stored = f.sensitive ? c.sensitive[f.field]?.value : c.values[f.field]?.value;
    next[f.field] = f.field === editing ? (form.value[f.field] ?? '') : (stored ?? '');
    if (f.sensitive) {
      const v = c.sensitive[f.field]?.value;
      const chosen = retainageChoice.value[f.field];
      retainageChoice.value[f.field] =
        v === undefined
          ? chosen === 'different'
            ? 'different'
            : null
          : v === f.standardValue
            ? 'standard'
            : 'different';
    }
  }
  form.value = next;
}

async function save(action: () => Promise<unknown>) {
  saving.value = true;
  failure.value = null;
  try {
    await action();
    await load();
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'Something went wrong on our side; nothing you entered was lost.';
  } finally {
    saving.value = false;
  }
}

function saveField(f: ContractField) {
  const value = form.value[f.field] ?? '';
  const prev = contract.value?.values[f.field];
  // Leaving a field she did not change keeps where its value came from (her notes, a file).
  if (prev?.value === value) return;
  if (!prev && !value) return;
  return save(() =>
    api.put(`/api/contracts/${props.id}/values`, { values: [{ field: f.field, value, origin: 'typed' }] }),
  );
}

async function useNotes(chosen: NoteProposal[]) {
  await save(() =>
    api.put(`/api/contracts/${props.id}/values`, {
      values: chosen.map((p) => ({
        field: p.field,
        value: p.value,
        origin: 'from_notes',
        sourceText: p.source,
      })),
    }),
  );
  refreshPreview();
}

const useProposals = () =>
  save(() =>
    api.put(`/api/contracts/${props.id}/values`, {
      values: proposals.value.map((p) => ({
        field: p.field,
        value: p.value,
        origin: 'reused_from_file',
        sourceFile: p.sourceFile,
      })),
    }),
  );

function setToday(f: ContractField) {
  form.value[f.field] = todayIso();
  return saveField(f);
}

function chooseSensitive(f: ContractField, choice: 'standard' | 'different') {
  retainageChoice.value[f.field] = choice;
  if (choice === 'standard' && f.standardValue) {
    form.value[f.field] = f.standardValue;
    return confirmSensitive(f);
  }
  form.value[f.field] = '';
}

const confirmSensitive = (f: ContractField) =>
  form.value[f.field]?.trim()
    ? save(() =>
        api.put(`/api/contracts/${props.id}/sensitive/${f.field}`, { value: form.value[f.field]!.trim() }),
      )
    : undefined;

const setNoticesToSigner = (on: boolean) =>
  save(() =>
    api.put(`/api/contracts/${props.id}/values`, {
      values: [
        {
          field: NOTICE,
          value: on ? '' : (form.value[NOTICE] ?? ''),
          origin: on ? 'same_as_signer' : 'typed',
        },
      ],
    }),
  );

async function focusField(field: string) {
  const f = fields.value.find((x) => x.field === field);
  if (!f) return;
  section.value = sectionOf(f);
  await nextTick();
  document.getElementById(`field-${field}`)?.focus();
}

const jumpToEmpty = () => empty.value[0]?.field && focusField(empty.value[0].field);

onMounted(async () => {
  try {
    await load();
    standard.value = await api.get<StandardView>(`/api/standards/${contract.value!.standardId}`);
    const field = typeof route.query.field === 'string' ? route.query.field : null;
    if (field) await focusField(field);
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'This contract could not be loaded.';
  }
});
</script>

<template>
  <div class="pb-28">
    <PageHeader
      :crumb="`New contract · from your standard approved ${contract?.standardApprovedAt ? longDate(contract.standardApprovedAt) : ''}`"
      :title="contract?.values.selling_company_name?.value || 'New contract'"
    >
      <template #badge><StateBadge v-if="contract" :state="contract.state" /></template>
      <div class="relative">
        <button
          type="button"
          :class="[link, 'text-[13px]']"
          :aria-expanded="showInfo"
          @click="showInfo = !showInfo"
        >
          ⓘ Values you type go only into the blanks
        </button>
        <p
          v-if="showInfo"
          class="absolute right-0 top-full z-20 mt-2 w-[340px] rounded-xl border border-line bg-white p-4 text-[13px] shadow-lg"
        >
          Every other word stays exactly as in your approved standard.
        </p>
      </div>
    </PageHeader>

    <div class="mx-auto max-w-[1440px] px-6">
      <p
        v-if="contract?.state === 'draft' && contract.returnedToDraftAt"
        class="mt-4 rounded-xl border border-amber/40 bg-white px-4 py-3"
        data-test="back-to-draft"
      >
        Back to Draft: a value changed after this contract was Ready. The earlier file is no longer the
        contract; checks run again.
      </p>
      <p v-if="failure" role="alert" class="mt-4 rounded-xl border border-red/40 bg-white px-4 py-3">
        {{ failure }}
      </p>
    </div>

    <div class="mx-auto mt-4 grid max-w-[1440px] grid-cols-[minmax(0,1fr)_380px] gap-6 px-6">
      <section class="min-w-0 overflow-x-auto rounded-xl bg-ground2 p-6" aria-label="Your standard">
        <AlsoInPill :items="alsoIn" />
        <div class="mx-auto max-w-[860px] overflow-hidden rounded-xl bg-white shadow-sm">
          <div v-if="!contract" class="grid gap-3 p-12" aria-busy="true">
            <div
              v-for="n in 12"
              :key="n"
              class="h-3 animate-pulse rounded bg-ground2"
              :style="{ width: `${60 + ((n * 37) % 40)}%` }"
            />
          </div>
          <DocumentViewer
            v-else
            :key="previewVersion"
            :url="`/api/contracts/${contract.id}/draft?v=${previewVersion}`"
            :layers="layers"
            @select="focusField"
          />
        </div>
      </section>

      <aside v-if="contract" class="grid content-start gap-4">
        <NotesPanel
          :contract-id="contract.id"
          :label-of="labelOf"
          :readable="readableOf"
          :disabled="locked"
          @use="useNotes"
        />
        <nav aria-label="Sections">
          <p :class="mono">Sections</p>
          <ul class="mt-2 grid gap-1.5">
            <li v-for="s in visibleSections" :key="s.id">
              <button
                type="button"
                class="flex items-center gap-2 text-[13px]"
                :class="
                  s.id === section ? 'font-semibold text-deep' : sectionDone(s.id) ? 'text-ink' : 'text-mu'
                "
                :aria-current="s.id === section ? 'step' : undefined"
                data-test="section"
                @click="section = s.id"
              >
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :class="s.id === section ? 'bg-blue' : sectionDone(s.id) ? 'bg-green' : 'bg-ink'"
                />
                {{ s.label }}
              </button>
            </li>
          </ul>
        </nav>

        <fieldset :disabled="locked" class="grid gap-4" :aria-busy="saving">
          <legend class="sr-only">{{ SECTIONS.find((s) => s.id === section)?.label }}</legend>

          <div
            v-if="section === 'project' && proposalPending"
            class="rounded-xl border border-line bg-white p-4"
            data-test="proposal"
          >
            <p class="text-[13px]">
              From <span class="font-mono text-[12px]">{{ proposals[0]?.sourceFile }}</span>:
            </p>
            <ul class="mt-2 grid gap-1 text-[13px]">
              <li v-for="p in proposals" :key="p.field">
                <span class="text-mu">{{ labelOf(p.field) }}:</span> {{ p.value }}
              </li>
            </ul>
            <div class="mt-3 flex gap-2">
              <button type="button" :class="secondary" data-test="use-proposal" @click="useProposals">
                Use these
              </button>
              <button type="button" :class="secondary" @click="focusField(proposals[0]!.field)">
                Enter my own
              </button>
            </div>
          </div>

          <template v-for="f in current" :key="f.field">
            <!-- Confirm on every contract: nothing preselected (BR-31) -->
            <div
              v-if="f.sensitive"
              class="rounded-xl border bg-white p-4"
              :class="
                form[f.field] && form[f.field] !== f.standardValue && retainageChoice[f.field]
                  ? 'border-amber'
                  : 'border-line'
              "
              data-test="sensitive-card"
            >
              <p :class="mono">Confirm on every contract</p>
              <div class="mt-2 flex items-center gap-3">
                <h2 class="text-[20px] font-bold tracking-tight">{{ f.label }}</h2>
                <span
                  class="flex items-center gap-1.5 rounded-full border border-line2 px-2.5 py-0.5 text-[12px]"
                >
                  <span class="h-1.5 w-1.5 rounded-full bg-ink" />Standard {{ f.standardValue }}%
                </span>
              </div>
              <label class="mt-3 flex items-center gap-3">
                <input
                  type="radio"
                  :name="`choice-${f.field}`"
                  class="h-4 w-4 accent-blue"
                  :checked="retainageChoice[f.field] === 'standard'"
                  data-test="use-standard"
                  @change="chooseSensitive(f, 'standard')"
                />
                Use the standard value ({{ f.standardValue }}%)
              </label>
              <label class="mt-2 flex items-center gap-3">
                <input
                  type="radio"
                  :name="`choice-${f.field}`"
                  class="h-4 w-4 accent-blue"
                  :checked="retainageChoice[f.field] === 'different'"
                  data-test="use-different"
                  @change="chooseSensitive(f, 'different')"
                />
                Use a different value
              </label>
              <form
                v-if="retainageChoice[f.field] === 'different'"
                class="mt-3"
                @submit.prevent="confirmSensitive(f)"
              >
                <div
                  class="flex w-32 items-center rounded-md border border-line2 bg-white px-2 focus-within:border-blue"
                >
                  <input
                    :id="`field-${f.field}`"
                    v-model="form[f.field]"
                    inputmode="numeric"
                    :aria-label="f.label"
                    class="w-full py-1.5 outline-none"
                    data-test="different-value"
                    @blur="confirmSensitive(f)"
                  />
                  <span class="text-mu">%</span>
                </div>
              </form>
              <p v-if="contract.readsAs[f.field]" class="mt-3 text-[13px] text-mu">
                Reads: {{ contract.readsAs[f.field] }}
              </p>
              <p v-if="findingFor(f.field)" class="mt-2 text-[13px] text-red">
                {{ findingFor(f.field)!.message }}
              </p>
              <p
                v-if="contract.sensitive[f.field] && contract.sensitive[f.field]!.value !== f.standardValue"
                class="mt-3 flex items-start gap-2 text-[13px]"
              >
                <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber" />Differs from your standard. You
                will acknowledge it in Review.
              </p>
            </div>

            <!-- Notices go to the signer (BR-51) -->
            <div v-else-if="f.field === NOTICE" class="grid gap-2">
              <label class="flex items-center gap-3">
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-blue"
                  :checked="noticesToSigner"
                  data-test="notices-to-signer"
                  @change="setNoticesToSigner(($event.target as HTMLInputElement).checked)"
                />
                Notices go to the signer<span
                  v-if="noticesToSigner && contract.values[SIGNER]?.value"
                  class="text-mu"
                >
                  ({{ contract.values[SIGNER]!.value }})</span
                >
              </label>
              <template v-if="!noticesToSigner">
                <label :for="`field-${f.field}`" :class="mono">{{ f.label }}</label>
                <input
                  :id="`field-${f.field}`"
                  v-model="form[f.field]"
                  class="rounded-md border border-line2 bg-white px-3 py-2 outline-none focus:border-blue"
                  @blur="saveField(f)"
                />
              </template>
            </div>

            <div v-else class="grid gap-1.5" :data-test="`field-${f.field}`">
              <div class="flex items-center gap-2">
                <label :for="`field-${f.field}`" :class="mono">{{ f.label }}</label>
                <span class="flex-1" />
                <button
                  v-if="f.field === 'scope_contract_number' && contract.numbersInFiles.length"
                  type="button"
                  class="text-[12px] text-blue"
                  :aria-expanded="showNumbers"
                  @click="showNumbers = !showNumbers"
                >
                  ⓘ Numbers in your files
                </button>
              </div>
              <ul
                v-if="f.field === 'scope_contract_number' && showNumbers"
                class="grid gap-1 rounded-md bg-ground p-2 text-[12px]"
              >
                <li v-for="n in contract.numbersInFiles" :key="n.fileName">
                  <span class="font-semibold">{{ n.value }}</span>
                  <span class="font-mono text-mu">{{ n.fileName }}</span>
                </li>
                <li class="text-mu">Examples only; each contract needs its own number.</li>
              </ul>

              <p
                v-if="f.computed"
                :id="`field-${f.field}`"
                tabindex="-1"
                class="rounded-md bg-ground px-3 py-2 text-[13px]"
              >
                {{ contract.readsAs[f.field] ?? 'Worked out from the amount' }}
              </p>
              <textarea
                v-else-if="f.type === 'long_text'"
                :id="`field-${f.field}`"
                v-model="form[f.field]"
                rows="3"
                class="rounded-md border border-line2 bg-white px-3 py-2 outline-none focus:border-blue"
                @blur="saveField(f)"
              />
              <div v-else-if="f.type === 'date'" class="flex gap-2">
                <input
                  :id="`field-${f.field}`"
                  v-model="form[f.field]"
                  type="date"
                  class="flex-1 rounded-md border border-line2 bg-white px-3 py-2 outline-none focus:border-blue"
                  :data-test="`date-${f.field}`"
                  @change="saveField(f)"
                />
                <button
                  v-if="f.field === 'effective_date'"
                  type="button"
                  :class="secondary"
                  data-test="today"
                  @click="setToday(f)"
                >
                  Today
                </button>
              </div>
              <div
                v-else-if="f.type === 'currency'"
                class="flex items-center rounded-md border border-line2 bg-white px-3 focus-within:border-blue"
              >
                <span class="text-mu">$</span>
                <input
                  :id="`field-${f.field}`"
                  v-model="form[f.field]"
                  inputmode="decimal"
                  class="w-full py-2 pl-1 outline-none"
                  @blur="saveField(f)"
                />
              </div>
              <input
                v-else
                :id="`field-${f.field}`"
                v-model="form[f.field]"
                class="rounded-md border border-line2 bg-white px-3 py-2 outline-none focus:border-blue"
                @blur="saveField(f)"
              />
              <p v-if="contract.values[f.field]?.origin === 'reused_from_file'" class="text-[12px] text-mu">
                From {{ contract.values[f.field]!.sourceFile }}
              </p>
              <p v-if="findingFor(f.field)" class="text-[13px] text-red" role="alert">
                {{ findingFor(f.field)!.message }}
              </p>
            </div>
          </template>

          <p v-if="section === 'dates'" class="text-[13px] text-mu">
            Signature dates are left empty for signing.
          </p>
        </fieldset>

        <button
          v-if="nextSection"
          type="button"
          :class="[secondary, 'justify-self-start']"
          data-test="next-section"
          @click="section = nextSection.id"
        >
          Next: {{ nextSection.label }}
        </button>
      </aside>
    </div>

    <ActionBar>
      <template #left>
        <template v-if="empty.length">
          <span class="h-2 w-2 rounded-full bg-amber" />Still empty ({{ empty.length }})
          <button type="button" :class="link" data-test="still-empty" @click="jumpToEmpty">
            {{ labelOf(empty[0]!.field) }}
          </button>
        </template>
        <template v-else-if="contract"
          ><span class="h-2 w-2 rounded-full bg-green" />Every blank is filled in</template
        >
      </template>
      <RouterLink
        v-if="contract && !locked"
        :to="{ name: 'review', params: { id } }"
        :class="primary"
        data-test="check-and-generate"
        >Check and generate</RouterLink
      >
    </ActionBar>

    <ConfirmDialog
      v-if="contract && locked"
      title="Change a Ready contract?"
      text="Changing a value returns this contract to Draft. The current file stops being the contract and checks run again."
      confirm="Change and return to Draft"
      cancel="Keep it Ready"
      @confirm="unlocked = true"
      @cancel="router.push({ name: 'ready', params: { id } })"
    />
  </div>
</template>
