import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { supabase } from '../lib/supabase'
import { computeEntrySnapshot, type SnapshotContext } from '../utils/snapshots'
import {
  entryDateFromStart,
  elapsedMinutesExact,
  liveElapsedMinutes as computeLiveElapsed,
} from '../utils/datetime'
import type {
  Client,
  EnrichedTimeEntry,
  Project,
  ProjectWithClient,
  TimeEntry,
} from '../types/database'

const ENTRY_SELECT = `
  *,
  project:projects(
    *,
    client:clients(*)
  ),
  invoice:invoices(id, invoice_number, status)
`

export interface RecentCombo {
  projectId: string
  projectName: string
  clientName: string
  lastUsedAt: string
}

function asEnriched(row: unknown): EnrichedTimeEntry {
  return row as EnrichedTimeEntry
}

function snapshotCtxFromEntry(entry: EnrichedTimeEntry): SnapshotContext {
  const { project } = entry
  return {
    billingType: project.billing_type,
    projectHourlyRate: project.hourly_rate,
    projectFlatAmount: project.flat_amount,
    clientDefaultRate: project.client.default_rate,
  }
}

function snapshotCtxFromProject(project: Project, client: Client): SnapshotContext {
  return {
    billingType: project.billing_type,
    projectHourlyRate: project.hourly_rate,
    projectFlatAmount: project.flat_amount,
    clientDefaultRate: client.default_rate,
  }
}

