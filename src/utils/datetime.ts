/** App timezone — all entry dates and display edges use Denver local time. */
export const APP_TIMEZONE = 'America/Denver'

/** Today's calendar date in America/Denver as YYYY-MM-DD. */
export function todayInDenver(now: Date = new Date()): string {
  return formatDateInTimezone(now, APP_TIMEZONE)
}

/** Convert an instant to a YYYY-MM-DD calendar date in America/Denver. */
export function toDenverDateString(instant: Date | string): string {
  const d = typeof instant === 'string' ? new Date(instant) : instant
  return formatDateInTimezone(d, APP_TIMEZONE)
}

/**
 * Entry date for a timer: the calendar date of started_at in Denver.
 * A timer started Fri 11:40pm and stopped Sat 12:20am stays on Friday.
 */
export function entryDateFromStart(startedAt: string): string {
  return toDenverDateString(startedAt)
}

/**
 * Exact whole minutes between two UTC timestamps (floor, no rounding).
 * Server timestamps are the source of truth for saved duration.
 */
export function elapsedMinutesExact(startedAt: string, stoppedAt: string): number {
  const startMs = new Date(startedAt).getTime()
  const stopMs = new Date(stoppedAt).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(stopMs) || stopMs < startMs) return 0
  return Math.floor((stopMs - startMs) / 60_000)
}

/** Live elapsed minutes from started_at to now (floor). UI display only. */
export function liveElapsedMinutes(startedAt: string, now: Date = new Date()): number {
  return elapsedMinutesExact(startedAt, now.toISOString())
}

/** Add calendar days to a YYYY-MM-DD string (timezone-agnostic civil date math). */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** Day of week for a civil date: 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Monday-start week containing `dateStr`. Returns YYYY-MM-DD of that Monday. */
export function weekStartMonday(dateStr: string): string {
  const dow = dayOfWeek(dateStr)
  const daysFromMonday = dow === 0 ? 6 : dow - 1
  return addDays(dateStr, -daysFromMonday)
}

/** Seven YYYY-MM-DD strings Mon–Sun for the week containing `dateStr`. */
export function weekDaysMonday(dateStr: string): string[] {
  const monday = weekStartMonday(dateStr)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** Format a YYYY-MM-DD for display, e.g. "Mon, Jul 3". */
export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}

/** Short weekday label for grid headers (Mon, Tue, …). */
export function weekdayShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(dt)
}

function formatDateInTimezone(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
}
