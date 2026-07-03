<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import WeekGridCell from '../components/WeekGridCell.vue'
import WeekCellPopover from '../components/WeekCellPopover.vue'
import EntryEditModal from '../components/EntryEditModal.vue'
import ModalDialog from '../components/ModalDialog.vue'
import { useClientsStore } from '../stores/clients'
import { useProjectsStore } from '../stores/projects'
import { useTimeEntriesStore } from '../stores/timeEntries'
import {
  addDays,
  todayInDenver,
  weekDaysMonday,
  weekStartMonday,
  weekdayShort,
} from '../utils/datetime'
import { formatDuration } from '../utils/duration'
import { formatMoney } from '../utils/money'
import { effectiveAmount } from '../utils/entries'
import {
  buildWeekRows,
  cellHasRunning,
  cellMinutes,
  entriesForCell,
  type WeekRow,
} from '../utils/week'
import { comboKey } from '../types/database'
import type { EnrichedTimeEntry } from '../types/database'

const entriesStore = useTimeEntriesStore()
const clientsStore = useClientsStore()
const projectsStore = useProjectsStore()

const anchorDate = ref(todayInDenver())
const extraRows = ref<WeekRow[]>([])
const showMoney = ref(false)
const showAddRow = ref(false)
const popoverEntries = ref<EnrichedTimeEntry[] | null>(null)
const editingEntry = ref<EnrichedTimeEntry | null>(null)
const showEditModal = ref(false)

const addRowForm = ref({ clientId: '', projectId: '' })

const today = computed(() => todayInDenver())
const weekStart = computed(() => weekStartMonday(anchorDate.value))
const weekDays = computed(() => weekDaysMonday(anchorDate.value))

async function load() {
  const days = weekDays.value
  await entriesStore.fetchForRange(days[0], days[6])
}

onMounted(load)
watch(anchorDate, load)

const rows = computed(() => buildWeekRows(entriesStore.entries, extraRows.value))

const rowTotals = computed(() => {
  const live = entriesStore.liveElapsedMinutes
  const running = entriesStore.runningTimer
  return Object.fromEntries(
    rows.value.map((row) => {
      const mins = weekDays.value.reduce(
        (s, d) => s + cellMinutes(entriesStore.entries, row, d, running, live, today.value),
        0,
      )
      const dollars = weekDays.value.reduce((s, d) => {
        const staticAmt = entriesForCell(entriesStore.entries, row, d).reduce(
          (a, e) => a + (e.snapshot_amount ?? 0),
          0,
        )
        const runAmt =
          running &&
          running.project_id === row.projectId &&
          running.date === d &&
          d === today.value
            ? effectiveAmount(running, live, today.value)
            : 0
        return s + staticAmt + runAmt
      }, 0)
      return [row.key, { mins, dollars }]
    }),
  )
})

const dayTotals = computed(() => {
  const live = entriesStore.liveElapsedMinutes
  const running = entriesStore.runningTimer
  return Object.fromEntries(
    weekDays.value.map((d) => {
      const mins = rows.value.reduce(
        (s, row) => s + cellMinutes(entriesStore.entries, row, d, running, live, today.value),
        0,
      )
      const dollars = rows.value.reduce((s, row) => {
        const staticAmt = entriesForCell(entriesStore.entries, row, d).reduce(
          (a, e) => a + (e.snapshot_amount ?? 0),
          0,
        )
        const runAmt =
          running &&
          running.project_id === row.projectId &&
          running.date === d &&
          d === today.value
            ? effectiveAmount(running, live, today.value)
            : 0
        return s + staticAmt + runAmt
      }, 0)
      return [d, { mins, dollars }]
    }),
  )
})

const weekTotal = computed(() => {
  const mins = Object.values(dayTotals.value).reduce((s, t) => s + t.mins, 0)
  const dollars = Object.values(dayTotals.value).reduce((s, t) => s + t.dollars, 0)
  return { mins, dollars }
})

function goPrevWeek() {
  anchorDate.value = addDays(weekStart.value, -7)
}
function goNextWeek() {
  anchorDate.value = addDays(weekStart.value, 7)
}
function goThisWeek() {
  anchorDate.value = todayInDenver()
}

async function onCellCreate(row: WeekRow, date: string, minutes: number) {
  await entriesStore.createManualEntry({ projectId: row.projectId, date, durationMinutes: minutes })
  await load()
}

async function onCellUpdate(_row: WeekRow, _date: string, entryId: string, minutes: number) {
  await entriesStore.updateEntry(entryId, { durationMinutes: minutes })
  await load()
}

function openPopover(row: WeekRow, date: string) {
  popoverEntries.value = entriesForCell(entriesStore.entries, row, date)
}

function onPopoverEdit(entry: EnrichedTimeEntry) {
  popoverEntries.value = null
  editingEntry.value = entry
  showEditModal.value = true
}

async function onPopoverDeleted() {
  popoverEntries.value = null
  await load()
}

async function onEditSaved() {
  showEditModal.value = false
  await load()
}

async function openAddRow() {
  if (clientsStore.clients.length === 0) await clientsStore.fetchAll()
  addRowForm.value = { clientId: '', projectId: '' }
  showAddRow.value = true
}

async function onAddRowClient() {
  addRowForm.value.projectId = ''
  if (addRowForm.value.clientId) {
    await projectsStore.fetchForClient(addRowForm.value.clientId)
  }
}

function confirmAddRow() {
  const { projectId } = addRowForm.value
  if (!projectId) return
  const project = projectsStore.projects.find((p) => p.id === projectId)
  const client = clientsStore.clients.find((c) => c.id === addRowForm.value.clientId)
  if (!project || !client) return
  const key = comboKey(projectId)
  if (!extraRows.value.some((r) => r.key === key)) {
    extraRows.value.push({
      key,
      projectId,
      projectName: project.name,
      clientName: client.name,
    })
  }
  showAddRow.value = false
}

