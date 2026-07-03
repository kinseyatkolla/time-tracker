import type { EnrichedTimeEntry } from '../types/database'
import { fromCents, hourlyAmountCents } from './money'

/** Minutes to count toward totals (live elapsed for today's running timer). */
export function effectiveMinutes(
  entry: EnrichedTimeEntry,
  liveElapsed: number,
  todayDenver: string,
): number {
  if (entry.is_running && entry.date === todayDenver) return liveElapsed
  return entry.duration_minutes
}

/** Dollar amount for totals (recompute hourly running; flat uses snapshot). */
export function effectiveAmount(
  entry: EnrichedTimeEntry,
  liveElapsed: number,
  todayDenver: string,
): number {
  if (entry.is_running && entry.date === todayDenver) {
    if (entry.snapshot_rate !== null) {
      return fromCents(hourlyAmountCents(liveElapsed, entry.snapshot_rate))
    }
    return entry.snapshot_amount ?? 0
  }
  return entry.snapshot_amount ?? 0
}
