import { describe, expect, it } from 'vitest'
import { computePreferences } from '../term-preferences'
import type { Category, Term, TermInterest } from '../models'

function term(name: string, category: Category, interest: TermInterest): Term {
  return {
    key: name.toLowerCase(),
    term: name,
    definition: 'A definition long enough.',
    category,
    aliases: [],
    relatedTerms: [],
    definitionType: 'explicit',
    confidence: 0.9,
    difficulty: 3,
    interest,
    status: 'learning',
    editedByUser: false,
    createdAt: 1,
    updatedAt: 1,
    lastSeenAt: 1,
  }
}

describe('computePreferences', () => {
  it('returns an empty profile when there are no votes', () => {
    const prefs = computePreferences([term('Raft', 'Distributed Systems', 'neutral')])
    expect(prefs.hint).toBe('')
    expect(prefs.likedCategories.size).toBe(0)
    expect(prefs.dislikedCategories.size).toBe(0)
  })

  it('derives liked categories and names from up-votes', () => {
    const prefs = computePreferences([term('Raft', 'Distributed Systems', 'up')])
    expect([...prefs.likedCategories]).toEqual(['Distributed Systems'])
    expect(prefs.hint).toContain('Raft')
    expect(prefs.hint.toLowerCase()).toContain('especially interested')
  })

  it('derives disliked categories from down-votes', () => {
    const prefs = computePreferences([term('Flexbox', 'Frontend', 'down')])
    expect([...prefs.dislikedCategories]).toEqual(['Frontend'])
    expect(prefs.hint.toLowerCase()).toContain('less interested')
  })

  it('does not treat a category as disliked when it is also liked', () => {
    const prefs = computePreferences([
      term('Raft', 'Distributed Systems', 'up'),
      term('Gossip', 'Distributed Systems', 'down'),
    ])
    expect(prefs.dislikedCategories.size).toBe(0)
    expect([...prefs.likedCategories]).toEqual(['Distributed Systems'])
  })
})
