<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import ModalDialog from './ModalDialog.vue'
import { useClientsStore } from '../stores/clients'
import { useProjectsStore } from '../stores/projects'
import { useTimeEntriesStore } from '../stores/timeEntries'
import type { RecentCombo } from '../stores/timeEntries'

const emit = defineEmits<{ close: []; started: [] }>()

const clientsStore = useClientsStore()
const projectsStore = useProjectsStore()
const entriesStore = useTimeEntriesStore()

const recents = ref<RecentCombo[]>([])
const selectedClientId = ref('')
const selectedProjectId = ref('')
const starting = ref(false)
const error = ref<string | null>(null)

const activeClients = computed(() =>
  clientsStore.clients.filter((c) => !c.archived_at),
)

const activeProjects = computed(() =>
  projectsStore.projects.filter((p) => !p.archived_at && p.client_id === selectedClientId.value),
)

onMounted(async () => {
  if (clientsStore.clients.length === 0) await clientsStore.fetchAll()
  recents.value = await entriesStore.fetchRecentCombos()
})

async function onClientChange() {
  selectedProjectId.value = ''
  if (selectedClientId.value) {
    await projectsStore.fetchForClient(selectedClientId.value)
  }
}

async function pickRecent(combo: RecentCombo) {
  selectedClientId.value =
    clientsStore.clients.find((c) => c.name === combo.clientName)?.id ?? ''
  if (selectedClientId.value) {
    await projectsStore.fetchForClient(selectedClientId.value)
    selectedProjectId.value = combo.projectId
  }
}

async function start() {
  if (!selectedProjectId.value) return
  starting.value = true
  error.value = null
  try {
    await entriesStore.startTimer(selectedProjectId.value)
    emit('started')
    emit('close')
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to start timer'
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <ModalDialog title="Start timer" @close="emit('close')">
    <div v-if="recents.length" class="mb-5">
      <p class="label">Recent</p>
      <div class="space-y-1">
        <button
          v-for="combo in recents"
          :key="combo.projectId"
          type="button"
          class="btn-secondary w-full justify-start text-left"
          @click="pickRecent(combo)"
        >
          <span class="truncate">
            {{ combo.clientName }} · {{ combo.projectName }}
          </span>
        </button>
      </div>
    </div>

    <form class="space-y-4" @submit.prevent="start">
      <div>
        <label class="label">Client</label>
        <select v-model="selectedClientId" class="input" required @change="onClientChange">
          <option value="" disabled>Select client</option>
          <option v-for="c in activeClients" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div>
        <label class="label">Project</label>
        <select
          v-model="selectedProjectId"
          class="input"
          required
          :disabled="!selectedClientId"
        >
          <option value="" disabled>Select project</option>
          <option v-for="p in activeProjects" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </div>

      <p v-if="error" class="text-sm text-red-600">{{ error }}</p>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn-secondary" @click="emit('close')">Cancel</button>
        <button type="submit" class="btn-primary" :disabled="starting || !selectedProjectId">
          {{ starting ? 'Starting…' : 'Start' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
