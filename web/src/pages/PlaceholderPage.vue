<script setup lang="ts">
// Placeholder for the Deal and Ready screens until slices 7 and 8.
defineProps<{ id: string }>();
</script>

<template>
  <main class="mx-auto max-w-3xl p-10">
    <p class="text-mu">This screen is built in a later slice.</p>
    <RouterLink :to="{ name: 'review', params: { id } }" class="mt-4 inline-block font-semibold text-blue"
      >Back to Review</RouterLink
    >
  </main>
</template>
