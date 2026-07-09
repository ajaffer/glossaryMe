// DESIGN INTENT: Rough, BYO-key cost estimation so users can see roughly what a capture costs. Pricing
// is APPROXIMATE and manually maintained (USD per 1M tokens) — update MODEL_PRICING as provider prices
// change; it is intentionally not fetched live. Local providers (Ollama) are always free. Token counts
// are estimated from character counts and term counts, so treat outputs as ballpark, not billing-grade.

import type { Capture, LlmProvider } from './models'

export interface ModelPrice {
  inputPerMTok: number
  outputPerMTok: number
}

/** USD per 1M tokens, keyed by model id. Models absent here (incl. all Ollama models) have no price. */
export const MODEL_PRICING: Record<string, ModelPrice> = {
  // Anthropic
  'claude-sonnet-4-6': { inputPerMTok: 3, outputPerMTok: 15 },
  'claude-opus-4-8': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-haiku-4-5': { inputPerMTok: 1, outputPerMTok: 5 },
  // OpenAI (approximate)
  'gpt-4o-mini': { inputPerMTok: 0.15, outputPerMTok: 0.6 },
  'gpt-4o': { inputPerMTok: 2.5, outputPerMTok: 10 },
}

const CHARS_PER_TOKEN = 4
const OUTPUT_TOKENS_PER_TERM = 70

interface CostInputs {
  provider: LlmProvider
  model: string
  inputChars: number
  termsFound: number
}

/**
 * Estimate a capture's USD cost. Returns 0 for local providers (Ollama) and `null` when the model's
 * price is unknown (so the UI can show "—").
 */
export function estimateCaptureCostUsd({
  provider,
  model,
  inputChars,
  termsFound,
}: CostInputs): number | null {
  if (provider === 'ollama') return 0
  const price = MODEL_PRICING[model]
  if (!price) return null
  const inputTokens = inputChars / CHARS_PER_TOKEN
  const outputTokens = termsFound * OUTPUT_TOKENS_PER_TERM
  return (inputTokens / 1_000_000) * price.inputPerMTok + (outputTokens / 1_000_000) * price.outputPerMTok
}

export interface TotalCost {
  usd: number
  /** True if any capture used a model with no known price (so the total is a lower bound). */
  hasUnknown: boolean
}

/** Sum estimated cost across captures, flagging any with unknown pricing. */
export function estimateTotalCostUsd(captures: Capture[]): TotalCost {
  let usd = 0
  let hasUnknown = false
  for (const c of captures) {
    const cost = estimateCaptureCostUsd(c)
    if (cost === null) hasUnknown = true
    else usd += cost
  }
  return { usd, hasUnknown }
}
