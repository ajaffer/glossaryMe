// Provider-neutral parsing of an LLM's text response into raw terms. Kept separate from the HTTP
// adapters so its robustness (code fences, surrounding prose, braces inside strings) can be
// unit-tested without a network, and so every provider parses output the same way.

import { ExtractionError } from '@/domain/errors'
import type { RawExtractedTerm } from '@/domain/models'

/** Return the first balanced JSON object in `raw` (unwrapping a ```fence``` if present), or null. */
export function extractJsonObject(raw: string): string | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1] : raw
  const start = candidate.indexOf('{')
  if (start === -1) return null
  let depth = 0
  let inString = false
  let escape = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (escape) {
      escape = false
      continue
    }
    if (ch === '\\') {
      escape = true
      continue
    }
    if (ch === '"') inString = !inString
    if (inString) continue
    if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) return candidate.slice(start, i + 1)
  }
  return null
}

/** Parse a model response into raw terms. Throws `ExtractionError` on malformed output. */
export function parseTermsResponse(raw: string): RawExtractedTerm[] {
  const json = extractJsonObject(raw)
  if (!json) throw new ExtractionError('No JSON object found in model response')
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch (e) {
    throw new ExtractionError(`Invalid JSON in model response: ${(e as Error).message}`)
  }
  const terms = (parsed as { terms?: unknown }).terms
  if (!Array.isArray(terms)) throw new ExtractionError('Model response missing "terms" array')
  return terms as RawExtractedTerm[]
}
