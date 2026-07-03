<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    @click.self="emit('close')"
  >
    <div class="card w-full max-w-md overflow-hidden">
      <div class="brand-bar" />
      <div class="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
        <h2 class="text-base font-semibold">{{ title }}</h2>
        <button class="btn-ghost -mr-2 px-2 py-1" @click="emit('close')" aria-label="Close">✕</button>
      </div>
      <div class="p-5">
        <slot />
      </div>
    </div>
  </div>
</template>
