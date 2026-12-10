<script setup lang="ts">
// Home (screens.md section 5): the standard and the contracts, or one sentence and Create your standard.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, longDate, type ContractSummary, type StandardSummary } from '../api';
import StateBadge from '../components/StateBadge.vue';
import { mono, primary, secondary } from '../components/buttons';

const router = useRouter();
const standards = ref<StandardSummary[] | null>(null);
const contracts = ref<ContractSummary[]>([]);
const error = ref<string | null>(null);
const busy = ref(false);

const approved = computed(() => standards.value?.find((s) => s.status === 'approved') ?? null);
const draft = computed(() => standards.value?.find((s) => s.status === 'draft') ?? null);

onMounted(async () => {
  try {
    [standards.value, contracts.value] = await Promise.all([
      api.get<StandardSummary[]>('/api/standards'),
      api.get<ContractSummary[]>('/api/contracts'),
    ]);
  } catch {
    error.value = 'Your contracts could not be loaded. Try again in a moment.';
  }
});

async function startContract() {
  if (!approved.value) return;
  busy.value = true;
  try {
    const { contractId } = await api.post<{ contractId: string }>('/api/contracts', {
      standardId: approved.value.id,
    });
    await router.push({ name: 'deal', params: { id: contractId } });
  } catch {
    error.value = 'The contract could not be started. Try again in a moment.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="mx-auto max-w-[960px] px-6 py-10">
    <div class="flex items-end justify-between gap-6">
      <div>
        <h1 class="text-[28px] font-bold tracking-tight">Your contracts</h1>
        <p class="mt-1 text-mu">From your past subcontracts to a contract that is ready to send.</p>
      </div>
      <button
        v-if="approved"
        type="button"
        :class="primary"
        :disabled="busy"
        data-test="start-contract"
        @click="startContract"
      >
        Start a new contract
      </button>
    </div>

    <p v-if="error" role="alert" class="mt-6 rounded-xl border border-red/40 bg-white px-4 py-3">
      {{ error }}
    </p>

    <div v-if="standards === null && !error" class="mt-8 grid gap-3" aria-busy="true">
      <div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-xl bg-ground2" />
    </div>

    <section
      v-else-if="standards && !approved"
      class="mt-8 rounded-xl border border-line bg-white p-8 text-center"
      data-test="empty"
    >
      <p class="text-[16px]">Start by turning two or more of your past subcontracts into your standard.</p>
      <RouterLink
        :to="draft ? { name: 'standard-blanks', params: { id: draft.id } } : { name: 'standard-files' }"
        :class="[primary, 'mt-5 inline-block']"
        data-test="create-standard"
      >
        {{ draft ? 'Continue your standard' : 'Create your standard' }}
      </RouterLink>
    </section>

    <template v-else-if="approved">
      <section
        class="mt-8 flex items-center gap-4 rounded-xl border border-line bg-white px-5 py-4"
        data-test="standard"
      >
        <span :class="mono">Your standard</span>
        <span class="font-mono text-[12px]">{{ approved.baselineFileName }}</span>
        <span class="flex-1" />
        <span class="text-[13px] text-mu"
          >Approved {{ approved.approvedAt ? longDate(approved.approvedAt) : '' }}</span
        >
        <RouterLink :to="{ name: 'standard-approve', params: { id: approved.id } }" :class="secondary"
          >View</RouterLink
        >
      </section>

      <section class="mt-6 rounded-xl border border-line bg-white" aria-label="Contracts">
        <h2 :class="[mono, 'border-b border-line px-5 py-3']">Contracts</h2>
        <p v-if="!contracts.length" class="px-5 py-6 text-mu">No contracts yet.</p>
        <ul v-else>
          <li v-for="c in contracts" :key="c.id" class="border-b border-line last:border-b-0">
            <RouterLink
              :to="{ name: c.state === 'draft' ? 'deal' : 'ready', params: { id: c.id } }"
              class="flex items-center gap-4 px-5 py-3 hover:bg-ground"
              data-test="contract"
            >
              <span class="flex-1 font-semibold">{{ c.subcontractor || 'New contract' }}</span>
              <span class="font-mono text-[12px] text-mu">{{ c.number }}</span>
              <span class="w-28 text-right text-[13px] text-mu">{{ longDate(c.createdAt) }}</span>
              <StateBadge :state="c.state" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>
