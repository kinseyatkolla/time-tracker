import { fromCents } from './money'

export interface HasDurationAndAmount {
  duration_minutes: number
  snapshot_amount: number | null
  is_running?: boolean
}

/** Sum duration in exact minutes. */
export function sumMinutes(entries: HasDurationAndAmount[]): number {
  return entries.reduce((sum, e) => sum + e.duration_minutes, 0)
}

/** Sum snapshot amounts in cents to avoid float drift, return dollars. */
export function sumAmountDollars(entries: HasDurationAndAmount[]): number {
  const cents = entries.reduce((sum, e) => {
    if (e.snapshot_amount === null || e.snapshot_amount === undefined) return sum
    return sum + Math.round((e.snapshot_amount + Number.EPSILON) * 100)
  }, 0)
  return fromCents(cents)
}
