import { describe, expect, it } from 'vitest'
import { makeHarness } from './support'
import { pageWith, rawTerm } from './fakes'
import { TermNotFound } from '../errors'

const SPEC = { tabId: 1, trigger: 'manual' as const }

/** Seed a couple of terms via a real capture so tests exercise natural flows. */
async function seedTwoTerms(h: ReturnType<typeof makeHarness>) {
  const a = rawTerm({ term: 'Idempotency', category: 'Distributed Systems' })
  const b = rawTerm({
    term: 'Bcrypt',
    category: 'Security',
    definition: 'A password hashing function with a tunable work factor.',
    contextQuote: 'Bcrypt is a password hashing function.',
  })
  h.extractor.setTerms([a, b])
  h.pageReader.setPage(pageWith([a, b]))
  await h.capture.addCapture(SPEC)
}

describe('TermService reads', () => {
  it('returns an empty collective when there are no terms', async () => {
    const h = makeHarness()
    expect((await h.terms.getTerms({})).terms).toEqual([])
  })

  it('getTerm throws TermNotFound for an unknown key', async () => {
    const h = makeHarness()
    await expect(h.terms.getTerm({ key: 'nope' })).rejects.toBeInstanceOf(TermNotFound)
  })

  it('filters by search across term and definition', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const { terms } = await h.terms.getTerms({ search: 'password' })
    expect(terms.map((t) => t.term)).toEqual(['Bcrypt'])
  })

  it('filters by category', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const { terms } = await h.terms.getTerms({ category: 'Security' })
    expect(terms.map((t) => t.term)).toEqual(['Bcrypt'])
  })
})

describe('TermService mutations', () => {
  it('updates the definition and marks it user-edited', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const updated = await h.terms.updateTerm({ key: 'idempotency', definition: 'My own words.' })
    expect(updated.definition).toBe('My own words.')
    expect(updated.editedByUser).toBe(true)
  })

  it('folds a status change into updateTerm', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const updated = await h.terms.updateTerm({ key: 'idempotency', status: 'ignored' })
    expect(updated.status).toBe('ignored')
  })

  it('updateTerm throws TermNotFound for an unknown key', async () => {
    const h = makeHarness()
    await expect(h.terms.updateTerm({ key: 'nope', status: 'known' })).rejects.toBeInstanceOf(TermNotFound)
  })

  it('removes a term', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const removal = await h.terms.removeTerm({ key: 'bcrypt' })
    expect(removal.removed).toBe(true)
    await expect(h.terms.getTerm({ key: 'bcrypt' })).rejects.toBeInstanceOf(TermNotFound)
  })

  it('removeTerm throws TermNotFound for an unknown key', async () => {
    const h = makeHarness()
    await expect(h.terms.removeTerm({ key: 'nope' })).rejects.toBeInstanceOf(TermNotFound)
  })

  it('removeTerm also deletes the term mentions', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    expect((await h.terms.getMentions({ termKey: 'bcrypt' })).mentions).toHaveLength(1)
    await h.terms.removeTerm({ key: 'bcrypt' })
    expect((await h.terms.getMentions({ termKey: 'bcrypt' })).mentions).toHaveLength(0)
  })
})

describe('TermService bulk removal', () => {
  it('removeTerms by keys deletes those terms and their mentions', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const result = await h.terms.removeTerms({ scope: 'keys', keys: ['bcrypt'] })
    expect(result.removed).toBe(1)
    expect((await h.terms.getTerms({})).terms.map((t) => t.term)).toEqual(['Idempotency'])
    expect((await h.terms.getMentions({ termKey: 'bcrypt' })).mentions).toHaveLength(0)
  })

  it('removeTerms by keys skips unknown keys', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const result = await h.terms.removeTerms({ scope: 'keys', keys: ['bcrypt', 'nope'] })
    expect(result.removed).toBe(1)
  })

  it('removeTerms scope all wipes the whole glossary', async () => {
    const h = makeHarness()
    await seedTwoTerms(h)
    const result = await h.terms.removeTerms({ scope: 'all' })
    expect(result.removed).toBe(2)
    expect((await h.terms.getTerms({})).terms).toEqual([])
    expect((await h.terms.getMentions({ termKey: 'idempotency' })).mentions).toHaveLength(0)
  })
})
