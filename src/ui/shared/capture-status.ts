import type { CaptureProgress } from '@/domain/models'

export interface ProgressView {
  label: string
  /** Progress bar fill, 0..100. */
  percent: number
  /** Estimated ms remaining, or undefined when unknown. */
  remainingMs?: number
  /** True when we can't estimate progress (no ETA / waiting) — show an animated indeterminate bar. */
  indeterminate?: boolean
}

/**
 * Render a capture-progress event into a label + bar percent + remaining time. `elapsedMs` is how long
 * the current stage has been showing (the UI ticks it), used to fill the bar across the extraction ETA.
 */
export function captureProgressView(p: CaptureProgress, elapsedMs: number): ProgressView {
  switch (p.stage) {
    case 'queued':
      return {
        label: p.termCount > 0 ? `Queued (${p.termCount} ahead)…` : 'Queued…',
        percent: 0,
        indeterminate: true,
      }
    case 'reading':
      return { label: 'Reading page…', percent: 8 }
    case 'extracting': {
      const label = `Extracting terms${p.model ? ` with ${p.model}` : ''}…`
      const eta = p.etaMs ?? 0
      // No history yet → we can't estimate; show an indeterminate (moving) bar instead of a frozen one.
      if (eta <= 0) return { label, percent: 10, indeterminate: true }
      const percent = Math.min(90, 10 + Math.round(80 * Math.min(1, elapsedMs / eta)))
      return { label, percent, remainingMs: Math.max(0, eta - elapsedMs) }
    }
    case 'saving':
      return {
        label: `Saving ${p.termCount} term${p.termCount === 1 ? '' : 's'}…`,
        percent: 95,
        remainingMs: 0,
      }
    default:
      return { label: 'Working…', percent: 0 }
  }
}
