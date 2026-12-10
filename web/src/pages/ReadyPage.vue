<script setup lang="ts">
// Ready (screens.md section 5; BR-24a, 25, 44, 49): the contract is ready to send.
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError, longDate, shortDate, type DeliveryView, type Review } from '../api';
import ActionBar from '../components/ActionBar.vue';
import StateBadge from '../components/StateBadge.vue';
import StatusChip from '../components/StatusChip.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import SendDialog from '../components/SendDialog.vue';
import DocumentViewer from '../components/DocumentViewer.vue';
import { primary, secondary } from '../components/buttons';

const props = defineProps<{ id: string }>();
const router = useRouter();
const review = ref<Review | null>(null);
const failure = ref<string | null>(null);
const confirmChange = ref(false);
const delivery = ref<DeliveryView | null>(null);
const sending = ref(false);
const showSend = ref(false);
const sent = () => review.value?.state === 'simulated_sent';
const lastAttempt = () => delivery.value?.delivery?.attempts.at(-1) ?? null;

async function load() {
  review.value = await api.get<Review>(`/api/contracts/${props.id}/review`);
  delivery.value = await api.get<DeliveryView>(`/api/contracts/${props.id}/delivery`);
}

async function send() {
  sending.value = true;
  failure.value = null;
  try {
    await api.post(`/api/contracts/${props.id}/send`, { confirmed: true });
  } catch (e) {
    failure.value =
      e instanceof ApiError ? e.message : 'The simulated send failed. The contract is still Ready.';
  } finally {
    showSend.value = false;
    sending.value = false;
    await load().catch(() => undefined);
  }
}

const LEVELS: Array<[string, string]> = [
  ['textual', 'Wording outside the blanks unchanged'],
  ['structural', 'Structure unchanged'],
  ['formatting', 'Formatting kept from your standard'],
  ['properties', 'Document title holds this contract’s values'],
  ['leftovers', 'No old values from your files'],
];

onMounted(async () => {
  try {
    await load();
    if (review.value?.state === 'draft') await router.replace({ name: 'review', params: { id: props.id } });
  } catch (e) {
    failure.value = e instanceof ApiError ? e.message : 'This contract could not be loaded.';
  }
});
</script>

<template>
  <div class="pb-28">
    <div class="sticky top-14 z-20 border-b border-line bg-ground/95 backdrop-blur">
      <div v-if="review" class="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-6 py-3">
        <StateBadge :state="review.state" />
        <span v-if="review.readyAt" class="text-[13px] text-mu" data-test="ready-at"
          >Ready since {{ longDate(review.readyAt) }}</span
        >
        <span class="mx-1 h-5 w-px bg-line2" aria-hidden="true" />
        <StatusChip
          label="File check"
          :value="review.fileCheck.passed ? 'Passed' : 'Failed'"
          :tone="review.fileCheck.passed ? 'green' : 'red'"
        >
          <ul class="grid gap-2 text-[13px]">
            <li v-for="[key, text] in LEVELS" :key="key" class="flex items-start gap-2">
              <span
                class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                :class="review.fileCheck.levels?.[key] ? 'bg-green' : 'bg-red'"
              />
              {{ text }}
            </li>
            <li class="flex items-start gap-2 text-mu">
              <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-mu2" />Page appearance not
              checked
            </li>
          </ul>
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
        <span class="flex-1" />
        <span class="text-[13px] text-mu">
          From your standard
          <span class="font-mono text-[12px]">{{ review.legalWording.baselineFileName }}</span>
        </span>
      </div>
    </div>

    <div class="mx-auto max-w-[1440px] px-6">
      <p v-if="failure" role="alert" class="mt-4 rounded-xl border border-red/40 bg-white px-4 py-3">
        {{ failure }}
      </p>
      <section class="mt-4 min-w-0 overflow-x-auto rounded-xl bg-ground2 p-6" aria-label="Your contract">
        <div class="mx-auto max-w-[860px] overflow-hidden rounded-xl bg-white shadow-sm">
          <DocumentViewer
            v-if="review && review.state !== 'draft'"
            :url="`/api/contracts/${id}/file`"
            :layers="[]"
          />
        </div>
      </section>
    </div>

    <ActionBar v-if="review && review.state !== 'draft'">
      <template #left>
        <span class="font-mono text-[12px]" data-test="file-name">{{ review.fileName }}</span>
        <span v-if="sent() && lastAttempt()" class="ml-3 text-[13px] text-mu" data-test="delivery-record">
          Simulated send to {{ delivery?.delivery?.message.to.name }} (fictional) on
          {{ longDate(lastAttempt()!.at) }} · {{ lastAttempt()!.outcome }} · locked
        </span>
        <span
          v-else-if="lastAttempt()?.outcome === 'failed'"
          class="ml-3 text-[13px] text-red"
          data-test="delivery-record"
          >Last simulated send failed; the contract is still Ready.</span
        >
      </template>
      <template v-if="!sent()">
        <button type="button" :class="secondary" data-test="change-value" @click="confirmChange = true">
          Change a value
        </button>
        <button
          type="button"
          :class="secondary"
          :disabled="!delivery?.draft"
          data-test="send"
          @click="showSend = true"
        >
          Send (simulated)
        </button>
      </template>
      <a
        :href="`/api/contracts/${id}/file`"
        :download="review.fileName ?? undefined"
        :class="primary"
        data-test="download"
      >
        Download the Word file
      </a>
    </ActionBar>

    <SendDialog
      v-if="showSend && delivery?.draft"
      :message="delivery.draft"
      :busy="sending"
      @confirm="send"
      @cancel="showSend = false"
    />

    <ConfirmDialog
      v-if="confirmChange"
      title="Change a Ready contract?"
      text="Changing a value returns this contract to Draft. The current file stops being the contract and checks run again."
      confirm="Change and return to Draft"
      cancel="Keep it Ready"
      @confirm="router.push({ name: 'deal', params: { id }, query: { change: '1' } })"
      @cancel="confirmChange = false"
    />
  </div>
</template>
