import { describe, expect, it } from 'vitest'
import { backfillTerm } from '../term-backfill'

describe('backfillTerm', () => {
  it('fills missing newer fields with defaults', () => {
    const old = { key: 'idempotency', term: 'Idempotency', createdAt: 100, updatedAt: 200 }
    const out = backfillTerm(old)
    expect(out.difficulty).toBe(3)
    expect(out.interest).toBe('neutral')
    expect(out.lastSeenAt).toBe(200) // from updatedAt
    expect(out.aliases).toEqual([])
    expect(out.relatedTerms).toEqual([])
  })

  it('falls back to createdAt for lastSeenAt when updatedAt is missing', () => {
    expect(backfillTerm({ key: 'x', createdAt: 50 }).lastSeenAt).toBe(50)
  })

  it('preserves valid existing values', () => {
    const term = {
      key: 'raft',
      difficulty: 5,
      interest: 'up',
      lastSeenAt: 999,
      aliases: ['consensus'],
      relatedTerms: ['paxos'],
      updatedAt: 1,
    }
    expect(backfillTerm(term)).toMatchObject({
      difficulty: 5,
      interest: 'up',
      lastSeenAt: 999,
      aliases: ['consensus'],
      relatedTerms: ['paxos'],
    })
  })
})
