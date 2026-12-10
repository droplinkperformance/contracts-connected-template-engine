<script setup lang="ts">
defineProps<{ crumb?: string; title: string }>();
</script>

<template>
  <div class="border-b border-line bg-white">
    <div class="mx-auto flex max-w-[1440px] items-center gap-6 px-6 py-4">
      <div class="min-w-0 flex-1">
        <p v-if="crumb" class="text-[13px] text-mu">{{ crumb }}</p>
        <div class="mt-0.5 flex items-center gap-3">
          <h1 class="truncate text-[22px] font-bold tracking-tight">{{ title }}</h1>
          <slot name="badge" />
        </div>
      </div>
      <slot />
    </div>
  </div>
</template>
