<script setup lang="ts">
import { onMounted, reactive, ref, computed, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
import ModalDialog from '../components/ModalDialog.vue'
import { useClientsStore } from '../stores/clients'
import { useProjectsStore } from '../stores/projects'
import { resolveRate, resolveProjectRate, describeResolvedRate, describeProjectRate } from '../utils/rates'
import type { BillingType, Project } from '../types/database'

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
  return describeProjectRate(
    resolveProjectRate({
      billingType: p.billing_type,
      projectHourlyRate: p.hourly_rate,
      projectFlatAmount: p.flat_amount,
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
  hourly_rate: '' as string,
  flat_amount: '' as string,
})

function openCreate() {
  editingId.value = null
  form.name = ''
  form.billing_type = 'hourly'
  form.hourly_rate = ''
  form.flat_amount = ''
  formError.value = null
  modalOpen.value = true
}

function openEdit(p: Project) {
  editingId.value = p.id
  form.name = p.name
  form.billing_type = p.billing_type
  form.hourly_rate = p.hourly_rate === null ? '' : String(p.hourly_rate)
  form.flat_amount = p.flat_amount === null ? '' : String(p.flat_amount)
  formError.value = null
  modalOpen.value = true
}

async function save() {
  saving.value = true
  formError.value = null
  try {
    const isFlat = form.billing_type === 'flat_per_entry'
    if (isFlat && form.flat_amount === '') {
      formError.value = 'Flat-fee projects need a flat amount.'
      return
    }
    const payload = {
      client_id: clientId.value,
      name: form.name.trim(),
      billing_type: form.billing_type,
      hourly_rate: isFlat || form.hourly_rate === '' ? null : Number(form.hourly_rate),
      flat_amount: isFlat ? Number(form.flat_amount) : null,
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
        <label class="label">Billing</label>
        <select v-model="form.billing_type" class="input">
          <option value="hourly">Hourly</option>
          <option value="flat_per_entry">Flat fee per entry</option>
        </select>
      </div>
      <div v-if="form.billing_type === 'hourly'">
        <label class="label">Hourly rate override ($/hr)</label>
        <input v-model="form.hourly_rate" type="number" min="0" step="0.01" class="input" placeholder="Leave blank to inherit client rate" />
        <p class="mt-1 text-xs text-neutral-500">
          Blank inherits from client:
          {{ describeResolvedRate(resolveRate({ clientDefaultRate: client?.default_rate ?? null })) }}
        </p>
      </div>
      <div v-else>
        <label class="label">Flat amount ($ per entry)</label>
        <input v-model="form.flat_amount" type="number" min="0" step="0.01" class="input" placeholder="e.g. 15.00" required />
        <p class="mt-1 text-xs text-neutral-500">
          Each entry on this project bills this fixed amount, regardless of duration.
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
