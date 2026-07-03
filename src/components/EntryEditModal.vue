<script setup lang="ts">
import { reactive, ref, watch, onMounted } from 'vue'
import ModalDialog from './ModalDialog.vue'
import DurationInput from './DurationInput.vue'
import { parseDuration } from '../utils/duration'
import { useClientsStore } from '../stores/clients'
import { useProjectsStore } from '../stores/projects'
import { useTimeEntriesStore } from '../stores/timeEntries'
import type { EnrichedTimeEntry } from '../types/database'

const props = defineProps<{
  entry?: EnrichedTimeEntry | null
  defaultDate?: string
  defaultProjectId?: string
}>()

const emit = defineEmits<{ close: []; saved: [] }>()

const clientsStore = useClientsStore()
const projectsStore = useProjectsStore()
const entriesStore = useTimeEntriesStore()

const isEdit = !!props.entry
const saving = ref(false)
const error = ref<string | null>(null)
const durationStr = ref('')

const form = reactive({
  clientId: '',
  projectId: '',
  date: props.defaultDate ?? '',
  notes: '',
})

onMounted(async () => {
  if (clientsStore.clients.length === 0) await clientsStore.fetchAll()

  if (props.entry) {
    const e = props.entry
    form.clientId = e.project.client_id
    form.projectId = e.project_id
    form.date = e.date
    form.notes = e.notes ?? ''
    durationStr.value = `${Math.floor(e.duration_minutes / 60)}:${String(e.duration_minutes % 60).padStart(2, '0')}`
    await projectsStore.fetchForClient(form.clientId)
  } else if (props.defaultProjectId) {
    const project = await projectsStore.fetchOne(props.defaultProjectId)
    if (project) {
      form.clientId = project.client_id
      form.projectId = project.id
      await projectsStore.fetchForClient(form.clientId)
    }
  }
})

watch(
  () => form.clientId,
  async (id) => {
    if (!id) return
    await projectsStore.fetchForClient(id)
    if (!projectsStore.projects.some((p) => p.id === form.projectId)) {
      form.projectId = ''
    }
  },
)

const durationMinutes = ref(props.entry?.duration_minutes ?? 0)

function onDurationCommit(mins: number) {
  durationMinutes.value = mins
}

async function save() {
  saving.value = true
  error.value = null
  const parsed = parseDuration(durationStr.value)
  if (parsed !== null) durationMinutes.value = parsed
  try {
    if (isEdit && props.entry) {
      await entriesStore.updateEntry(props.entry.id, {
        projectId: form.projectId,
        date: form.date,
        durationMinutes: durationMinutes.value,
        notes: form.notes,
      })
    } else {
      await entriesStore.createManualEntry({
        projectId: form.projectId,
        date: form.date,
        durationMinutes: durationMinutes.value,
        notes: form.notes,
      })
    }
    emit('saved')
    emit('close')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Save failed'
  } finally {
    saving.value = false
  }
}

const locked = props.entry ? entriesStore.isLocked(props.entry) : false
</script>

<template>
  <ModalDialog :title="isEdit ? 'Edit entry' : 'New entry'" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="save">
      <div>
        <label class="label">Client</label>
        <select v-model="form.clientId" class="input" required :disabled="locked">
          <option value="" disabled>Select client</option>
          <option v-for="c in clientsStore.clients.filter((x) => !x.archived_at)" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select>
      </div>
      <div>
        <label class="label">Project</label>
        <select v-model="form.projectId" class="input" required :disabled="locked || !form.clientId">
          <option value="" disabled>Select project</option>
          <option
            v-for="p in projectsStore.projects.filter((x) => !x.archived_at && x.client_id === form.clientId)"
            :key="p.id"
            :value="p.id"
          >
            {{ p.name }}
          </option>
        </select>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label">Date</label>
          <input v-model="form.date" type="date" class="input" required :disabled="locked" />
        </div>
        <div>
          <label class="label">Duration</label>
          <DurationInput
            v-model="durationStr"
            :disabled="locked"
            @commit="onDurationCommit"
          />
        </div>
      </div>
      <div>
        <label class="label">Notes</label>
        <textarea
          v-model="form.notes"
          class="input min-h-[4rem]"
          :disabled="locked"
          placeholder="What did you work on?"
        />
      </div>

      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn-secondary" @click="emit('close')">Cancel</button>
        <button type="submit" class="btn-primary" :disabled="saving || locked || !form.projectId">
          {{ saving ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
