<script setup lang="ts">
import { ref } from 'vue'
import { useTimeEntriesStore } from '../stores/timeEntries'
import { formatDuration } from '../utils/duration'
import StartTimerModal from './StartTimerModal.vue'

const entriesStore = useTimeEntriesStore()
const showStart = ref(false)
const stopping = ref(false)

async function stop() {
  stopping.value = true
  try {
    await entriesStore.stopTimer()
  } finally {
    stopping.value = false
  }
}
</script>

<template>
  <div class="border-b border-neutral-200 bg-neutral-50 px-8 py-2">
    <div v-if="entriesStore.runningTimer" class="flex items-center justify-between gap-4">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="relative flex h-2 w-2">
            <span
              class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"
            />
            <span class="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
          </span>
          <span class="truncate text-sm font-medium">
            {{ entriesStore.runningTimer.project.client.name }} ·
            {{ entriesStore.runningTimer.project.name }}
          </span>
        </div>
        <div class="mt-0.5 font-mono text-lg tabular-nums tracking-tight">
          {{ formatDuration(entriesStore.liveElapsedMinutes) }}
        </div>
      </div>
      <button class="btn-primary shrink-0" :disabled="stopping" @click="stop">
        {{ stopping ? 'Stopping…' : 'Stop' }}
      </button>
    </div>

    <div v-else class="flex items-center justify-between gap-4">
      <p class="text-sm text-neutral-500">No timer running</p>
      <button class="btn-primary" @click="showStart = true">Start timer</button>
    </div>
  </div>

  <StartTimerModal v-if="showStart" @close="showStart = false" @started="showStart = false" />
</template>