function cellLocked(row: WeekRow, date: string): boolean {
  const list = entriesForCell(entriesStore.entries, row, date)
  if (list.length === 1) return entriesStore.isLocked(list[0])
  return false
}
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <button class="btn-secondary" @click="goPrevWeek">←</button>
        <button class="btn-secondary" @click="goThisWeek">This week</button>
        <button class="btn-secondary" @click="goNextWeek">→</button>
        <span class="ml-2 text-sm text-neutral-600">
          {{ weekDays[0] }} — {{ weekDays[6] }}
        </span>
      </div>
      <div class="flex gap-2">
        <button class="btn-secondary" @click="showMoney = !showMoney">
          {{ showMoney ? 'Hide $' : 'Show $' }}
        </button>
        <button class="btn-primary" @click="openAddRow">Add row</button>
      </div>
    </div>

    <div class="overflow-x-auto card">
      <table class="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr class="border-b border-neutral-200 bg-neutral-50">
            <th class="px-3 py-2 text-left font-semibold">Client / Project</th>
            <th
              v-for="d in weekDays"
              :key="d"
              class="border-l border-neutral-200 px-1 py-2 text-center text-xs font-semibold"
              :class="{ 'bg-sky-100': d === today }"
            >
              {{ weekdayShort(d) }}
            </th>
            <th class="border-l border-neutral-200 px-2 py-2 text-center text-xs font-semibold">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td :colspan="9" class="px-4 py-8 text-center text-neutral-500">
              No entries this week. Add a row or log time.
            </td>
          </tr>
          <tr v-for="row in rows" :key="row.key" class="border-t border-neutral-100">
            <td class="max-w-[12rem] px-3 py-2 align-top">
              <div class="truncate font-medium">{{ row.clientName }}</div>
              <div class="truncate text-xs text-neutral-500">
                {{ row.projectName }}
              </div>
            </td>
            <WeekGridCell
              v-for="d in weekDays"
              :key="d"
              :row="row"
              :date="d"
              :entries="entriesStore.entries"
              :display-minutes="
                cellMinutes(
                  entriesStore.entries,
                  row,
                  d,
                  entriesStore.runningTimer,
                  entriesStore.liveElapsedMinutes,
                  today,
                )
              "
              :has-running="
                cellHasRunning(entriesStore.runningTimer, row, d, today)
              "
              :today-denver="today"
              :disabled="cellLocked(row, d) || cellHasRunning(entriesStore.runningTimer, row, d, today)"
              @create="onCellCreate(row, d, $event)"
              @update="(entryId, minutes) => onCellUpdate(row, d, entryId, minutes)"
              @open-popover="openPopover(row, d)"
            />
            <td class="border border-neutral-200 px-2 py-2 text-center align-middle">
              <div class="font-mono text-xs tabular-nums">
                {{ formatDuration(rowTotals[row.key]?.mins ?? 0) }}
              </div>
              <div v-if="showMoney" class="text-[10px] text-neutral-500">
                {{ formatMoney(rowTotals[row.key]?.dollars ?? 0) }}
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t-2 border-neutral-300 bg-neutral-50 font-semibold">
            <td class="px-3 py-2">Total</td>
            <td
              v-for="d in weekDays"
              :key="d"
              class="border border-neutral-200 px-1 py-2 text-center"
              :class="{ 'bg-sky-100': d === today }"
            >
              <div class="font-mono text-xs tabular-nums">
                {{ formatDuration(dayTotals[d]?.mins ?? 0) }}
              </div>
              <div v-if="showMoney" class="text-[10px] font-normal text-neutral-500">
                {{ formatMoney(dayTotals[d]?.dollars ?? 0) }}
              </div>
            </td>
            <td class="border border-neutral-200 px-2 py-2 text-center">
              <div class="font-mono text-xs tabular-nums">
                {{ formatDuration(weekTotal.mins) }}
              </div>
              <div v-if="showMoney" class="text-[10px] font-normal text-neutral-500">
                {{ formatMoney(weekTotal.dollars) }}
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <WeekCellPopover
      v-if="popoverEntries"
      :entries="popoverEntries"
      @close="popoverEntries = null"
      @edit="onPopoverEdit"
      @deleted="onPopoverDeleted"
    />

    <EntryEditModal
      v-if="showEditModal"
      :entry="editingEntry"
      @close="showEditModal = false"
      @saved="onEditSaved"
    />

    <ModalDialog v-if="showAddRow" title="Add row" @close="showAddRow = false">
      <form class="space-y-4" @submit.prevent="confirmAddRow">
        <div>
          <label class="label">Client</label>
          <select v-model="addRowForm.clientId" class="input" required @change="onAddRowClient">
            <option value="" disabled>Select</option>
            <option v-for="c in clientsStore.clients.filter((x) => !x.archived_at)" :key="c.id" :value="c.id">
              {{ c.name }}
            </option>
          </select>
        </div>
        <div>
          <label class="label">Project</label>
          <select
            v-model="addRowForm.projectId"
            class="input"
            required
            :disabled="!addRowForm.clientId"
          >
            <option value="" disabled>Select</option>
            <option
              v-for="p in projectsStore.projects.filter((x) => !x.archived_at)"
              :key="p.id"
              :value="p.id"
            >
              {{ p.name }}
            </option>
          </select>
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" class="btn-secondary" @click="showAddRow = false">Cancel</button>
          <button type="submit" class="btn-primary">Add</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>
