// Rate resolution cascade (PRODUCT_SPEC.md §1).
// Shared, unit-tested utility — Phases 2–3 reuse this for entry snapshots and
// invoice line items, so keep it pure and dependency-free.
//
// Cascade (hourly tasks):
//   1. Task.rate_override  → source 'task'
//   2. Project.hourly_rate → source 'project'
//   3. Client.default_rate → source 'client'
//   4. nothing set         → source null (unresolved)
//
// flat_per_entry tasks do NOT use the hourly cascade; their amount is the
// task's flat_amount. resolveTaskRate reflects that with kind 'flat'.

import { formatMoney, formatRate } from './money'
import type { BillingType } from '../types/database'

export type RateSource = 'task' | 'project' | 'client'

export interface RateCascadeInput {
  taskRateOverride?: number | null
  projectHourlyRate?: number | null
  clientDefaultRate?: number | null
}

export interface ResolvedRate {
  /** Resolved hourly rate in dollars, or null when nothing in the cascade is set. */
  rate: number | null
  /** Which level supplied the rate, or null when unresolved. */
  source: RateSource | null
  /** True when the rate came from an ancestor (project/client) rather than the task. */
  inherited: boolean
}

/**
 * Resolve an hourly rate through the task → project → client cascade.
 * A value counts as "set" only when it is a real number (null/undefined skip).
 */
export function resolveRate(input: RateCascadeInput): ResolvedRate {
  const { taskRateOverride, projectHourlyRate, clientDefaultRate } = input

  if (isSet(taskRateOverride)) {
    return { rate: taskRateOverride, source: 'task', inherited: false }
  }
  if (isSet(projectHourlyRate)) {
    return { rate: projectHourlyRate, source: 'project', inherited: true }
  }
  if (isSet(clientDefaultRate)) {
    return { rate: clientDefaultRate, source: 'client', inherited: true }
  }
  return { rate: null, source: null, inherited: false }
}

export type ResolvedTaskRate =
  | { kind: 'hourly'; rate: number | null; source: RateSource | null; inherited: boolean }
  | { kind: 'flat'; flatAmount: number | null }

/**
 * Resolve what a task actually bills at, accounting for billing_type.
 * - hourly         → runs the cascade
 * - flat_per_entry → fixed flat amount, cascade does not apply
 */
export function resolveTaskRate(input: {
  billingType: BillingType
  taskRateOverride?: number | null
  taskFlatAmount?: number | null
  projectHourlyRate?: number | null
  clientDefaultRate?: number | null
}): ResolvedTaskRate {
  if (input.billingType === 'flat_per_entry') {
    return { kind: 'flat', flatAmount: input.taskFlatAmount ?? null }
  }
  const resolved = resolveRate(input)
  return { kind: 'hourly', ...resolved }
}

const SOURCE_LABELS: Record<RateSource, string> = {
  task: 'set on task',
  project: 'inherited from project',
  client: 'inherited from client',
}

/**
 * Human label for a resolved rate, e.g.
 *   "$125.00/hr (inherited from client)"
 *   "$25.00/hr (set on task)"
 *   "No rate set"
 */
export function describeResolvedRate(resolved: ResolvedRate): string {
  if (resolved.rate === null || resolved.source === null) {
    return 'No rate set'
  }
  return `${formatRate(resolved.rate)} (${SOURCE_LABELS[resolved.source]})`
}

/** Human label for a task's effective billing, handling flat vs hourly. */
export function describeTaskRate(resolved: ResolvedTaskRate): string {
  if (resolved.kind === 'flat') {
    if (resolved.flatAmount === null) return 'Flat fee (amount not set)'
    return `${formatMoney(resolved.flatAmount)} flat per entry`
  }
  return describeResolvedRate(resolved)
}

function isSet(value: number | null | undefined): value is number {
  return typeof value === 'number' && !Number.isNaN(value)
}
