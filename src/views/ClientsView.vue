<script setup lang="ts">
import { onMounted, reactive, ref, computed } from 'vue'
import { RouterLink } from 'vue-router'
import PageHeader from '../components/PageHeader.vue'
import ModalDialog from '../components/ModalDialog.vue'
import { useClientsStore } from '../stores/clients'
import { formatRate } from '../utils/money'
import type { Client, InvoiceSchedule } from '../types/database'

const store = useClientsStore()
const showArchived = ref(false)

const visibleClients = computed(() =>
  showArchived.value
    ? store.clients
    : store.clients.filter((c) => !c.archived_at),
)

const modalOpen = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  name: '',
  contact_name: '',
  email: '',
  default_rate: '' as string,
  invoice_schedule: 'none' as InvoiceSchedule,
})

function openCreate() {
  editingId.value = null
  form.name = ''
  form.contact_name = ''
  form.email = ''
  form.default_rate = ''
  form.invoice_schedule = 'none'
  formError.value = null
  modalOpen.value = true
}

function openEdit(c: Client) {
  editingId.value = c.id
  form.name = c.name
  form.contact_name = c.contact_name ?? ''
  form.email = c.email ?? ''
  form.default_rate = c.default_rate === null ? '' : String(c.default_rate)
  form.invoice_schedule = c.invoice_schedule
  formError.value = null
  modalOpen.value = true
}

async function save() {
  saving.value = true
  formError.value = null
  try {
    const payload = {
      name: form.name.trim(),
      contact_name: form.contact_name.trim() || null,
      email: form.email.trim() || null,
      default_rate: form.default_rate === '' ? null : Number(form.default_rate),
      invoice_schedule: form.invoice_schedule,
    }
    if (editingId.value) await store.update(editingId.value, payload)
    else await store.create(payload)
    modalOpen.value = false
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Save failed.'
  } finally {
    saving.value = false
  }
}

async function toggleArchive(c: Client) {
  await store.setArchived(c.id, !c.archived_at)
}

onMounted(store.fetchAll)
</script>

<template>
  <PageHeader title="Clients" subtitle="Who gets invoiced. The default rate cascades to projects.">
    <template #actions>
      <button class="btn-primary" @click="openCreate">New client</button>
    </template>
  </PageHeader>

  <label class="mb-4 flex items-center gap-2 text-sm text-neutral-600">
    <input v-model="showArchived" type="checkbox" />
    Show archived
  </label>

  <p v-if="store.error" class="mb-4 text-sm text-red-600">{{ store.error }}</p>
  <p v-if="store.loading" class="text-sm text-neutral-500">Loading…</p>

  <div v-else-if="visibleClients.length === 0" class="card p-8 text-center text-sm text-neutral-500">
    No clients yet.
  </div>

  <div v-else class="card divide-y divide-neutral-100">
    <div
      v-for="c in visibleClients"
      :key="c.id"
      class="flex items-center justify-between gap-4 px-5 py-4"
      :class="{ 'opacity-50': c.archived_at }"
    >
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-semibold">{{ c.name }}</span>
          <span class="badge bg-neutral-100 text-neutral-600 capitalize">{{ c.invoice_schedule }}</span>
          <span v-if="c.archived_at" class="badge bg-amber-100 text-amber-700">Archived</span>
        </div>
        <div class="mt-0.5 truncate text-sm text-neutral-500">
          <span>{{ formatRate(c.default_rate) }} default</span>
          <span v-if="c.email"> · {{ c.email }}</span>
          <span v-if="c.contact_name"> · {{ c.contact_name }}</span>
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <RouterLink
          class="btn-secondary"
          :to="{ name: 'projects', params: { clientId: c.id } }"
        >
          Projects
        </RouterLink>
        <button class="btn-ghost" @click="openEdit(c)">Edit</button>
        <button class="btn-ghost" @click="toggleArchive(c)">
          {{ c.archived_at ? 'Unarchive' : 'Archive' }}
        </button>
      </div>
    </div>
  </div>

  <ModalDialog
    v-if="modalOpen"
    :title="editingId ? 'Edit client' : 'New client'"
    @close="modalOpen = false"
  >
    <form class="space-y-4" @submit.prevent="save">
      <div>
        <label class="label">Name</label>
        <input v-model="form.name" class="input" required />
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label">Contact name</label>
          <input v-model="form.contact_name" class="input" />
        </div>
        <div>
          <label class="label">Email</label>
          <input v-model="form.email" type="email" class="input" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label">Default rate ($/hr)</label>
          <input v-model="form.default_rate" type="number" min="0" step="0.01" class="input" />
        </div>
        <div>
          <label class="label">Invoice schedule</label>
          <select v-model="form.invoice_schedule" class="input">
            <option value="none">None</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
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
