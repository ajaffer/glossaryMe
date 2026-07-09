import { describe, expect, it } from 'vitest'
import { QueuedCaptureService } from '../queued-capture-service'
import type { CaptureAPI } from '@/domain/capture-service'
import type { Capture, CaptureCollective, CaptureProgress, CaptureSpec } from '@/domain/models'
import type { CaptureProgressSink } from '@/domain/ports'

const spec = (tabId: number): CaptureSpec => ({ tabId, trigger: 'manual' })

class RecordingSink implements CaptureProgressSink {
  readonly reports: CaptureProgress[] = []
  report(p: CaptureProgress): void {
    this.reports.push(p)
  }
}

function makeCapture(tabId: number): Capture {
  return {
    id: `cap-${tabId}`,
    url: `https://x/${tabId}`,
    domain: 'x',
    title: 't',
    status: 'success',
    termsFound: 0,
    newTerms: 0,
    message: '',
    error: '',
    inputChars: 0,
    provider: 'ollama',
    model: 'm',
    durationMs: 0,
    createdAt: 0,
  }
}

/** Inner CaptureAPI double that tracks concurrency + order, with a real async gap so overlap is detectable. */
class FakeInner implements CaptureAPI {
  active = 0
  maxConcurrent = 0
  readonly started: number[] = []
  readonly failOn = new Set<number>()

  async addCapture(s: CaptureSpec): Promise<Capture> {
    this.active++
    this.maxConcurrent = Math.max(this.maxConcurrent, this.active)
    this.started.push(s.tabId)
    try {
      await new Promise((r) => setTimeout(r, 5)) // in-flight window
      if (this.failOn.has(s.tabId)) throw new Error(`boom ${s.tabId}`)
      return makeCapture(s.tabId)
    } finally {
      this.active--
    }
  }

  async getCaptures(): Promise<CaptureCollective> {
    return { captures: [] }
  }
}

describe('QueuedCaptureService', () => {
  it('runs captures one at a time, in FIFO order', async () => {
    const inner = new FakeInner()
    const queue = new QueuedCaptureService(inner, new RecordingSink())

    const results = await Promise.all([1, 2, 3].map((id) => queue.addCapture(spec(id))))

    expect(inner.maxConcurrent).toBe(1) // never overlapped → serialized
    expect(inner.started).toEqual([1, 2, 3]) // FIFO
    expect(results.map((c) => c.url)).toEqual(['https://x/1', 'https://x/2', 'https://x/3'])
  })

  it('rejects the failing capture but keeps draining the rest', async () => {
    const inner = new FakeInner()
    inner.failOn.add(2)
    const queue = new QueuedCaptureService(inner, new RecordingSink())

    const p1 = queue.addCapture(spec(1))
    const p2 = queue.addCapture(spec(2))
    const p3 = queue.addCapture(spec(3))

    await expect(p2).rejects.toThrow('boom 2')
    await expect(p1).resolves.toMatchObject({ url: 'https://x/1' })
    await expect(p3).resolves.toMatchObject({ url: 'https://x/3' })
    expect(inner.started).toEqual([1, 2, 3]) // #2 failing didn't stall #3
  })

  it('reports a "queued" stage only for captures that wait behind another', async () => {
    const inner = new FakeInner()
    const sink = new RecordingSink()
    const queue = new QueuedCaptureService(inner, sink)

    const p1 = queue.addCapture(spec(1)) // runs immediately → not queued
    const p2 = queue.addCapture(spec(2)) // waits behind #1 → queued (1 ahead)
    await Promise.all([p1, p2])

    const queued = sink.reports.filter((r) => r.stage === 'queued')
    expect(queued).toHaveLength(1)
    expect(queued[0].termCount).toBe(1)
  })

  it('passes getCaptures straight through (not queued)', async () => {
    const queue = new QueuedCaptureService(new FakeInner(), new RecordingSink())
    expect(await queue.getCaptures({})).toEqual({ captures: [] })
  })
})
