import { describe, expect, it } from 'vitest'
import { recency } from '../recency'

const DAY = 86_400_000
const NOW = 1_000 * DAY

describe('recency', () => {
  it("labels same-day as 'today' and clamps future times", () => {
    expect(recency(NOW, NOW).label).toBe('today')
    expect(recency(NOW + DAY, NOW).label).toBe('today') // future → clamped
  })

  it('labels days, weeks, months, years', () => {
    expect(recency(NOW - DAY, NOW).label).toBe('yesterday')
    expect(recency(NOW - 3 * DAY, NOW).label).toBe('3 days ago')
    expect(recency(NOW - 21 * DAY, NOW).label).toBe('3 weeks ago')
    expect(recency(NOW - 90 * DAY, NOW).label).toBe('3 months ago')
    expect(recency(NOW - 400 * DAY, NOW).label).toBe('1 years ago')
  })

  it('runs warm for recent and cold for old', () => {
    const recent = recency(NOW, NOW).color
    const old = recency(NOW - 200 * DAY, NOW).color
    expect(recent).not.toBe(old)
  })
})
