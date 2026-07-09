import { describe, expect, it } from 'vitest'
import { makeHarness } from './support'
import { pageWith, rawTerm } from './fakes'

const SPEC = { tabId: 1, trigger: 'manual' as const }

describe('CaptureService.addCapture', () => {
  it('stores one source and all extracted terms', async () => {
    const h = makeHarness()
    const t1 = rawTerm({ term: 'Idempotency' })
    const t2 = rawTerm({ term: 'Quorum', contextQuote: 'A quorum is a majority of nodes.' })
    h.extractor.setTerms([t1, t2])
    h.pageReader.setPage(pageWith([t1, t2]))

    const result = await h.capture.addCapture(SPEC)

    expect(result.status).toBe('success')
    expect(result.termsFound).toBe(2)
    expect(result.newTerms).toBe(2)
    expect(result.provider).toBe('anthropic')
    expect(result.model).toBe('claude-sonnet-4-6')
    const { terms } = await h.terms.getTerms({})
    expect(terms.map((t) => t.term).sort()).toEqual(['Idempotency', 'Quorum'])
    const { mentions } = await h.terms.getMentions({ termKey: 'idempotency' })
    expect(mentions).toHaveLength(1)
    expect(mentions[0].source.url).toBe('https://docs.example.com/guide')
  })

  it('does not duplicate the source or mentions when the same URL is re-captured', async () => {
    const h = makeHarness()
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    h.pageReader.setPage(pageWith([t]))

    await h.capture.addCapture(SPEC)
    const second = await h.capture.addCapture(SPEC)

    expect(second.newTerms).toBe(0)
    const { mentions } = await h.terms.getMentions({ termKey: 'idempotency' })
    expect(mentions).toHaveLength(1)
  })

  it('appends a mention when the same term appears on a second URL', async () => {
    const h = makeHarness()
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])

    h.pageReader.setPage(
      pageWith([t], { url: 'https://a.example.com/x', canonicalUrl: 'https://a.example.com/x' }),
    )
    await h.capture.addCapture(SPEC)
    h.pageReader.setPage(
      pageWith([t], { url: 'https://b.example.com/y', canonicalUrl: 'https://b.example.com/y' }),
    )
    await h.capture.addCapture(SPEC)

    const { terms } = await h.terms.getTerms({})
    expect(terms).toHaveLength(1)
    const { mentions } = await h.terms.getMentions({ termKey: 'idempotency' })
    expect(mentions).toHaveLength(2)
  })

  it('caps mentions per term at the configured limit', async () => {
    const h = makeHarness({
      capture: {
        minWords: 50,
        maxChars: 48_000,
        maxMentionsPerTerm: 2,
        minConfidence: 0.6,
        maxTermsPerCapture: 25,
        minDifficulty: 1,
      },
      apiKey: 'sk-test',
    })
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    for (let i = 0; i < 4; i++) {
      const url = `https://s${i}.example.com/p`
      h.pageReader.setPage(pageWith([t], { url, canonicalUrl: url }))
      await h.capture.addCapture(SPEC)
    }
    const { mentions } = await h.terms.getMentions({ termKey: 'idempotency' })
    expect(mentions).toHaveLength(2)
  })

  it('excludes known terms from re-extraction, counting only genuinely new terms', async () => {
    const h = makeHarness()
    const known = rawTerm({ term: 'Idempotency' })
    const fresh = rawTerm({ term: 'Quorum', contextQuote: 'A quorum is a majority of nodes.' })
    h.extractor.setTerms([known])
    h.pageReader.setPage(
      pageWith([known], { url: 'https://a.example.com/x', canonicalUrl: 'https://a.example.com/x' }),
    )
    await h.capture.addCapture(SPEC)
    await h.terms.updateTerm({ key: 'idempotency', status: 'known' })

    h.extractor.setTerms([known, fresh])
    h.pageReader.setPage(
      pageWith([known, fresh], { url: 'https://b.example.com/y', canonicalUrl: 'https://b.example.com/y' }),
    )
    const result = await h.capture.addCapture(SPEC)

    expect(result.newTerms).toBe(1)
    const { mentions } = await h.terms.getMentions({ termKey: 'idempotency' })
    expect(mentions).toHaveLength(1)
  })

  it('returns an error capture (without throwing) when the API key is missing', async () => {
    const h = makeHarness({ apiKey: '' })
    h.extractor.setTerms([rawTerm()])
    h.pageReader.setPage(pageWith([rawTerm()]))

    const result = await h.capture.addCapture(SPEC)

    expect(result.status).toBe('error')
    expect(result.message.toLowerCase()).toContain('api key')
    const { captures } = await h.capture.getCaptures({})
    expect(captures[0].status).toBe('error')
  })

  it('keeps only the hardest terms above the difficulty floor', async () => {
    const h = makeHarness({
      capture: {
        minWords: 50,
        maxChars: 48_000,
        maxMentionsPerTerm: 10,
        minConfidence: 0.6,
        maxTermsPerCapture: 2,
        minDifficulty: 3,
      },
    })
    const hard = rawTerm({ term: 'Raft', difficulty: 5, contextQuote: 'Raft is a consensus algorithm.' })
    const mid = rawTerm({ term: 'Quorum', difficulty: 4, contextQuote: 'A quorum is a majority of nodes.' })
    const easy = rawTerm({ term: 'Cache', difficulty: 2, contextQuote: 'A cache stores recent results.' })
    h.extractor.setTerms([hard, mid, easy])
    h.pageReader.setPage(pageWith([hard, mid, easy]))

    const result = await h.capture.addCapture(SPEC)

    expect(result.newTerms).toBe(2)
    const { terms } = await h.terms.getTerms({})
    expect(terms.map((t) => t.term).sort()).toEqual(['Quorum', 'Raft'])
  })

  it('captures with a keyless provider (ollama) without requiring an API key', async () => {
    const h = makeHarness({ provider: 'ollama' })
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    h.pageReader.setPage(pageWith([t]))

    const result = await h.capture.addCapture(SPEC)

    expect(result.status).toBe('success')
    expect((await h.terms.getTerms({})).terms.map((t) => t.term)).toEqual(['Idempotency'])
  })

  it('skips pages below the minimum word count', async () => {
    const h = makeHarness()
    const t = rawTerm()
    h.extractor.setTerms([t])
    h.pageReader.setPage({
      url: 'https://docs.example.com/short',
      canonicalUrl: 'https://docs.example.com/short',
      title: 'Short',
      domain: 'docs.example.com',
      text: 'Too short.',
      wordCount: 2,
    })

    const result = await h.capture.addCapture(SPEC)
    expect(result.status).toBe('skipped')
  })

  it('skips blocklisted domains', async () => {
    const h = makeHarness()
    const t = rawTerm()
    h.extractor.setTerms([t])
    h.pageReader.setPage(
      pageWith([t], {
        url: 'https://blocked.example.com/p',
        canonicalUrl: 'https://blocked.example.com/p',
        domain: 'blocked.example.com',
      }),
    )

    const result = await h.capture.addCapture(SPEC)
    expect(result.status).toBe('skipped')
  })

  it('returns an error capture when extraction fails', async () => {
    const h = makeHarness()
    h.extractor.setError(new Error('boom'))
    h.pageReader.setPage(pageWith([rawTerm()]))

    const result = await h.capture.addCapture(SPEC)
    expect(result.status).toBe('error')
  })

  it('captures from a short selection, bypassing the word-count floor', async () => {
    const h = makeHarness()
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    // No pageReader page is set for the selection path; the selection text is used directly.
    const result = await h.capture.addCapture({
      tabId: 1,
      trigger: 'manual',
      selection: {
        text: 'Idempotency means repeating the request has no additional effect.',
        url: 'https://blog.example.com/post',
        title: 'A short post',
      },
    })

    expect(result.status).toBe('success')
    expect((await h.terms.getTerms({})).terms.map((t) => t.term)).toEqual(['Idempotency'])
  })

  it('refreshes lastSeenAt on every re-read, even of the same page', async () => {
    const h = makeHarness()
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    h.pageReader.setPage(pageWith([t]))
    await h.capture.addCapture(SPEC)
    const first = (await h.terms.getTerm({ key: 'idempotency' })).lastSeenAt

    h.clock.advance(60_000)
    await h.capture.addCapture(SPEC) // same page again

    const second = (await h.terms.getTerm({ key: 'idempotency' })).lastSeenAt
    expect(second).toBeGreaterThan(first)
  })

  it('passes a personalization hint to the extractor once a term is voted', async () => {
    const h = makeHarness()
    const t = rawTerm({ term: 'Idempotency' })
    h.extractor.setTerms([t])
    h.pageReader.setPage(pageWith([t]))
    await h.capture.addCapture(SPEC)
    expect(h.extractor.lastOptions?.interests).toBe('')

    await h.terms.updateTerm({ key: 'idempotency', interest: 'up' })
    await h.capture.addCapture(SPEC)
    expect(h.extractor.lastOptions?.interests).toContain('Idempotency')
  })
})
