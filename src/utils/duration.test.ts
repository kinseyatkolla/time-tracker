import { describe, it, expect } from 'vitest'
import { parseDuration, formatDuration } from './duration'

describe('parseDuration', () => {
  it('parses h:mm', () => {
    expect(parseDuration('1:28')).toBe(88)
    expect(parseDuration('0:45')).toBe(45)
    expect(parseDuration('2:00')).toBe(120)
  })

  it('rejects invalid h:mm', () => {
    expect(parseDuration('1:60')).toBeNull()
  })

  it('parses decimal hours', () => {
    expect(parseDuration('1.5')).toBe(90)
    expect(parseDuration('0.5')).toBe(30)
    expect(parseDuration('2.25')).toBe(135)
  })

  it('parses minute units', () => {
    expect(parseDuration('90m')).toBe(90)
    expect(parseDuration('45 min')).toBe(45)
    expect(parseDuration('45mins')).toBe(45)
    expect(parseDuration('30 minutes')).toBe(30)
  })

  it('parses bare integers < 10 as minutes', () => {
    expect(parseDuration('5')).toBe(5)
    expect(parseDuration('9')).toBe(9)
  })

  it('parses bare integers ≥ 10 as total minutes', () => {
    expect(parseDuration('10')).toBe(10)
    expect(parseDuration('90')).toBe(90)
    expect(parseDuration('125')).toBe(125)
  })

  it('returns null for empty or unparseable input', () => {
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(parseDuration('1h30')).toBeNull()
  })
})

describe('formatDuration', () => {
  it('formats minutes as h:mm', () => {
    expect(formatDuration(88)).toBe('1:28')
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(45)).toBe('0:45')
  })
})
