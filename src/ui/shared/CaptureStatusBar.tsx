import { useEffect, useRef, useState } from 'react'
import type { CaptureProgress } from '@/domain/models'
import { captureProgressView } from './capture-status'

interface Props {
  progress: CaptureProgress | null
}

/** Live capture status: label + a bar that fills across the extraction ETA + "~Ns left". */
export function CaptureStatusBar({ progress }: Props) {
  const arrivedAt = useRef(Date.now())
  const [, tick] = useState(0)

  // Reset the elapsed clock whenever a new stage arrives, and tick so the bar animates across the ETA.
  useEffect(() => {
    arrivedAt.current = Date.now()
    tick((n) => n + 1)
    const id = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [progress])

  if (!progress) return null
  const view = captureProgressView(progress, Date.now() - arrivedAt.current)

  return (
    <div className="banner ok" style={{ marginTop: 8 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>⏳ {view.label}</span>
        {view.remainingMs !== undefined && view.remainingMs > 0 && (
          <span className="muted" style={{ fontSize: 11 }}>
            ~{Math.ceil(view.remainingMs / 1000)}s left
          </span>
        )}
      </div>
      <div className="progress-track">
        {view.indeterminate ? (
          <div className="progress-indeterminate" />
        ) : (
          <div className="progress-fill" style={{ width: `${view.percent}%` }} />
        )}
      </div>
    </div>
  )
}
