import { describe, it, expect } from 'vitest'
import {
  resolveRate,
  resolveProjectRate,
  describeResolvedRate,
  describeProjectRate,
} from './rates'

describe('resolveRate cascade', () => {
  it('level 1: uses project hourly_rate when set (ignores client)', () => {
    const r = resolveRate({ projectHourlyRate: 150, clientDefaultRate: 125 })
    expect(r).toEqual({ rate: 150, source: 'project', inherited: false })
  })

  it('level 2: falls back to client default_rate when project is null', () => {
    const r = resolveRate({ projectHourlyRate: null, clientDefaultRate: 125 })
    expect(r).toEqual({ rate: 125, source: 'client', inherited: true })
  })

  it('returns unresolved when nothing in the cascade is set', () => {
    const r = resolveRate({ projectHourlyRate: null, clientDefaultRate: null })
    expect(r).toEqual({ rate: null, source: null, inherited: false })
  })

  it('treats undefined the same as null', () => {
    const r = resolveRate({ clientDefaultRate: 25 })
    expect(r).toEqual({ rate: 25, source: 'client', inherited: true })
  })

  it('treats an explicit 0 rate as "set" (does not fall through)', () => {
    const r = resolveRate({ projectHourlyRate: 0, clientDefaultRate: 125 })
    expect(r).toEqual({ rate: 0, source: 'project', inherited: false })
  })
})

describe('resolveProjectRate (billing_type aware)', () => {
  it('hourly project runs the cascade', () => {
    const r = resolveProjectRate({
      billingType: 'hourly',
      projectHourlyRate: null,
      clientDefaultRate: 25,
    })
    expect(r).toEqual({ kind: 'hourly', rate: 25, source: 'client', inherited: true })
  })

  it('flat_per_entry project ignores the cascade and uses flat_amount', () => {
    const r = resolveProjectRate({
      billingType: 'flat_per_entry',
      projectFlatAmount: 15,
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

  it('labels a project-set rate', () => {
    const label = describeResolvedRate(resolveRate({ projectHourlyRate: 25 }))
    expect(label).toBe('$25.00/hr (set on project)')
  })

  it('labels an unresolved rate', () => {
    expect(describeResolvedRate(resolveRate({}))).toBe('No rate set')
  })
})

describe('describeProjectRate', () => {
  it('labels a flat_per_entry project', () => {
    const label = describeProjectRate(
      resolveProjectRate({ billingType: 'flat_per_entry', projectFlatAmount: 15 }),
    )
    expect(label).toBe('$15.00 flat per entry')
  })
})
