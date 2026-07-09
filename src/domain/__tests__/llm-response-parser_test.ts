import { describe, expect, it } from 'vitest'
import { extractJsonObject, parseTermsResponse } from '../../adapters/extraction/llm-response-parser'

describe('extractJsonObject', () => {
  it('returns a bare JSON object unchanged', () => {
    expect(extractJsonObject('{"a":1}')).toBe('{"a":1}')
  })

  it('extracts JSON from inside a code fence', () => {
    expect(extractJsonObject('```json\n{"a":1}\n```')).toBe('{"a":1}')
  })

  it('extracts a balanced object ignoring braces inside strings', () => {
    expect(extractJsonObject('prose {"a":"x}y"} trailing')).toBe('{"a":"x}y"}')
  })

  it('returns null when there is no object', () => {
    expect(extractJsonObject('no json here')).toBeNull()
  })
})

describe('parseTermsResponse', () => {
  it('parses a well-formed terms payload', () => {
    const terms = parseTermsResponse('{"terms":[{"term":"X","definition":"d"}]}')
    expect(terms).toHaveLength(1)
    expect(terms[0].term).toBe('X')
  })

  it('tolerates prose around the JSON', () => {
    const terms = parseTermsResponse('Here you go:\n{"terms":[{"term":"Y"}]}\nThanks!')
    expect(terms[0].term).toBe('Y')
  })

  it('throws when no JSON object is present', () => {
    expect(() => parseTermsResponse('sorry, no terms')).toThrow()
  })

  it('throws when the terms array is missing', () => {
    expect(() => parseTermsResponse('{"items":[]}')).toThrow()
  })
})
