import { describe, it, expect } from 'vitest'
import {
  entryDateFromStart,
  elapsedMinutesExact,
  weekStartMonday,
  weekDaysMonday,
  addDays,
  toDenverDateString,
} from './datetime'

describe('entryDateFromStart', () => {
  it('uses Denver calendar date of started_at', () => {
    // Fri Jul 3 2026 11:40pm MDT = Sat Jul 4 05:40 UTC
    const startedAt = '2026-07-04T05:40:00.000Z'
    expect(entryDateFromStart(startedAt)).toBe('2026-07-03')
  })

  it('midnight-crossing timer stays on start date in Denver', () => {
    // Started Fri 11:40pm Denver, stopped Sat 12:20am Denver
    const startedAt = '2026-07-04T05:40:00.000Z' // Fri Jul 3 11:40pm MDT
    const stoppedAt = '2026-07-04T06:20:00.000Z' // Sat Jul 4 12:20am MDT
    expect(entryDateFromStart(startedAt)).toBe('2026-07-03')
    expect(elapsedMinutesExact(startedAt, stoppedAt)).toBe(40)
    // Stopped-at Denver date would be Saturday, but entry date is Friday
    expect(toDenverDateString(stoppedAt)).toBe('2026-07-04')
  })
})

describe('elapsedMinutesExact', () => {
  it('floors to exact whole minutes', () => {
    const start = '2026-07-03T20:00:00.000Z'
    const stop59 = '2026-07-03T20:01:59.000Z'
    const stop60 = '2026-07-03T20:02:00.000Z'
    expect(elapsedMinutesExact(start, stop59)).toBe(1)
    expect(elapsedMinutesExact(start, stop60)).toBe(2)
  })
})

describe('weekStartMonday', () => {
  it('returns Monday of the week containing the date', () => {
    // Thu Jul 3 2025 → Mon Jun 30 2025
    expect(weekStartMonday('2025-07-03')).toBe('2025-06-30')
    // Mon Jul 7 2025 → itself
    expect(weekStartMonday('2025-07-07')).toBe('2025-07-07')
    // Sun Jul 6 2025 → Mon Jun 30 2025
    expect(weekStartMonday('2025-07-06')).toBe('2025-06-30')
  })
})

describe('weekDaysMonday', () => {
  it('returns Mon–Sun for the week', () => {
    const days = weekDaysMonday('2025-07-03')
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2025-06-30')
    expect(days[6]).toBe('2025-07-06')
  })
})

describe('addDays', () => {
  it('adds calendar days', () => {
    expect(addDays('2025-07-03', 1)).toBe('2025-07-04')
    expect(addDays('2025-07-03', -1)).toBe('2025-07-02')
  })
})
