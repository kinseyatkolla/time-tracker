import type { EnrichedTimeEntry } from '../types/database'
import { comboKey } from '../types/database'

export interface WeekRow {
  key: string
  projectId: string
  projectName: string
  clientName: string
}

/** Build unique project rows for a week from entries + optional extra rows. */
export function buildWeekRows(
  entries: EnrichedTimeEntry[],
  extraRows: WeekRow[] = [],
): WeekRow[] {
  const map = new Map<string, WeekRow>()

  for (const e of entries) {
    const key = comboKey(e.project_id)
    if (!map.has(key)) {
      map.set(key, {
        key,
        projectId: e.project_id,
        projectName: e.project.name,
        clientName: e.project.client.name,
      })
    }
  }

  for (const row of extraRows) {
    if (!map.has(row.key)) map.set(row.key, row)
  }

  return [...map.values()].sort((a, b) => {
    const c = a.clientName.localeCompare(b.clientName)
    if (c !== 0) return c
    return a.projectName.localeCompare(b.projectName)
  })
}

/** Entries for a specific row + day, excluding running timer from static sums. */
export function entriesForCell(
  entries: EnrichedTimeEntry[],
  row: WeekRow,
  date: string,
): EnrichedTimeEntry[] {
  return entries.filter(
    (e) =>
      e.project_id === row.projectId &&
      e.date === date &&
      !e.is_running,
  )
}

/** Effective minutes for a cell including optional live running elapsed on today. */
export function cellMinutes(
  entries: EnrichedTimeEntry[],
  row: WeekRow,
  date: string,
  running: EnrichedTimeEntry | null,
  liveElapsed: number,
  todayDenver: string,
): number {
  const staticSum = entriesForCell(entries, row, date).reduce(
    (s, e) => s + e.duration_minutes,
    0,
  )
  if (
    running &&
    running.project_id === row.projectId &&
    running.date === date &&
    date === todayDenver
  ) {
    return staticSum + liveElapsed
  }
  return staticSum
}

export function cellHasRunning(
  running: EnrichedTimeEntry | null,
  row: WeekRow,
  date: string,
  todayDenver: string,
): boolean {
  return !!(
    running &&
    running.project_id === row.projectId &&
    running.date === date &&
    date === todayDenver
  )
}
