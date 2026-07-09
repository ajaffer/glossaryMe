import { describe, expect, it } from 'vitest'
import { estimateCaptureMs } from '../capture-eta'
import type { Capture } from '../models'

function cap(over: Partial<Capture>): Capture {
  return {
    id: 'c',
    url: 'u',
    domain: 'd',
    title: 't',
    status: 'success',
    termsFound: 0,
    newTerms: 0,
    message: '',
    error: '',
    inputChars: 1000,
    provider: 'anthropic',
    model: 'claude-sonnet-4-6',
    durationMs: 1000,
    createdAt: 0,
    ...over,
  }
}

describe('estimateCaptureMs', () => {
  it('returns 0 when there is no usable history', () => {
    expect(estimateCaptureMs([], 'anthropic', 'claude-sonnet-4-6', 1000)).toBe(0)
  })

  it('returns 0 when inputChars is not positive', () => {
    expect(estimateCaptureMs([cap({})], 'anthropic', 'claude-sonnet-4-6', 0)).toBe(0)
  })

  it('averages ms-per-char across matching captures and scales to input size', () => {
    const history = [
      cap({ durationMs: 1000, inputChars: 1000 }), // 1 ms/char
      cap({ durationMs: 3000, inputChars: 1000 }), // 3 ms/char
    ]
    // avg 2 ms/char × 500 chars = 1000ms
    expect(estimateCaptureMs(history, 'anthropic', 'claude-sonnet-4-6', 500)).toBe(1000)
  })

  it('ignores other providers/models, failures, and zero-duration records', () => {
    const history = [
      cap({ durationMs: 9000, inputChars: 1000, provider: 'openai' }),
      cap({ durationMs: 9000, inputChars: 1000, model: 'other' }),
      cap({ durationMs: 9000, inputChars: 1000, status: 'error' }),
      cap({ durationMs: 0, inputChars: 1000 }),
      cap({ durationMs: 2000, inputChars: 1000 }), // the only valid sample: 2 ms/char
    ]
    expect(estimateCaptureMs(history, 'anthropic', 'claude-sonnet-4-6', 1000)).toBe(2000)
  })
})
