<script setup lang="ts">
import { onMounted, reactive, ref, computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
import ModalDialog from '../components/ModalDialog.vue'
import { useProjectsStore } from '../stores/projects'
import { useClientsStore } from '../stores/clients'
import { useTasksStore } from '../stores/tasks'
import { resolveTaskRate, describeTaskRate } from '../utils/rates'
import type { Task, Project, Client, BillingType } from '../types/database'

const route = useRoute()
const projectsStore = useProjectsStore()
const clientsStore = useClientsStore()
const store = useTasksStore()

const projectId = computed(() => route.params.projectId as string)
const project = ref<Project | null>(null)
const client = ref<Client | null>(null)

const showArchived = ref(false)
const visibleTasks = computed(() =>
  showArchived.value ? store.tasks : store.tasks.filter((t) => !t.archived_at),
)

function taskRateLabel(t: Task): string {
  return describeTaskRate(
    resolveTaskRate({
      billingType: t.billing_type,
      taskRateOverride: t.rate_override,
      taskFlatAmount: t.flat_amount,
      projectHourlyRate: project.value?.hourly_rate ?? null,
      clientDefaultRate: client.value?.default_rate ?? null,
    }),
  )
}

const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const form = reactive({
  name: '',
  billing_type: 'hourly' as BillingType,
  rate_override: '' as string,
  flat_amount: '' as string,
})

const inheritedLabel = computed(() =>
  describeTaskRate(
    resolveTaskRate({
      billingType: 'hourly',
      projectHourlyRate: project.value?.hourly_rate ?? null,
      clientDefaultRate: client.value?.default_rate ?? null,
    }),
  ),
)

function openCreate() {
  editingId.value = null
  form.name = ''
  form.billing_type = 'hourly'
  form.rate_override = ''
  form.flat_amount = ''
  formError.value = null
  modalOpen.value = true
}

function openEdit(t: Task) {
  editingId.value = t.id
  form.name = t.name
  form.billing_type = t.billing_type
  form.rate_override = t.rate_override === null ? '' : String(t.rate_override)
  form.flat_amount = t.flat_amount === null ? '' : String(t.flat_amount)
  formError.value = null
  modalOpen.value = true
}

async function save() {
  saving.value = true
  formError.value = null
  try {
    const isFlat = form.billing_type === 'flat_per_entry'
    if (isFlat && form.flat_amount === '') {
      throw new Error('Flat-fee tasks need a flat amount.')
    }
    const payload = {
      project_id: projectId.value,
      name: form.name.trim(),
      billing_type: form.billing_type,
      // hourly → optional rate_override, no flat_amount; flat → flat_amount, no override
      rate_override: isFlat || form.rate_override === '' ? null : Number(form.rate_override),
      flat_amount: isFlat ? Number(form.flat_amount) : null,
    }
    if (editingId.value) await store.update(editingId.value, projectId.value, payload)
    else await store.create(payload)
    modalOpen.value = false
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Save failed.'
  } finally {
    saving.value = false
  }
}

async function toggleArchive(t: Task) {
  await store.setArchived(t.id, projectId.value, !t.archived_at)
}

async function load() {
  const p = await projectsStore.fetchOne(projectId.value)
  project.value = p
  if (p) {
    if (clientsStore.clients.length === 0) await clientsStore.fetchAll()
    client.value = clientsStore.byId(p.client_id) ?? null
  }
  await store.fetchForProject(projectId.value)
}

onMounted(load)
watch(projectId, load)
</script>

<template>
  <PageHeader
    :title="project ? `${project.name} — Tasks` : 'Tasks'"
    subtitle="Work buckets. Hourly tasks can override the rate; flat tasks bill a fixed fee per entry."
  >
    <template #actions>
      <div class="flex gap-2">
        <RouterLink
          v-if="project"
          class="btn-secondary"
          :to="{ name: 'projects', params: { clientId: project.client_id } }"
        >
          ← Projects
        </RouterLink>
        <button class="btn-primary" @click="openCreate">New task</button>
      </div>
    </template>
  </PageHeader>

  <p class="mb-4 text-sm text-neutral-500">
    Inherited hourly rate for this project:
    <span class="font-medium text-neutral-700">{{ inheritedLabel }}</span>
  </p>

  <label class="mb-4 flex items-center gap-2 text-sm text-neutral-600">
    <input v-model="showArchived" type="checkbox" />
    Show archived
  </label>

  <p v-if="store.error" class="mb-4 text-sm text-red-600">{{ store.error }}</p>
  <p v-if="store.loading" class="text-sm text-neutral-500">Loading…</p>

  <div v-else-if="visibleTasks.length === 0" class="card p-8 text-center text-sm text-neutral-500">
    No tasks yet.
  </div>

  <div v-else class="card divide-y divide-neutral-100">
    <div
      v-for="t in visibleTasks"
      :key="t.id"
      class="flex items-center justify-between gap-4 px-5 py-4"
      :class="{ 'opacity-50': t.archived_at }"
    >
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-semibold">{{ t.name }}</span>
          <span class="badge bg-neutral-100 text-neutral-600">
            {{ t.billing_type === 'flat_per_entry' ? 'Flat per entry' : 'Hourly' }}
          </span>
          <span v-if="t.archived_at" class="badge bg-amber-100 text-amber-700">Archived</span>
        </div>
        <div class="mt-0.5 text-sm text-neutral-500">{{ taskRateLabel(t) }}</div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <button class="btn-ghost" @click="openEdit(t)">Edit</button>
        <button class="btn-ghost" @click="toggleArchive(t)">
          {{ t.archived_at ? 'Unarchive' : 'Archive' }}
        </button>
      </div>
    </div>
  </div>

  <ModalDialog
    v-if="modalOpen"
    :title="editingId ? 'Edit task' : 'New task'"
    @close="modalOpen = false"
  >
    <form class="space-y-4" @submit.prevent="save">
      <div>
        <label class="label">Name</label>
        <input v-model="form.name" class="input" required />
      </div>
      <div>
        <label class="label">Billing type</label>
        <select v-model="form.billing_type" class="input">
          <option value="hourly">Hourly</option>
          <option value="flat_per_entry">Flat per entry</option>
        </select>
      </div>

      <div v-if="form.billing_type === 'hourly'">
        <label class="label">Rate override ($/hr)</label>
        <input v-model="form.rate_override" type="number" min="0" step="0.01" class="input" placeholder="Leave blank to inherit" />
        <p class="mt-1 text-xs text-neutral-500">Blank inherits: {{ inheritedLabel }}</p>
      </div>

      <div v-else>
        <label class="label">Flat amount ($ per entry)</label>
        <input v-model="form.flat_amount" type="number" min="0" step="0.01" class="input" required />
        <p class="mt-1 text-xs text-neutral-500">
          Charged once per logged entry regardless of duration (e.g. Site Visit).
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
