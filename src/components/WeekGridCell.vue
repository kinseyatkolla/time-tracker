<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatDuration, parseDuration } from '../utils/duration'
import { entriesForCell } from '../utils/week'
import type { EnrichedTimeEntry } from '../types/database'
import type { WeekRow } from '../utils/week'

const props = defineProps<{
  row: WeekRow
  date: string
  entries: EnrichedTimeEntry[]
  displayMinutes: number
  hasRunning: boolean
  todayDenver: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  create: [minutes: number]
  update: [entryId: string, minutes: number]
  openPopover: []
}>()

const editing = ref(false)
const draft = ref('')

const cellEntries = computed(() =>
  entriesForCell(props.entries, props.row, props.date),
)

const isMulti = computed(() => cellEntries.value.length > 1)
const isEmpty = computed(
  () => cellEntries.value.length === 0 && !props.hasRunning,
)
const readOnly = computed(() => props.disabled || props.hasRunning || isMulti.value)

const displayValue = computed(() => {
  if (props.displayMinutes === 0 && !props.hasRunning) return ''
  return formatDuration(props.displayMinutes)
})

watch(displayValue, (v) => {
  if (!editing.value) draft.value = v
})

function onFocus() {
  if (readOnly.value) {
    if (isMulti.value) emit('openPopover')
    return
  }
  editing.value = true
  draft.value = displayValue.value
}

function onBlur() {
  if (!editing.value) return
  editing.value = false
  const mins = parseDuration(draft.value)
  if (mins === null) {
    draft.value = displayValue.value
    return
  }
  if (isEmpty.value && mins > 0) {
    emit('create', mins)
  } else if (cellEntries.value.length === 1) {
    emit('update', cellEntries.value[0].id, mins)
  }
  draft.value = formatDuration(mins)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
}
</script>

<template>
  <td
    class="border border-neutral-200 p-0 text-center align-middle"
    :class="{
      'bg-sky-50': date === todayDenver,
      'ring-2 ring-inset ring-green-400': hasRunning,
    }"
  >
    <button
      v-if="readOnly"
      type="button"
      class="w-full px-1 py-2 font-mono text-xs tabular-nums hover:bg-neutral-50"
      :class="{ 'text-green-700': hasRunning, 'cursor-default': disabled && !isMulti }"
      @click="isMulti ? emit('openPopover') : undefined"
    >
      {{ displayValue || '—' }}
    </button>
    <input
      v-else
      :value="editing ? draft : displayValue"
      type="text"
      class="w-full border-0 bg-transparent px-1 py-2 text-center font-mono text-xs tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-ink"
      :placeholder="isEmpty ? '—' : ''"
      @focus="onFocus"
      @input="draft = ($event.target as HTMLInputElement).value; editing = true"
      @blur="onBlur"
      @keydown="onKeydown"
    />
  </td>
</template>
