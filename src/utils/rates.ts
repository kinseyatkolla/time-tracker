// Rate resolution cascade (project → client).
// Shared, unit-tested utility — reused for entry snapshots and (later) invoice
// line items, so keep it pure and dependency-free.
//
// Cascade (hourly projects):
//   1. Project.hourly_rate → source 'project'
//   2. Client.default_rate → source 'client'
//   3. nothing set         → source null (unresolved)
//
// flat_per_entry projects do NOT use the hourly cascade; their amount is the
// project's flat_amount. resolveProjectRate reflects that with kind 'flat'.

import { formatMoney, formatRate } from './money'
import type { BillingType } from '../types/database'

export type RateSource = 'project' | 'client'

export interface RateCascadeInput {
  projectHourlyRate?: number | null
  clientDefaultRate?: number | null
}

export interface ResolvedRate {
  /** Resolved hourly rate in dollars, or null when nothing in the cascade is set. */
  rate: number | null
  /** Which level supplied the rate, or null when unresolved. */
  source: RateSource | null
  /** True when the rate came from the client (inherited) rather than the project. */
  inherited: boolean
}

/**
 * Resolve an hourly rate through the project → client cascade.
 * A value counts as "set" only when it is a real number (null/undefined skip).
 */
export function resolveRate(input: RateCascadeInput): ResolvedRate {
  const { projectHourlyRate, clientDefaultRate } = input

  if (isSet(projectHourlyRate)) {
    return { rate: projectHourlyRate, source: 'project', inherited: false }
  }
  if (isSet(clientDefaultRate)) {
    return { rate: clientDefaultRate, source: 'client', inherited: true }
  }
  return { rate: null, source: null, inherited: false }
}

export type ResolvedProjectRate =
  | { kind: 'hourly'; rate: number | null; source: RateSource | null; inherited: boolean }
  | { kind: 'flat'; flatAmount: number | null }

/**
 * Resolve what a project actually bills at, accounting for billing_type.
 * - hourly         → runs the cascade
 * - flat_per_entry → fixed flat amount, cascade does not apply
 */
export function resolveProjectRate(input: {
  billingType: BillingType
  projectHourlyRate?: number | null
  projectFlatAmount?: number | null
  clientDefaultRate?: number | null
}): ResolvedProjectRate {
  if (input.billingType === 'flat_per_entry') {
    return { kind: 'flat', flatAmount: input.projectFlatAmount ?? null }
  }
  const resolved = resolveRate(input)
  return { kind: 'hourly', ...resolved }
}

const SOURCE_LABELS: Record<RateSource, string> = {
  project: 'set on project',
  client: 'inherited from client',
}

/**
 * Human label for a resolved rate, e.g.
 *   "$125.00/hr (inherited from client)"
 *   "$25.00/hr (set on project)"
 *   "No rate set"
 */
export function describeResolvedRate(resolved: ResolvedRate): string {
  if (resolved.rate === null || resolved.source === null) {
    return 'No rate set'
  }
  return `${formatRate(resolved.rate)} (${SOURCE_LABELS[resolved.source]})`
}

/** Human label for a project's effective billing, handling flat vs hourly. */
export function describeProjectRate(resolved: ResolvedProjectRate): string {
  if (resolved.kind === 'flat') {
    if (resolved.flatAmount === null) return 'Flat fee (amount not set)'
    return `${formatMoney(resolved.flatAmount)} flat per entry`
  }
  return describeResolvedRate(resolved)
}

function isSet(value: number | null | undefined): value is number {
  return typeof value === 'number' && !Number.isNaN(value)
}
