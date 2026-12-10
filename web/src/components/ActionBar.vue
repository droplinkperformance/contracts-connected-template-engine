<template>
  <div class="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
    <div class="mx-auto flex max-w-[1440px] items-center gap-4 px-6 py-3">
      <span class="flex items-center gap-2 text-[13px]" data-test="left"><slot name="left" /></span>
      <span class="flex-1" />
      <slot />
    </div>
  </div>
</template>
