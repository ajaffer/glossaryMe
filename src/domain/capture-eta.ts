// DESIGN INTENT: Dead-simple ETA — average past captures' ms-per-character for the same provider+model,
// then multiply by this capture's input size. No model of warmup/tokens/etc.; just enough to drive a
// progress bar. Returns 0 ("unknown") until there's at least one comparable successful capture.

import type { Capture, LlmProvider } from './models'

/** Estimate how long extracting `inputChars` will take, from recent same-provider/model captures. */
export function estimateCaptureMs(
  recent: Capture[],
  provider: LlmProvider,
  model: string,
  inputChars: number,
): number {
  if (inputChars <= 0) return 0
  const samples = recent.filter(
    (c) =>
      c.status === 'success' &&
      c.provider === provider &&
      c.model === model &&
      c.durationMs > 0 &&
      c.inputChars > 0,
  )
  if (samples.length === 0) return 0
  const avgMsPerChar = samples.reduce((sum, c) => sum + c.durationMs / c.inputChars, 0) / samples.length
  return Math.round(avgMsPerChar * inputChars)
}
