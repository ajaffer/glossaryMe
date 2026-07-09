import type { CaptureProgress } from '@/domain/models'
import type { CaptureProgressSink } from '@/domain/ports'
import { broadcastCaptureProgress } from '@/transport/notifications'

/** Fulfils the CaptureProgressSink port by broadcasting stage updates to UI surfaces. */
export class ChromeCaptureProgressSink implements CaptureProgressSink {
  report(progress: CaptureProgress): void {
    broadcastCaptureProgress(progress)
  }
}
