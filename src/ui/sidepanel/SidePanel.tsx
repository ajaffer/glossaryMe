import { useEffect, useState } from 'react'
import { GlossaryView } from './GlossaryView'
import { ActivityView } from './ActivityView'
import { SettingsView } from './SettingsView'
import { onCaptureProgress, onGlossaryChanged } from '@/transport/notifications'
import { CaptureStatusBar } from '../shared/CaptureStatusBar'
import type { CaptureProgress } from '@/domain/models'

type Tab = 'glossary' | 'activity' | 'settings'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'glossary', label: 'Glossary' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
]

export function SidePanel() {
  const [tab, setTab] = useState<Tab>('glossary')
  const [progress, setProgress] = useState<CaptureProgress | null>(null)

  useEffect(() => {
    const offProgress = onCaptureProgress(setProgress)
    const offDone = onGlossaryChanged(() => setProgress(null))
    return () => {
      offProgress()
      offDone()
    }
  }, [])

  return (
    <div className="panel">
      <header>
        <strong>GlossaryMe</strong>
        <CaptureStatusBar progress={progress} />
        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </header>
      {tab === 'glossary' && <GlossaryView />}
      {tab === 'activity' && <ActivityView />}
      {tab === 'settings' && <SettingsView />}
    </div>
  )
}
