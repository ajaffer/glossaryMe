import { describe, expect, it } from 'vitest'
import { selectInterestingTerms } from '../term-selector'
import type { ExtractedTerm } from '../models'

function term(name: string, difficulty: number, confidence = 0.8): ExtractedTerm {
  return {
    term: name,
    definition: 'A definition long enough to pass.',
    category: 'General',
    contextQuote: 'quote',
    definitionType: 'explicit',
    aliases: [],
    relatedTerms: [],
    confidence,
    difficulty,
  }
}

describe('selectInterestingTerms', () => {
  it('drops terms below the difficulty floor', () => {
    const out = selectInterestingTerms([term('a', 2), term('b', 4)], { maxTerms: 10, minDifficulty: 3 })
    expect(out.map((t) => t.term)).toEqual(['b'])
  })

  it('ranks by difficulty, then confidence', () => {
    const out = selectInterestingTerms([term('low', 3, 0.9), term('high', 5, 0.5), term('mid', 4, 0.9)], {
      maxTerms: 10,
      minDifficulty: 1,
    })
    expect(out.map((t) => t.term)).toEqual(['high', 'mid', 'low'])
  })

  it('keeps at most maxTerms', () => {
    const terms = [term('a', 5), term('b', 5, 0.9), term('c', 4), term('d', 3)]
    const out = selectInterestingTerms(terms, { maxTerms: 2, minDifficulty: 1 })
    expect(out).toHaveLength(2)
    expect(out.map((t) => t.term)).toEqual(['b', 'a'])
  })

  it('returns nothing when maxTerms is zero', () => {
    expect(selectInterestingTerms([term('a', 5)], { maxTerms: 0, minDifficulty: 1 })).toEqual([])
  })

  it('ranks a liked category above a higher-difficulty disliked one', () => {
    const liked: ExtractedTerm = { ...term('Bcrypt', 4), category: 'Security' }
    const disliked: ExtractedTerm = { ...term('Flexbox', 5), category: 'Frontend' }
    const out = selectInterestingTerms([disliked, liked], {
      maxTerms: 2,
      minDifficulty: 1,
      likedCategories: new Set(['Security']),
      dislikedCategories: new Set(['Frontend']),
    })
    // Bcrypt: 4 + 0.5 = 4.5 beats Flexbox: 5 - 1 = 4.
    expect(out.map((t) => t.term)).toEqual(['Bcrypt', 'Flexbox'])
  })
})
