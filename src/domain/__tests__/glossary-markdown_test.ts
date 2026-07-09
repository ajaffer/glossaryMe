import { describe, expect, it } from 'vitest'
import { buildMarkdown } from '../glossary-markdown'
import type { Mention, Source, Term } from '../models'

function term(over: Partial<Term>): Term {
  return {
    key: 'idempotency',
    term: 'Idempotency',
    definition: 'Same effect whether applied once or many times.',
    category: 'Distributed Systems',
    aliases: [],
    relatedTerms: [],
    definitionType: 'explicit',
    confidence: 0.9,
    difficulty: 3,
    interest: 'neutral',
    status: 'learning',
    editedByUser: false,
    createdAt: 1,
    updatedAt: 1,
    lastSeenAt: 1,
    ...over,
  }
}

const SOURCE: Source = {
  id: 'src1',
  url: 'https://docs.example.com/g',
  canonicalUrl: 'https://docs.example.com/g',
  title: 'Guide',
  domain: 'docs.example.com',
  capturedAt: 1,
}

const MENTION: Mention = {
  id: 'm1',
  termKey: 'idempotency',
  sourceId: 'src1',
  contextQuote: 'q',
  definitionType: 'explicit',
  relevance: 0.9,
  createdAt: 1,
}

describe('buildMarkdown', () => {
  it('groups terms under category headings with their definition', () => {
    const md = buildMarkdown([term({})], [SOURCE], [MENTION], 0)
    expect(md).toContain('## Distributed Systems')
    expect(md).toContain('### Idempotency')
    expect(md).toContain('Same effect whether applied once')
  })

  it('lists source links for a term', () => {
    const md = buildMarkdown([term({})], [SOURCE], [MENTION], 0)
    expect(md).toContain('[Guide](https://docs.example.com/g)')
  })

  it('renders aliases when present', () => {
    const md = buildMarkdown([term({ aliases: ['idempotent'] })], [SOURCE], [MENTION], 0)
    expect(md).toContain('idempotent')
  })

  it('excludes ignored terms', () => {
    const md = buildMarkdown([term({ status: 'ignored' })], [SOURCE], [MENTION], 0)
    expect(md).not.toContain('### Idempotency')
  })
})
