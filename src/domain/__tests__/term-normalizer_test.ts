import { describe, expect, it } from 'vitest'
import { canonicalizeUrl, domainMatches, normalizeTermKey } from '../term-normalizer'

describe('normalizeTermKey', () => {
  it('lowercases and trims', () => {
    expect(normalizeTermKey('  Idempotency  ')).toBe('idempotency')
  })

  it('preserves internal technical punctuation', () => {
    expect(normalizeTermKey('Node.js')).toBe('node.js')
    expect(normalizeTermKey('C#')).toBe('c#')
    expect(normalizeTermKey('CI/CD')).toBe('ci/cd')
  })

  it('strips surrounding punctuation and quotes', () => {
    expect(normalizeTermKey('"Quorum"')).toBe('quorum')
    expect(normalizeTermKey('(eventual consistency).')).toBe('eventual consistency')
  })

  it('collapses internal whitespace', () => {
    expect(normalizeTermKey('load   balancer')).toBe('load balancer')
  })

  it('maps smart quotes so variants dedupe together', () => {
    expect(normalizeTermKey('don’t')).toBe(normalizeTermKey("don't"))
  })
})

describe('canonicalizeUrl', () => {
  it('drops the hash fragment', () => {
    expect(canonicalizeUrl('https://x.com/a#frag')).toBe('https://x.com/a')
  })

  it('drops tracking params but keeps real ones', () => {
    expect(canonicalizeUrl('https://x.com/a?utm_source=z&id=5')).toBe('https://x.com/a?id=5')
  })

  it('sorts query params for stability', () => {
    expect(canonicalizeUrl('https://x.com/a?b=2&a=1')).toBe('https://x.com/a?a=1&b=2')
  })

  it('removes a trailing slash but keeps root', () => {
    expect(canonicalizeUrl('https://x.com/a/')).toBe('https://x.com/a')
    expect(canonicalizeUrl('https://x.com/')).toBe('https://x.com/')
  })

  it('lowercases the host', () => {
    expect(canonicalizeUrl('https://X.COM/a')).toBe('https://x.com/a')
  })
})

describe('domainMatches', () => {
  it('matches the domain itself and subdomains', () => {
    expect(domainMatches('mail.google.com', ['google.com'])).toBe(true)
    expect(domainMatches('google.com', ['google.com'])).toBe(true)
  })

  it('does not match unrelated domains or suffix tricks', () => {
    expect(domainMatches('notgoogle.com', ['google.com'])).toBe(false)
    expect(domainMatches('evil.com', ['google.com'])).toBe(false)
  })
})
