import { useEffect, useMemo, useState } from 'react'
import { glossary } from '../shared/glossary-client'
import { onGlossaryChanged } from '@/transport/notifications'
import { estimateCaptureCostUsd, estimateTotalCostUsd } from '@/domain/pricing'
import type { Capture } from '@/domain/models'

export function ActivityView() {
  const [captures, setCaptures] = useState<Capture[]>([])

  useEffect(() => {
    const load = () => void glossary.getCaptures(100).then((r) => setCaptures(r.captures))
    load()
    return onGlossaryChanged(load)
  }, [])

  const total = useMemo(() => estimateTotalCostUsd(captures), [captures])

  return (
    <div className="scroll">
      {captures.length > 0 && (
        <div className="muted" style={{ fontSize: 11, marginBottom: 8 }}>
          Estimated spend (recent): {total.hasUnknown ? '~' : ''}${total.usd.toFixed(4)}
          {total.hasUnknown && ' *'} · {captures.length} captures
        </div>
      )}
      {captures.length === 0 && <p className="muted">No captures yet.</p>}
      {captures.map((c) => (
        <div key={c.id} className="term-item">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="name">{c.title || c.domain}</span>
            <span className="tag" style={{ color: statusColor(c.status) }}>
              {c.status}
            </span>
          </div>
          <div className="def">{c.message}</div>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 2 }}>
            <span className="muted" style={{ fontSize: 11 }}>
              {c.domain} · {new Date(c.createdAt).toLocaleString()}
            </span>
            <span className="muted" style={{ fontSize: 11 }}>
              {costLabel(c)}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

function costLabel(c: Capture): string {
  const cost = estimateCaptureCostUsd(c)
  if (cost === null) return '—'
  if (cost === 0) return 'Local — free'
  return `~$${cost.toPrecision(2)}`
}

function statusColor(status: Capture['status']): string {
  if (status === 'success') return 'var(--ok)'
  if (status === 'error') return 'var(--danger)'
  return 'var(--muted)'
}
