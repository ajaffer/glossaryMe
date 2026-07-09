// DESIGN INTENT: This is the trust boundary on model output. Everything downstream (merge, storage,
// UI) should be able to assume a validated term is real, quoted, and present on the page, so all such
// filtering should live here rather than leaking into the merge step.

import { CATEGORIES, type Category, type ExtractedTerm, type RawExtractedTerm } from './models'
import { normalizeTermKey } from './term-normalizer'

/** Single words that are never useful as standalone glossary terms. */
const _GENERIC_TERMS = new Set([
  'data',
  'system',
  'systems',
  'user',
  'users',
  'function',
  'functions',
  'method',
  'object',
  'value',
  'string',
  'number',
  'code',
  'service',
  'application',
  'app',
  'feature',
  'tool',
  'thing',
  'process',
  'request',
  'response',
])

export interface ValidationOptions {
  /** Minimum model confidence to keep a term, 0..1. */
  minConfidence: number
  /** Normalized keys to drop — e.g. terms the user marked `known`/`ignored`. */
  excludeKeys: Set<string>
}

/**
 * Filter raw model terms down to trustworthy ones: each must have a context quote, clear the
 * confidence floor, be non-generic, not be excluded, and actually appear on the page. Returns terms
 * deduped by normalized key in input order.
 */
export function validateExtractedTerms(
  raw: RawExtractedTerm[],
  pageText: string,
  options: ValidationOptions,
): ExtractedTerm[] {
  const pageLower = pageText.toLowerCase()
  const seen = new Set<string>()
  const out: ExtractedTerm[] = []
  for (const r of raw) {
    const term = _clean(r, pageLower, options, seen)
    if (term) out.push(term)
  }
  return out
}

function _clean(
  r: RawExtractedTerm,
  pageLower: string,
  options: ValidationOptions,
  seen: Set<string>,
): ExtractedTerm | undefined {
  if (!r || typeof r.term !== 'string' || typeof r.definition !== 'string') return undefined
  const term = r.term.trim()
  const definition = r.definition.trim()
  const key = normalizeTermKey(term)
  if (!key || key.length < 2 || seen.has(key) || options.excludeKeys.has(key)) return undefined
  if (_GENERIC_TERMS.has(key) || definition.length < 8) return undefined
  const confidence = typeof r.confidence === 'number' ? r.confidence : 0
  if (confidence < options.minConfidence) return undefined
  const contextQuote = typeof r.contextQuote === 'string' ? r.contextQuote.trim() : ''
  if (!contextQuote || !_appearsInPage(term, pageLower)) return undefined
  seen.add(key)
  return {
    term,
    definition,
    category: _coerceCategory(r.category),
    contextQuote: contextQuote.slice(0, 240),
    definitionType: r.definitionType === 'explicit' ? 'explicit' : 'inferred',
    aliases: _asStringArray(r.aliases),
    relatedTerms: _asStringArray(r.relatedTerms),
    confidence: Math.max(0, Math.min(1, confidence)),
    difficulty: _clampDifficulty(r.difficulty),
  }
}

function _clampDifficulty(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 3
  return Math.max(1, Math.min(5, n))
}

function _coerceCategory(input: string): Category {
  return CATEGORIES.find((c) => c.toLowerCase() === input?.toLowerCase().trim()) ?? 'General'
}

function _asStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
}

function _appearsInPage(term: string, pageLower: string): boolean {
  const t = term.toLowerCase().trim()
  if (!t) return false
  if (pageLower.includes(t)) return true
  const words = t.split(/\s+/).filter((w) => w.length > 3)
  return words.length > 0 && words.every((w) => pageLower.includes(w))
}
