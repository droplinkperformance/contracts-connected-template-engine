<script setup lang="ts">
// Standard step: Approve the standard (screens.md section 5; BR-21, 22, 23, 24a, 25; AC-M2).
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError, longDate, needsDecision, type StandardView } from '../api';
import { completedStep } from '../step-progress';
import PageHeader from '../components/PageHeader.vue';
import ActionBar from '../components/ActionBar.vue';
import { mono, primary, secondary } from '../components/buttons';

const props = defineProps<{ id: string }>();
const router = useRouter();
const standard = ref<StandardView | null>(null);
const confirmed = ref(false);
const busy = ref(false);
const failure = ref<string | null>(null);

const label = (code: string | null) =>
  standard.value?.catalog.find((c) => c.code === code)?.label ?? code ?? '';
const baselineName = computed(
  () => standard.value?.files.find((f) => f.fileId === standard.value?.baselineFileId)?.fileName ?? '',
);
const comparison = computed(
  () => standard.value?.files.filter((f) => f.fileId !== standard.value?.baselineFileId) ?? [],
);
const blanks = computed(() => standard.value?.decisions.filter((d) => d.classification !== 'fixed') ?? []);
const sensitive = computed(
  () => standard.value?.decisions.filter((d) => d.classification === 'sensitive') ?? [],
);
const missing = computed(() => {
  const s = standard.value;
  if (!s) return [];
  const out: string[] = [];
  const decided = new Set(s.decisions.map((d) => d.termId));
  const open = s.terms.filter((t) => t.kind !== 'signature_date' && !decided.has(t.id));
  if (open.some(needsDecision)) out.push('Decide every blank');
  else if (open.length) out.push('Approve the clear matches');
  if (sensitive.value.some((d) => !d.standardValue)) out.push('Set the standard values');
  if (!confirmed.value) out.push('Confirm the wording statement');
  return out;
});
const approved = computed(() => standard.value?.status === 'approved');
watch(approved, (done) => {
  completedStep.value = done ? 'standard' : null;
});

onMounted(async () => {
  try {
    standard.value = await api.get<StandardView>(`/api/standards/${props.id}`);
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'Your standard could not be loaded.';
  }
});

async function approve() {
  busy.value = true;
  failure.value = null;
  try {
    await api.post(`/api/standards/${props.id}/approval`, { wordingConfirmed: confirmed.value });
    standard.value = await api.get<StandardView>(`/api/standards/${props.id}`);
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'The standard could not be approved. Try again in a moment.';
  } finally {
    busy.value = false;
  }
}

