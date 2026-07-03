<script setup lang="ts">
import type { EnrichedTimeEntry } from '../types/database'

defineProps<{
  entry: EnrichedTimeEntry
}>()
</script>

<template>
  <span
    class="inline-flex items-center gap-1 text-xs text-amber-700"
    :title="
      entry.invoice
        ? `Included on invoice #${String(entry.invoice.invoice_number).padStart(4, '0')}`
        : 'Included on an invoice'
    "
  >
    <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fill-rule="evenodd"
        d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
        clip-rule="evenodd"
      />
    </svg>
    <span v-if="entry.invoice">
      Invoice #{{ String(entry.invoice.invoice_number).padStart(4, '0') }}
    </span>
    <span v-else>Locked</span>
  </span>
</template>
