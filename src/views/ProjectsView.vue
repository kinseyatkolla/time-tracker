<script setup lang="ts">
import { onMounted, reactive, ref, computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
import ModalDialog from '../components/ModalDialog.vue'
import { useClientsStore } from '../stores/clients'
import { useProjectsStore } from '../stores/projects'
import { resolveRate, describeResolvedRate } from '../utils/rates'
import type { Project } from '../types/database'

const route = useRoute()
const clientsStore = useClientsStore()
const store = useProjectsStore()

const clientId = computed(() => route.params.clientId as string)
const client = computed(() => clientsStore.byId(clientId.value))

const showArchived = ref(false)
const visibleProjects = computed(() =>
  showArchived.value ? store.projects : store.projects.filter((p) => !p.archived_at),
)

function projectRateLabel(p: Project): string {
  return describeResolvedRate(
    resolveRate({
      projectHourlyRate: p.hourly_rate,
      clientDefaultRate: client.value?.default_rate ?? null,
    }),
  )
}

const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const form = reactive({ name: '', hourly_rate: '' as string })

function openCreate() {
  editingId.value = null
  form.name = ''
  form.hourly_rate = ''
  formError.value = null
  modalOpen.value = true
}

function openEdit(p: Project) {
  editingId.value = p.id
  form.name = p.name
  form.hourly_rate = p.hourly_rate === null ? '' : String(p.hourly_rate)
  formError.value = null
  modalOpen.value = true
}

async function save() {
  saving.value = true
  formError.value = null
  try {
    const payload = {
      client_id: clientId.value,
      name: form.name.trim(),
      hourly_rate: form.hourly_rate === '' ? null : Number(form.hourly_rate),
    }
    if (editingId.value) await store.update(editingId.value, clientId.value, payload)
    else await store.create(payload)
    modalOpen.value = false
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Save failed.'
  } finally {
    saving.value = false
  }
}

async function toggleArchive(p: Project) {
  await store.setArchived(p.id, clientId.value, !p.archived_at)
}

async function load() {
  if (clientsStore.clients.length === 0) await clientsStore.fetchAll()
  await store.fetchForClient(clientId.value)
}

onMounted(load)
watch(clientId, load)
</script>

<template>
  <PageHeader
    :title="client ? `${client.name} — Projects` : 'Projects'"
    subtitle="Projects can override the client's default rate."
  >
    <template #actions>
      <div class="flex gap-2">
        <RouterLink class="btn-secondary" :to="{ name: 'clients' }">← Clients</RouterLink>
        <button class="btn-primary" @click="openCreate">New project</button>
      </div>
    </template>
  </PageHeader>

  <p v-if="client" class="mb-4 text-sm text-neutral-500">
    Client default rate:
    <span class="font-medium text-neutral-700">{{ describeResolvedRate(resolveRate({ clientDefaultRate: client.default_rate })) }}</span>
  </p>

  <label class="mb-4 flex items-center gap-2 text-sm text-neutral-600">
    <input v-model="showArchived" type="checkbox" />
    Show archived
  </label>

  <p v-if="store.error" class="mb-4 text-sm text-red-600">{{ store.error }}</p>
  <p v-if="store.loading" class="text-sm text-neutral-500">Loading…</p>

  <div v-else-if="visibleProjects.length === 0" class="card p-8 text-center text-sm text-neutral-500">
    No projects yet.
  </div>

  <div v-else class="card divide-y divide-neutral-100">
    <div
      v-for="p in visibleProjects"
      :key="p.id"
      class="flex items-center justify-between gap-4 px-5 py-4"
      :class="{ 'opacity-50': p.archived_at }"
    >
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-semibold">{{ p.name }}</span>
          <span v-if="p.archived_at" class="badge bg-amber-100 text-amber-700">Archived</span>
        </div>
        <div class="mt-0.5 text-sm text-neutral-500">{{ projectRateLabel(p) }}</div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <RouterLink class="btn-secondary" :to="{ name: 'tasks', params: { projectId: p.id } }">
          Tasks
        </RouterLink>
        <button class="btn-ghost" @click="openEdit(p)">Edit</button>
        <button class="btn-ghost" @click="toggleArchive(p)">
          {{ p.archived_at ? 'Unarchive' : 'Archive' }}
        </button>
      </div>
    </div>
  </div>

  <ModalDialog
    v-if="modalOpen"
    :title="editingId ? 'Edit project' : 'New project'"
    @close="modalOpen = false"
  >
    <form class="space-y-4" @submit.prevent="save">
      <div>
        <label class="label">Name</label>
        <input v-model="form.name" class="input" required />
      </div>
      <div>
        <label class="label">Hourly rate override ($/hr)</label>
        <input v-model="form.hourly_rate" type="number" min="0" step="0.01" class="input" placeholder="Leave blank to inherit client rate" />
        <p class="mt-1 text-xs text-neutral-500">
          Blank inherits from client:
          {{ describeResolvedRate(resolveRate({ clientDefaultRate: client?.default_rate ?? null })) }}
        </p>
      </div>

      <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn-secondary" @click="modalOpen = false">Cancel</button>
        <button type="submit" class="btn-primary" :disabled="saving">
          {{ saving ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
