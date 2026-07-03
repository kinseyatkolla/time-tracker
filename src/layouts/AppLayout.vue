<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { RouterView, RouterLink, useRouter } from 'vue-router'
import BrandMark from '../components/BrandMark.vue'
import RunningTimerWidget from '../components/RunningTimerWidget.vue'
import { useAuthStore } from '../stores/auth'
import { useTimeEntriesStore } from '../stores/timeEntries'
import { useDocumentTitle } from '../composables/useDocumentTitle'

const auth = useAuthStore()
const entriesStore = useTimeEntriesStore()
const router = useRouter()

useDocumentTitle()

onMounted(() => {
  void entriesStore.init()
})

onUnmounted(() => {
  entriesStore.teardown()
})

const nav = [
  { name: 'timesheet-day', label: 'Timesheet' },
  { name: 'clients', label: 'Clients' },
  { name: 'settings', label: 'Settings' },
]

const future = [{ label: 'Invoices', hint: 'Phase 3' }]

async function handleSignOut() {
  await auth.signOut()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="flex h-full">
    <aside class="flex w-60 shrink-0 flex-col border-r border-neutral-200 bg-white">
      <div class="brand-bar" />
      <div class="flex items-center gap-2 px-4 py-4">
        <BrandMark :size="28" />
        <div class="leading-tight">
          <div class="text-sm font-bold tracking-tight">CMYK/RGB</div>
          <div class="text-[11px] text-neutral-500">Time Tracker</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 px-2 py-2">
        <RouterLink
          v-for="item in nav"
          :key="item.name"
          :to="{ name: item.name }"
          class="block rounded-md px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          :class="
            item.name === 'timesheet-day' && $route.path.startsWith('/timesheet')
              ? 'bg-neutral-900 text-white hover:bg-neutral-900'
              : $route.name === item.name
                ? 'bg-neutral-900 text-white hover:bg-neutral-900'
                : ''
          "
        >
          {{ item.label }}
        </RouterLink>

        <div class="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
          Coming soon
        </div>
        <div
          v-for="item in future"
          :key="item.label"
          class="flex items-center justify-between rounded-md px-3 py-2 text-sm text-neutral-400"
        >
          <span>{{ item.label }}</span>
          <span class="badge bg-neutral-100 text-neutral-400">{{ item.hint }}</span>
        </div>
      </nav>

      <div class="border-t border-neutral-200 p-3">
        <div class="truncate px-1 pb-2 text-xs text-neutral-500">
          {{ auth.user?.email }}
        </div>
        <button class="btn-secondary w-full" @click="handleSignOut">Sign out</button>
      </div>
    </aside>

    <div class="flex flex-1 flex-col overflow-hidden">
      <RunningTimerWidget />
      <main class="flex-1 overflow-y-auto">
        <div class="mx-auto max-w-7xl px-8 py-8">
          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>
