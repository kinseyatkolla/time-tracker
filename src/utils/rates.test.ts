import { describe, it, expect } from 'vitest'
import {
  resolveRate,
  resolveTaskRate,
  describeResolvedRate,
  describeTaskRate,
} from './rates'

describe('resolveRate cascade', () => {
  it('level 1: uses task rate_override when set (ignores project & client)', () => {
    const r = resolveRate({
      taskRateOverride: 200,
      projectHourlyRate: 150,
      clientDefaultRate: 125,
    })
    expect(r).toEqual({ rate: 200, source: 'task', inherited: false })
  })

  it('level 2: falls back to project hourly_rate when task override is null', () => {
    const r = resolveRate({
      taskRateOverride: null,
      projectHourlyRate: 150,
      clientDefaultRate: 125,
    })
    expect(r).toEqual({ rate: 150, source: 'project', inherited: true })
  })

  it('level 3: falls back to client default_rate when task & project are null', () => {
    const r = resolveRate({
      taskRateOverride: null,
      projectHourlyRate: null,
      clientDefaultRate: 125,
    })
    expect(r).toEqual({ rate: 125, source: 'client', inherited: true })
  })

  it('returns unresolved when nothing in the cascade is set', () => {
    const r = resolveRate({
      taskRateOverride: null,
      projectHourlyRate: null,
      clientDefaultRate: null,
    })
    expect(r).toEqual({ rate: null, source: null, inherited: false })
  })

  it('treats undefined the same as null', () => {
    const r = resolveRate({ clientDefaultRate: 25 })
    expect(r).toEqual({ rate: 25, source: 'client', inherited: true })
  })

  it('treats an explicit 0 rate as "set" (does not fall through)', () => {
    const r = resolveRate({
      taskRateOverride: 0,
      projectHourlyRate: 150,
      clientDefaultRate: 125,
    })
    expect(r).toEqual({ rate: 0, source: 'task', inherited: false })
  })
})

describe('resolveTaskRate (billing_type aware)', () => {
  it('hourly task runs the cascade', () => {
    const r = resolveTaskRate({
      billingType: 'hourly',
      taskRateOverride: null,
      projectHourlyRate: null,
      clientDefaultRate: 25,
    })
    expect(r).toEqual({ kind: 'hourly', rate: 25, source: 'client', inherited: true })
  })

  it('flat_per_entry task ignores the cascade and uses flat_amount', () => {
    const r = resolveTaskRate({
      billingType: 'flat_per_entry',
      taskFlatAmount: 15,
      projectHourlyRate: 150,
      clientDefaultRate: 125,
    })
    expect(r).toEqual({ kind: 'flat', flatAmount: 15 })
  })
})

describe('describeResolvedRate', () => {
  it('labels a client-inherited rate', () => {
    const label = describeResolvedRate(resolveRate({ clientDefaultRate: 125 }))
    expect(label).toBe('$125.00/hr (inherited from client)')
  })

  it('labels a task-set rate', () => {
    const label = describeResolvedRate(resolveRate({ taskRateOverride: 25 }))
    expect(label).toBe('$25.00/hr (set on task)')
  })

  it('labels a project-inherited rate', () => {
    const label = describeResolvedRate(
      resolveRate({ projectHourlyRate: 150, clientDefaultRate: 125 }),
    )
    expect(label).toBe('$150.00/hr (inherited from project)')
  })

  it('labels an unresolved rate', () => {
    expect(describeResolvedRate(resolveRate({}))).toBe('No rate set')
  })
})

describe('describeTaskRate', () => {
  it('labels a flat_per_entry task', () => {
    const label = describeTaskRate(
      resolveTaskRate({ billingType: 'flat_per_entry', taskFlatAmount: 15 }),
    )
    expect(label).toBe('$15.00 flat per entry')
  })
})
