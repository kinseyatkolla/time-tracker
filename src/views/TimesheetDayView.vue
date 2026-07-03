<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import LockedEntryBadge from '../components/LockedEntryBadge.vue'
import EntryEditModal from '../components/EntryEditModal.vue'
import { useTimeEntriesStore } from '../stores/timeEntries'
import { addDays, formatDisplayDate, todayInDenver } from '../utils/datetime'
import { formatDuration } from '../utils/duration'
import { formatMoney } from '../utils/money'
import { effectiveAmount, effectiveMinutes } from '../utils/entries'
import type { EnrichedTimeEntry } from '../types/database'

const entriesStore = useTimeEntriesStore()
const selectedDate = ref(todayInDenver())
const showEntryModal = ref(false)
const editingEntry = ref<EnrichedTimeEntry | null>(null)
const today = todayInDenver()

async function load() {
  await entriesStore.fetchForDate(selectedDate.value)
}

onMounted(load)
watch(selectedDate, load)

const dayEntries = computed(() => entriesStore.entries)

const dayTotalMinutes = computed(() => {
  const live = entriesStore.liveElapsedMinutes
  return dayEntries.value.reduce((sum, e) => sum + effectiveMinutes(e, live, today), 0)
})

const dayTotalDollars = computed(() => {
  const live = entriesStore.liveElapsedMinutes
  return dayEntries.value.reduce((sum, e) => sum + effectiveAmount(e, live, today), 0)
})

function goPrev() {
  selectedDate.value = addDays(selectedDate.value, -1)
}
function goNext() {
  selectedDate.value = addDays(selectedDate.value, 1)
}
function goToday() {
  selectedDate.value = todayInDenver()
}

function openNew() {
  editingEntry.value = null
  showEntryModal.value = true
}

function openEdit(entry: EnrichedTimeEntry) {
  editingEntry.value = entry
  showEntryModal.value = true
}

async function onDelete(entry: EnrichedTimeEntry) {
  if (entriesStore.isLocked(entry)) return
  if (!confirm('Delete this time entry?')) return
  await entriesStore.deleteEntry(entry.id)
  await load()
}

async function onStart(entry: EnrichedTimeEntry) {
  await entriesStore.startTimer(entry.project_id)
}

async function onSaved() {
  showEntryModal.value = false
  await load()
}
</script>

<template>
  <div>
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <button class="btn-secondary" @click="goPrev">←</button>
        <button class="btn-secondary" @click="goToday">Today</button>
        <button class="btn-secondary" @click="goNext">→</button>
        <h2 class="ml-2 text-lg font-semibold">{{ formatDisplayDate(selectedDate) }}</h2>
      </div>
      <button class="btn-primary" @click="openNew">Add entry</button>
    </div>

    <p v-if="entriesStore.loading" class="text-sm text-neutral-500">Loading…</p>

    <div v-else-if="dayEntries.length === 0" class="card p-8 text-center text-sm text-neutral-500">
      No entries for this day.
    </div>

    <div v-else class="card divide-y divide-neutral-100">
      <div
        v-for="entry in dayEntries"
        :key="entry.id"
        class="flex items-start justify-between gap-4 px-5 py-4"
        :class="{ 'bg-green-50/50': entry.is_running }"
      >
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-semibold">
              {{ entry.project.client.name }} · {{ entry.project.name }}
            </span>
            <span v-if="entry.is_running" class="badge bg-green-100 text-green-800">Running</span>
            <LockedEntryBadge v-if="entriesStore.isLocked(entry)" :entry="entry" />
          </div>
          <p v-if="entry.notes" class="mt-1 text-sm text-neutral-600">{{ entry.notes }}</p>
          <div class="mt-1 text-sm text-neutral-500">
            <span class="font-mono tabular-nums">
              {{
                entry.is_running && entry.date === today
                  ? formatDuration(entriesStore.liveElapsedMinutes)
                  : formatDuration(entry.duration_minutes)
              }}
            </span>
            <span class="mx-1">·</span>
            <span>
              {{
                formatMoney(
                  entry.is_running && entry.date === today
                    ? effectiveAmount(entry, entriesStore.liveElapsedMinutes, today)
                    : entry.snapshot_amount,
                )
              }}
            </span>
          </div>
        </div>
        <div class="flex shrink-0 gap-2">
          <button
            v-if="!entriesStore.isLocked(entry)"
            class="btn-secondary"
            :disabled="entry.is_running"
            @click="onStart(entry)"
          >
            Start
          </button>
          <button
            v-if="!entriesStore.isLocked(entry)"
            class="btn-ghost"
            :disabled="entry.is_running"
            @click="openEdit(entry)"
          >
            Edit
          </button>
          <button
            v-if="!entriesStore.isLocked(entry)"
            class="btn-ghost text-red-600"
            :disabled="entry.is_running"
            @click="onDelete(entry)"
          >
            Delete
          </button>
        </div>
      </div>
    </div>

    <div class="mt-6 card px-5 py-4">
      <div class="flex justify-between text-sm">
        <span class="font-semibold">Day total</span>
        <span>
          <span class="font-mono tabular-nums">{{ formatDuration(dayTotalMinutes) }}</span>
          <span class="mx-2 text-neutral-300">|</span>
          <span>{{ formatMoney(dayTotalDollars) }}</span>
        </span>
      </div>
    </div>

    <EntryEditModal
      v-if="showEntryModal"
      :entry="editingEntry"
      :default-date="selectedDate"
      @close="showEntryModal = false"
      @saved="onSaved"
    />
  </div>
</template>