async function startContract() {
  busy.value = true;
  try {
    const { contractId } = await api.post<{ contractId: string }>('/api/contracts', { standardId: props.id });
    await router.push({ name: 'deal', params: { id: contractId } });
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'The contract could not be started.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="pb-28">
    <PageHeader
      :crumb="approved ? 'Your standard' : 'Your standard · Bring in files ✓ · Review the blanks ✓ · Approve'"
      :title="approved ? 'Your standard is approved' : 'Approve the standard'"
    >
      <span v-if="approved && standard?.approval" class="text-[13px] text-mu" data-test="approved-on">
        Approved by {{ standard.approval.approvedBy }} on {{ longDate(standard.approval.approvedAt) }} ·
        locked
      </span>
    </PageHeader>

    <main v-if="standard" class="mx-auto max-w-[760px] px-6 py-8">
      <p v-if="failure" role="alert" class="mb-4 rounded-xl border border-red/40 bg-white px-4 py-3">
        {{ failure }}
      </p>

      <section class="rounded-xl border border-line bg-white" aria-label="Standard record" data-test="record">
        <details class="border-b border-line px-5 py-3">
          <summary class="flex cursor-pointer items-center gap-4">
            <span :class="[mono, 'w-56']">Baseline</span
            ><span class="font-mono text-[12px]">{{ baselineName }}</span>
          </summary>
          <p v-if="standard.approval" class="mt-2 pl-60 font-mono text-[11px] break-all text-mu">
            Fingerprint {{ standard.approval.baselineFingerprint }}
          </p>
          <p v-else class="mt-2 pl-60 text-[13px] text-mu">Its wording becomes your standard.</p>
        </details>
        <details class="border-b border-line px-5 py-3">
          <summary class="flex cursor-pointer items-center gap-4">
            <span :class="[mono, 'w-56']">Compared with</span><span>{{ comparison.length }} files</span>
          </summary>
          <ul class="mt-2 grid gap-1 pl-60 font-mono text-[12px]">
            <li v-for="f in comparison" :key="f.fileId">{{ f.fileName }}</li>
          </ul>
        </details>
        <details class="border-b border-line px-5 py-3">
          <summary class="flex cursor-pointer items-center gap-4">
            <span :class="[mono, 'w-56']">Blanks</span
            ><span data-test="blank-count">{{ blanks.length }}</span>
          </summary>
          <ul class="mt-2 grid gap-1 pl-60 text-[13px]">
            <li v-for="d in blanks" :key="d.termId">{{ label(d.field) }}</li>
          </ul>
        </details>
        <details class="border-b border-line px-5 py-3" open>
          <summary class="flex cursor-pointer items-center gap-4">
            <span :class="[mono, 'w-56']">Confirmed on every contract</span
            ><span>{{ sensitive.length }}</span>
          </summary>
          <ul class="mt-2 grid gap-1 pl-60 text-[13px]">
            <li v-for="d in sensitive" :key="d.termId">
              {{ label(d.field) }} · standard value
              <span class="font-semibold">{{ d.standardValue ? `${d.standardValue}%` : 'not set' }}</span>
            </li>
          </ul>
        </details>
        <details class="border-b border-line px-5 py-3">
          <summary class="flex cursor-pointer items-center gap-4">
            <span :class="[mono, 'w-56']">What comparison cannot see</span
            ><span>{{ standard.limits.length }}</span>
          </summary>
          <ul class="mt-2 grid gap-1 pl-60 text-[13px]">
            <li v-for="l in standard.limits" :key="l">{{ l }}</li>
          </ul>
        </details>
        <div class="flex items-center gap-4 px-5 py-3">
          <span :class="[mono, 'w-56']">Signature dates</span><span>Left empty for signing</span>
        </div>
      </section>

      <section class="mt-6 rounded-xl border border-line bg-white p-5">
        <label class="flex items-start gap-3">
          <input
            v-if="!approved"
            v-model="confirmed"
            type="checkbox"
            class="mt-1 h-4 w-4 shrink-0 accent-blue"
            data-test="wording-confirmed"
          />
          <span v-else class="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-green" />
          <span>{{ standard.approval?.wordingStatement ?? standard.wordingStatement }}</span>
        </label>
      </section>
    </main>

    <ActionBar>
      <template #left>
        <template v-if="approved"
          ><span class="h-2 w-2 rounded-full bg-green" />Your standard is locked</template
        >
        <template v-else-if="missing.length"
          ><span class="h-2 w-2 rounded-full bg-amber" />{{ missing.join(' · ') }}</template
        >
        <template v-else><span class="h-2 w-2 rounded-full bg-green" />Ready to approve</template>
      </template>
      <template v-if="approved">
        <RouterLink to="/" :class="secondary">Home</RouterLink>
        <button
          type="button"
          :class="primary"
          :disabled="busy"
          data-test="start-contract"
          @click="startContract"
        >
          Start a new contract
        </button>
      </template>
      <template v-else>
        <RouterLink :to="{ name: 'standard-blanks', params: { id } }" :class="secondary"
          >Back to the blanks</RouterLink
        >
        <button
          type="button"
          :class="primary"
          :disabled="missing.length > 0 || busy"
          data-test="approve"
          @click="approve"
        >
          Approve and lock the standard
        </button>
      </template>
    </ActionBar>
  </div>
</template>
