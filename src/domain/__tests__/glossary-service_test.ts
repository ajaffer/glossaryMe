import { describe, expect, it } from 'vitest'
import { makeHarness } from './support'
import { pageWith, rawTerm } from './fakes'
import { InvalidBackup } from '../errors'

const SPEC = { tabId: 1, trigger: 'manual' as const }

async function seed(h: ReturnType<typeof makeHarness>) {
  const a = rawTerm({ term: 'Idempotency', category: 'Distributed Systems' })
  const b = rawTerm({
    term: 'Bcrypt',
    category: 'Security',
    contextQuote: 'Bcrypt is a password hashing function.',
  })
  h.extractor.setTerms([a, b])
  h.pageReader.setPage(pageWith([a, b]))
  await h.capture.addCapture(SPEC)
}

describe('GlossaryService export', () => {
  it('renders Markdown grouped by category', async () => {
    const h = makeHarness()
    await seed(h)
    const { content, format } = await h.glossary.getGlossaryExport({ format: 'md' })
    expect(format).toBe('md')
    expect(content).toContain('## Distributed Systems')
    expect(content).toContain('### Idempotency')
    expect(content).toContain('## Security')
  })

  it('omits ignored terms from Markdown', async () => {
    const h = makeHarness()
    await seed(h)
    await h.terms.updateTerm({ key: 'bcrypt', status: 'ignored' })
    const { content } = await h.glossary.getGlossaryExport({ format: 'md' })
    expect(content).not.toContain('### Bcrypt')
  })

  it('renders a valid JSON backup', async () => {
    const h = makeHarness()
    await seed(h)
    const { content } = await h.glossary.getGlossaryExport({ format: 'json' })
    const parsed = JSON.parse(content)
    expect(parsed.version).toBe(1)
    expect(parsed.terms).toHaveLength(2)
  })
})

describe('GlossaryService import (updateGlossary)', () => {
  it('restores a JSON backup, replacing existing data', async () => {
    const h = makeHarness()
    await seed(h)
    const { content } = await h.glossary.getGlossaryExport({ format: 'json' })

    const fresh = makeHarness()
    const result = await fresh.glossary.updateGlossary({ backup: content })

    expect(result.importedTerms).toBe(2)
    expect((await fresh.terms.getTerms({})).terms).toHaveLength(2)
  })

  it('throws InvalidBackup for malformed input', async () => {
    const h = makeHarness()
    await expect(h.glossary.updateGlossary({ backup: '{"nope":true}' })).rejects.toBeInstanceOf(InvalidBackup)
  })
})
