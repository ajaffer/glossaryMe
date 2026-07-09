import { describe, expect, it } from 'vitest'
import { captureProgressView } from '../capture-status'
import type { CaptureProgress } from '@/domain/models'

const progress = (over: Partial<CaptureProgress>): CaptureProgress => ({
  stage: 'reading',
  title: '',
  termCount: 0,
  ...over,
})

describe('captureProgressView', () => {
  it('shows how many are ahead while queued', () => {
    const v = captureProgressView(progress({ stage: 'queued', termCount: 2 }), 0)
    expect(v.label).toBe('Queued (2 ahead)…')
    expect(v.percent).toBe(0)
  })

  it('fills the extraction bar across the ETA and shows remaining time', () => {
    const p = progress({ stage: 'extracting', model: 'qwen', etaMs: 10_000 })
    const v = captureProgressView(p, 5_000) // halfway through the ETA
    expect(v.label).toBe('Extracting terms with qwen…')
    expect(v.percent).toBe(50) // 10 + 80*0.5
    expect(v.remainingMs).toBe(5_000)
  })

  it('caps the extraction bar at 90% and never goes negative on remaining', () => {
    const p = progress({ stage: 'extracting', etaMs: 10_000 })
    const v = captureProgressView(p, 100_000) // way past the ETA
    expect(v.percent).toBe(90)
    expect(v.remainingMs).toBe(0)
  })

  it('is indeterminate when there is no ETA yet', () => {
    const v = captureProgressView(progress({ stage: 'extracting', etaMs: 0 }), 5_000)
    expect(v.indeterminate).toBe(true)
    expect(v.remainingMs).toBeUndefined()
  })

  it('marks the queued stage indeterminate', () => {
    expect(captureProgressView(progress({ stage: 'queued' }), 0).indeterminate).toBe(true)
  })

  it('reads at 8% and saves at 95%', () => {
    expect(captureProgressView(progress({ stage: 'reading' }), 0).percent).toBe(8)
    expect(captureProgressView(progress({ stage: 'saving', termCount: 3 }), 0)).toMatchObject({
      label: 'Saving 3 terms…',
      percent: 95,
    })
  })
})
