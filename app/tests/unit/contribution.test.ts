import { describe, expect, it } from 'vitest'
import { contribution, feeShare } from '../../shared/contribution'

describe('contribution to the Community Bank', () => {
  it('shares the fee equally between client and contractor', () => {
    expect(feeShare(2000, 'client')).toBe(1000)
    expect(feeShare(2000, 'contractor')).toBe(1000)
  })
  it('gives the remainder cent to the client', () => {
    expect(feeShare(2001, 'client')).toBe(1001)
    expect(feeShare(2001, 'contractor')).toBe(1000)
    expect(feeShare(2001, 'client') + feeShare(2001, 'contractor')).toBe(2001)
  })
  it('divides by the number of parties and the client takes the remainder', () => {
    expect(feeShare(100, 'client', 3)).toBe(34)
    expect(feeShare(100, 'contractor', 3)).toBe(33)
  })
  it('counts only fees actually transferred', () => {
    const r = contribution([
      { fee_transferred: 2000, value: 100000, my_party: 'contractor' },
      { fee_transferred: 0, value: 50000, my_party: 'contractor' }, // active, nothing transferred
    ])
    expect(r).toEqual({ contribution: 1000, turnover: 100000, contracts: 1 })
  })
  it('turnover is the sum of contract values, not contribution × 50', () => {
    const r = contribution([
      { fee_transferred: 2000, value: 100000, my_party: 'client' },
      { fee_transferred: 4001, value: 200050, my_party: 'client' },
    ])
    expect(r.contribution).toBe(1000 + 2001)
    expect(r.turnover).toBe(300050)
    expect(r.contribution * 50).not.toBe(r.turnover)
  })
})