export const useTimeEntriesStore = defineStore('timeEntries', () => {
  const entries = ref<EnrichedTimeEntry[]>([])
  const runningTimer = ref<EnrichedTimeEntry | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const tick = ref(Date.now())
  let tickInterval: ReturnType<typeof setInterval> | null = null
  let pollInterval: ReturnType<typeof setInterval> | null = null

  const liveElapsedMinutes = computed(() => {
    if (!runningTimer.value?.started_at) return 0
    return computeLiveElapsed(runningTimer.value.started_at, new Date(tick.value))
  })

  function startTicking() {
    if (tickInterval) return
    tickInterval = setInterval(() => {
      tick.value = Date.now()
    }, 1000)
  }

  function stopTicking() {
    if (tickInterval) {
      clearInterval(tickInterval)
      tickInterval = null
    }
  }

  function startPolling() {
    if (pollInterval) return
    pollInterval = setInterval(() => {
      void syncRunningTimer()
    }, 5000)
    document.addEventListener('visibilitychange', onVisibility)
  }

  function stopPolling() {
    if (pollInterval) {
      clearInterval(pollInterval)
      pollInterval = null
    }
    document.removeEventListener('visibilitychange', onVisibility)
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') void syncRunningTimer()
  }

  async function init() {
    await syncRunningTimer()
    startPolling()
    if (runningTimer.value) startTicking()
  }

  function teardown() {
    stopTicking()
    stopPolling()
  }

  async function syncRunningTimer() {
    const { data, error: err } = await supabase
      .from('time_entries')
      .select(ENTRY_SELECT)
      .eq('is_running', true)
      .maybeSingle()
    if (err) {
      error.value = err.message
      return
    }
    runningTimer.value = data ? asEnriched(data) : null
    if (runningTimer.value) startTicking()
    else stopTicking()
  }

  async function fetchForDate(date: string) {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('time_entries')
      .select(ENTRY_SELECT)
      .eq('date', date)
      .order('started_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
    loading.value = false
    if (err) {
      error.value = err.message
      return
    }
    entries.value = (data ?? []).map(asEnriched)
  }

  async function fetchForRange(startDate: string, endDate: string) {
    loading.value = true
    error.value = null
    const { data, error: err } = await supabase
      .from('time_entries')
      .select(ENTRY_SELECT)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true })
      .order('created_at', { ascending: true })
    loading.value = false
    if (err) {
      error.value = err.message
      return
    }
    entries.value = (data ?? []).map(asEnriched)
  }

  async function fetchRecentCombos(limit = 8): Promise<RecentCombo[]> {
    const { data, error: err } = await supabase
      .from('time_entries')
      .select(
        `created_at,
         project:projects(id, name, client:clients(name))`,
      )
      .order('created_at', { ascending: false })
      .limit(40)
    if (err || !data) return []

    const seen = new Set<string>()
    const combos: RecentCombo[] = []
    for (const row of data) {
      const project = row.project as unknown as {
        id: string
        name: string
        client: { name: string }
      } | null
      if (!project) continue
      if (seen.has(project.id)) continue
      seen.add(project.id)
      combos.push({
        projectId: project.id,
        projectName: project.name,
        clientName: project.client.name,
        lastUsedAt: row.created_at as string,
      })
      if (combos.length >= limit) break
    }
    return combos
  }

  async function fetchProjectContext(projectId: string): Promise<ProjectWithClient> {
    const { data, error: err } = await supabase
      .from('projects')
      .select('*, client:clients(*)')
      .eq('id', projectId)
      .single()
    if (err) throw err
    return data as ProjectWithClient
  }

  /** Stop any running timer. Uses server time for duration. */
  async function stopRunningTimer(stoppedAt: Date = new Date()) {
    await syncRunningTimer()
    const running = runningTimer.value
    if (!running?.started_at) return

    const stoppedAtIso = stoppedAt.toISOString()
    const duration = elapsedMinutesExact(running.started_at, stoppedAtIso)
    const snapshot = computeEntrySnapshot(snapshotCtxFromEntry(running), duration)

    const { error: err } = await supabase
      .from('time_entries')
      .update({
        stopped_at: stoppedAtIso,
        duration_minutes: duration,
        is_running: false,
        snapshot_rate: snapshot.snapshot_rate,
        snapshot_amount: snapshot.snapshot_amount,
      })
      .eq('id', running.id)

    if (err) throw err
    runningTimer.value = null
    stopTicking()
  }

  /** Start a new timer; stops any existing running timer first. */
  async function startTimer(projectId: string) {
    await stopRunningTimer()

    const project = await fetchProjectContext(projectId)
    const startedAt = new Date().toISOString()
    const date = entryDateFromStart(startedAt)
    const snapshot = computeEntrySnapshot(
      snapshotCtxFromProject(project, project.client),
      0,
    )

    const { data, error: err } = await supabase
      .from('time_entries')
      .insert({
        project_id: projectId,
        date,
        started_at: startedAt,
        duration_minutes: 0,
        is_running: true,
        snapshot_rate: snapshot.snapshot_rate,
        snapshot_amount: snapshot.snapshot_amount,
      })
      .select(ENTRY_SELECT)
      .single()

    if (err) {
      // Another tab may have won the race — sync and surface.
      await syncRunningTimer()
      throw err
    }

    runningTimer.value = asEnriched(data)
    startTicking()
  }

  async function stopTimer() {
    await stopRunningTimer()
  }

  async function createManualEntry(input: {
    projectId: string
    date: string
    durationMinutes: number
    notes?: string | null
  }) {
    const project = await fetchProjectContext(input.projectId)
    const snapshot = computeEntrySnapshot(
      snapshotCtxFromProject(project, project.client),
      input.durationMinutes,
    )

    const { data, error: err } = await supabase
      .from('time_entries')
      .insert({
        project_id: input.projectId,
        date: input.date,
        duration_minutes: input.durationMinutes,
        notes: input.notes?.trim() || null,
        is_running: false,
        snapshot_rate: snapshot.snapshot_rate,
        snapshot_amount: snapshot.snapshot_amount,
      })
      .select(ENTRY_SELECT)
      .single()

    if (err) throw err
    return asEnriched(data)
  }

  async function updateEntry(
    id: string,
    patch: {
      projectId?: string
      date?: string
      durationMinutes?: number
      notes?: string | null
    },
  ) {
    const existing = entries.value.find((e) => e.id === id) ?? runningTimer.value
    if (!existing) throw new Error('Entry not found')
    if (existing.invoice_id) throw new Error('Entry is locked — included on an invoice')

    let project = existing.project as ProjectWithClient
    if (patch.projectId && patch.projectId !== existing.project_id) {
      project = await fetchProjectContext(patch.projectId)
    }

    const durationMinutes = patch.durationMinutes ?? existing.duration_minutes
    const reSnapshot = patch.projectId !== undefined || patch.durationMinutes !== undefined
    const snapshot = reSnapshot
      ? computeEntrySnapshot(
          snapshotCtxFromProject(project, project.client),
          durationMinutes,
        )
      : null

    const update: Partial<TimeEntry> = {}
    if (patch.projectId) update.project_id = patch.projectId
    if (patch.date) update.date = patch.date
    if (patch.durationMinutes !== undefined) update.duration_minutes = patch.durationMinutes
    if (patch.notes !== undefined) update.notes = patch.notes?.trim() || null
    if (snapshot) {
      update.snapshot_rate = snapshot.snapshot_rate
      update.snapshot_amount = snapshot.snapshot_amount
    }

    const { data, error: err } = await supabase
      .from('time_entries')
      .update(update)
      .eq('id', id)
      .select(ENTRY_SELECT)
      .single()

    if (err) throw err
    const updated = asEnriched(data)
    const idx = entries.value.findIndex((e) => e.id === id)
    if (idx >= 0) entries.value[idx] = updated
    return updated
  }

  async function deleteEntry(id: string) {
    const existing = entries.value.find((e) => e.id === id)
    if (existing?.invoice_id) throw new Error('Entry is locked — included on an invoice')

    const { error: err } = await supabase.from('time_entries').delete().eq('id', id)
    if (err) throw err
    entries.value = entries.value.filter((e) => e.id !== id)
  }

  function isLocked(entry: EnrichedTimeEntry): boolean {
    return entry.invoice_id !== null
  }

  return {
    entries,
    runningTimer,
    loading,
    error,
    liveElapsedMinutes,
    tick,
    init,
    teardown,
    syncRunningTimer,
    fetchForDate,
    fetchForRange,
    fetchRecentCombos,
    startTimer,
    stopTimer,
    createManualEntry,
    updateEntry,
    deleteEntry,
    isLocked,
  }
})
