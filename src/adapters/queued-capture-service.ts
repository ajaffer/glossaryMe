import type { Capture, CaptureCollective, CaptureQuery, CaptureSpec } from '@/domain/models'
import { type CaptureAPI } from '@/domain/capture-service'
import type { CaptureProgressSink } from '@/domain/ports'

interface QueueItem {
  execute: () => Promise<Capture>
  resolve: (capture: Capture) => void
  reject: (error: unknown) => void
}

export class QueuedCaptureService implements CaptureAPI {
  private readonly _queue: QueueItem[] = []
  private _processing = false

  constructor(
    private readonly _inner: CaptureAPI,
    private readonly _progress: CaptureProgressSink,
  ) {}

  addCapture(spec: CaptureSpec): Promise<Capture> {
    return new Promise((resolve, reject) => {
      this._queue.push({ execute: () => this._inner.addCapture(spec), resolve, reject })
      // If something is already running, this item waits — tell the UI how many are ahead.
      if (this._processing) {
        this._progress.report({ stage: 'queued', title: '', termCount: this._queue.length })
      }
      void this._pump()
    })
  }

  getCaptures(query: CaptureQuery): Promise<CaptureCollective> {
    return this._inner.getCaptures(query)
  }

  private async _pump(): Promise<void> {
    if (this._processing) return
    this._processing = true

    while (this._queue.length > 0) {
      const item = this._queue.shift()!
      try {
        item.resolve(await item.execute())
      } catch (error) {
        item.reject(error)
      }
    }

    this._processing = false
  }
}
