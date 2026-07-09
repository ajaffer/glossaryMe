import { describe, expect, it } from 'vitest'
import { estimateCaptureCostUsd, estimateTotalCostUsd } from '../pricing'
import type { Capture } from '../models'

function capture(over: Partial<Capture>): Capture {
  return {
    id: 'c',
    url: 'https://x/a',
    domain: 'x',
    title: 'A',
    status: 'success',
    termsFound: 0,
    newTerms: 0,
    message: '',
    error: '',
    inputChars: 0,
    provider: 'anthropic',
    model: 'claude-sonnet-4-6',
    durationMs: 0,
    createdAt: 1,
    ...over,
  }
}

describe('estimateCaptureCostUsd', () => {
  it('is free for local (ollama) regardless of model', () => {
    expect(
      estimateCaptureCostUsd({ provider: 'ollama', model: 'tinyllama', inputChars: 40_000, termsFound: 6 }),
    ).toBe(0)
  })

  it('returns null for an unknown model', () => {
    expect(
      estimateCaptureCostUsd({ provider: 'openai', model: 'mystery-model', inputChars: 100, termsFound: 1 }),
    ).toBeNull()
  })

  it('computes input + output cost from the table', () => {
    // 4000 chars => 1000 input tokens; 10 terms => 700 output tokens. sonnet 4.6 = $3/$15 per MTok.
    const cost = estimateCaptureCostUsd({
      provider: 'anthropic',
      model: 'claude-sonnet-4-6',
      inputChars: 4000,
      termsFound: 10,
    })
    expect(cost).toBeCloseTo((1000 / 1e6) * 3 + (700 / 1e6) * 15, 10)
  })
})

describe('estimateTotalCostUsd', () => {
  it('sums known costs and ignores free captures', () => {
    const { usd, hasUnknown } = estimateTotalCostUsd([
      capture({ provider: 'ollama', model: 'tinyllama', inputChars: 9999, termsFound: 5 }),
      capture({ model: 'claude-sonnet-4-6', inputChars: 4000, termsFound: 0 }),
    ])
    expect(hasUnknown).toBe(false)
    expect(usd).toBeCloseTo((1000 / 1e6) * 3, 10)
  })

  it('flags unknown-priced captures', () => {
    const { hasUnknown } = estimateTotalCostUsd([capture({ provider: 'openai', model: 'mystery' })])
    expect(hasUnknown).toBe(true)
  })
})
