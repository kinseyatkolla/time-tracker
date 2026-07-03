import { watch, onScopeDispose } from 'vue'
import { useTimeEntriesStore } from '../stores/timeEntries'
import { formatDuration } from '../utils/duration'

const BASE_TITLE = 'Time Tracker — CMYK/RGB'

export function useDocumentTitle() {
  const entriesStore = useTimeEntriesStore()

  function updateTitle() {
    const running = entriesStore.runningTimer
    if (running) {
      const label = `${running.project.client.name} · ${running.project.name}`
      const elapsed = formatDuration(entriesStore.liveElapsedMinutes)
      document.title = `${elapsed} — ${label} — Time Tracker`
    } else {
      document.title = BASE_TITLE
    }
  }

  watch(
    () => [entriesStore.runningTimer, entriesStore.liveElapsedMinutes],
    updateTitle,
    { immediate: true },
  )

  onScopeDispose(() => {
    document.title = BASE_TITLE
  })
}
