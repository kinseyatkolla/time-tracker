// Money helpers. Spec §0/§8: exact minutes, no float drift.
// Strategy: keep dollar rates/amounts as numbers at rest (matching Postgres
// numeric), but do all arithmetic in integer cents so we never accumulate
// binary-float error. Round half-up at the cent boundary only.

/** Convert a dollar amount to integer cents (round half-up). */
export function toCents(dollars: number): number {
  return Math.round((dollars + Number.EPSILON) * 100)
}

/** Convert integer cents back to a dollar number. */
export function fromCents(cents: number): number {
  return cents / 100
}

/** Format a dollar number as USD, e.g. 125 → "$125.00". */
export function formatMoney(dollars: number | null | undefined): string {
  if (dollars === null || dollars === undefined || Number.isNaN(dollars)) {
    return '—'
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(dollars)
}

/** Format an hourly rate, e.g. 125 → "$125.00/hr". */
export function formatRate(dollars: number | null | undefined): string {
  if (dollars === null || dollars === undefined || Number.isNaN(dollars)) {
    return '—'
  }
  return `${formatMoney(dollars)}/hr`
}

/**
 * Compute an hourly line amount from exact minutes and a dollar rate, with no
 * float drift. amount = minutes * rate / 60, computed in cents.
 * (Used by later phases; unit-safe now so history stays exact.)
 */
export function hourlyAmountCents(durationMinutes: number, rateDollars: number): number {
  const rateCents = toCents(rateDollars)
  // minutes * rateCents / 60, rounded half-up to the nearest cent.
  return Math.round((durationMinutes * rateCents) / 60)
}
