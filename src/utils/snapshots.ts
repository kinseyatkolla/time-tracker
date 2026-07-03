import { fromCents, hourlyAmountCents } from './money'
import { resolveProjectRate } from './rates'
import type { BillingType } from '../types/database'

export interface SnapshotContext {
  billingType: BillingType
  projectHourlyRate?: number | null
  projectFlatAmount?: number | null
  clientDefaultRate?: number | null
}

export interface EntrySnapshot {
  snapshot_rate: number | null
  snapshot_amount: number | null
}

/**
 * Compute snapshot_rate + snapshot_amount for a time entry.
 * - flat_per_entry: rate null, amount = flat_amount (duration ignored)
 * - hourly: rate from cascade, amount from exact minutes × rate
 */
export function computeEntrySnapshot(
  ctx: SnapshotContext,
  durationMinutes: number,
): EntrySnapshot {
  const resolved = resolveProjectRate({
    billingType: ctx.billingType,
    projectHourlyRate: ctx.projectHourlyRate,
    projectFlatAmount: ctx.projectFlatAmount,
    clientDefaultRate: ctx.clientDefaultRate,
  })

  if (resolved.kind === 'flat') {
    return {
      snapshot_rate: null,
      snapshot_amount: resolved.flatAmount,
    }
  }

  if (resolved.rate === null) {
    return { snapshot_rate: null, snapshot_amount: null }
  }

  const cents = hourlyAmountCents(durationMinutes, resolved.rate)
  return {
    snapshot_rate: resolved.rate,
    snapshot_amount: fromCents(cents),
  }
}
