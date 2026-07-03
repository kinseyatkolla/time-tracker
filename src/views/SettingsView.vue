<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import PageHeader from '../components/PageHeader.vue'
import { useSettingsStore } from '../stores/settings'
import type { WeekStartsOn } from '../types/database'

const store = useSettingsStore()
const saving = ref(false)
const saved = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  tax_set_aside_pct: '30' as string,
  week_starts_on: 'monday' as WeekStartsOn,
  weekly_cutoff_time: '21:00',
  timezone: 'America/Denver',
  business_name: '',
  business_address: '',
  business_email: '',
  business_url: '',
  business_tagline: '',
  next_invoice_number: '1' as string,
})

function hydrate() {
  const s = store.settings
  if (!s) return
  form.tax_set_aside_pct = String(s.tax_set_aside_pct)
  form.week_starts_on = s.week_starts_on
  form.weekly_cutoff_time = s.weekly_cutoff_time?.slice(0, 5) ?? '21:00'
  form.timezone = s.timezone
  form.business_name = s.business_name ?? ''
  form.business_address = s.business_address ?? ''
  form.business_email = s.business_email ?? ''
  form.business_url = s.business_url ?? ''
  form.business_tagline = s.business_tagline ?? ''
  form.next_invoice_number = String(s.next_invoice_number)
}

async function save() {
  saving.value = true
  saved.value = false
  formError.value = null
  try {
    await store.update({
      tax_set_aside_pct: Number(form.tax_set_aside_pct),
      week_starts_on: form.week_starts_on,
      weekly_cutoff_time: form.weekly_cutoff_time,
      timezone: form.timezone,
      business_name: form.business_name.trim() || null,
      business_address: form.business_address.trim() || null,
      business_email: form.business_email.trim() || null,
      business_url: form.business_url.trim() || null,
      business_tagline: form.business_tagline.trim() || null,
      next_invoice_number: Number(form.next_invoice_number),
    })
    saved.value = true
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Save failed.'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await store.fetch()
  hydrate()
})
watch(() => store.settings, hydrate)
</script>

<template>
  <PageHeader title="Settings" subtitle="Business details, tax set-aside, and invoicing defaults." />

  <p v-if="store.error" class="mb-4 text-sm text-red-600">{{ store.error }}</p>
  <p v-if="store.loading" class="text-sm text-neutral-500">Loading…</p>
  <p v-else-if="!store.settings" class="card p-8 text-center text-sm text-neutral-500">
    No settings row found. Did the seed run?
  </p>

  <form v-else class="max-w-2xl space-y-6" @submit.prevent="save">
    <section class="card p-6">
      <h2 class="mb-4 text-sm font-semibold uppercase tracking-wide text-neutral-500">Business</h2>
      <div class="space-y-4">
        <div>
          <label class="label">Business name</label>
          <input v-model="form.business_name" class="input" />
        </div>
        <div>
          <label class="label">Tagline</label>
          <input v-model="form.business_tagline" class="input" />
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="label">Email</label>
            <input v-model="form.business_email" type="email" class="input" />
          </div>
          <div>
            <label class="label">URL</label>
            <input v-model="form.business_url" class="input" />
          </div>
        </div>
        <div>
          <label class="label">Address</label>
          <input v-model="form.business_address" class="input" />
        </div>
      </div>
    </section>

    <section class="card p-6">
      <h2 class="mb-4 text-sm font-semibold uppercase tracking-wide text-neutral-500">Invoicing</h2>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="label">Tax set-aside (%)</label>
          <input v-model="form.tax_set_aside_pct" type="number" min="0" max="100" step="0.01" class="input" />
        </div>
        <div>
          <label class="label">Next invoice number</label>
          <input v-model="form.next_invoice_number" type="number" min="1" step="1" class="input" />
        </div>
        <div>
          <label class="label">Week starts on</label>
          <select v-model="form.week_starts_on" class="input">
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </div>
        <div>
          <label class="label">Weekly cutoff time</label>
          <input v-model="form.weekly_cutoff_time" type="time" class="input" />
        </div>
        <div class="col-span-2">
          <label class="label">Timezone</label>
          <input v-model="form.timezone" class="input" />
        </div>
      </div>
    </section>

    <div class="flex items-center gap-3">
      <button type="submit" class="btn-primary" :disabled="saving">
        {{ saving ? 'Saving…' : 'Save settings' }}
      </button>
      <span v-if="saved" class="text-sm text-green-600">Saved.</span>
      <span v-if="formError" class="text-sm text-red-600">{{ formError }}</span>
    </div>
  </form>
</template>
