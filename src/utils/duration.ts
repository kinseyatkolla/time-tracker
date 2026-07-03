/**
 * Parse a human-entered duration string into exact integer minutes.
 *
 * Supported formats:
 *   "1:28"     → h:mm (88 minutes)
 *   "1.5"      → decimal hours (90 minutes)
 *   "90m"      → minutes with unit (also "45 min", "45mins", "45 minutes")
 *   bare int < 10  → minutes (e.g. "5" → 5 min, "8" → 8 min)
 *   bare int ≥ 10  → total minutes (e.g. "90" → 90 min, "125" → 125 min)
 *
 * Returns null when the input cannot be parsed.
 */
export function parseDuration(input: string): number | null {
  const raw = input.trim()
  if (!raw) return null

  const s = raw.toLowerCase()

  // h:mm or h:mm:ss (seconds ignored — exact minutes only)
  const colon = s.match(/^(\d+):(\d{1,2})(?::\d{1,2})?$/)
  if (colon) {
    const hours = Number(colon[1])
    const mins = Number(colon[2])
    if (mins >= 60 || Number.isNaN(hours) || Number.isNaN(mins)) return null
    return hours * 60 + mins
  }

  // decimal hours (must contain a dot)
  if (/^\d+\.\d+$/.test(s)) {
    const hours = Number(s)
    if (Number.isNaN(hours) || hours < 0) return null
    return Math.round(hours * 60)
  }

  // explicit minutes: 90m, 45 min, 45mins, 45 minutes
  const withUnit = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)$/)
  if (withUnit) {
    const mins = Number(withUnit[1])
    if (Number.isNaN(mins) || mins < 0) return null
    return Math.round(mins)
  }

  // bare integer
  if (/^\d+$/.test(s)) {
    const n = Number(s)
    if (n < 0) return null
    // < 10 → minutes; ≥ 10 → total minutes (documented rule)
    return n
  }

  return null
}

/** Format exact minutes as h:mm (e.g. 88 → "1:28"). */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes))
  const h = Math.floor(safe / 60)
  const m = safe % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

/** Format minutes for compact display (e.g. 45 → "0:45", 90 → "1:30"). */
export function formatDurationShort(minutes: number): string {
  return formatDuration(minutes)
}
