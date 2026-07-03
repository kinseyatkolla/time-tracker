<script setup lang="ts">
import ModalDialog from './ModalDialog.vue'
import LockedEntryBadge from './LockedEntryBadge.vue'
import { formatDuration } from '../utils/duration'
import { formatMoney } from '../utils/money'
import { useTimeEntriesStore } from '../stores/timeEntries'
import type { EnrichedTimeEntry } from '../types/database'

defineProps<{
  entries: EnrichedTimeEntry[]
}>()

const emit = defineEmits<{
  close: []
  edit: [entry: EnrichedTimeEntry]
  deleted: []
}>()

const entriesStore = useTimeEntriesStore()

async function onDelete(entry: EnrichedTimeEntry) {
  if (entriesStore.isLocked(entry)) return
  if (!confirm('Delete this entry?')) return
  await entriesStore.deleteEntry(entry.id)
  emit('deleted')
}
</script>

<template>
  <ModalDialog title="Entries" @close="emit('close')">
    <div class="space-y-3">
      <div
        v-for="entry in entries"
        :key="entry.id"
        class="rounded-md border border-neutral-200 p-3"
      >
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="text-sm font-medium">
              {{ formatDuration(entry.duration_minutes) }}
              <span class="text-neutral-400">·</span>
              {{ formatMoney(entry.snapshot_amount) }}
            </div>
            <p v-if="entry.notes" class="mt-1 text-sm text-neutral-600">{{ entry.notes }}</p>
            <LockedEntryBadge v-if="entriesStore.isLocked(entry)" class="mt-1" :entry="entry" />
          </div>
          <div v-if="!entriesStore.isLocked(entry)" class="flex gap-1">
            <button class="btn-ghost text-xs" @click="emit('edit', entry)">Edit</button>
            <button class="btn-ghost text-xs text-red-600" @click="onDelete(entry)">Delete</button>
          </div>
        </div>
      </div>
    </div>
  </ModalDialog>
</template>
