import { useEffect, useState } from 'react'
import { activeTabId, glossary } from '../shared/glossary-client'
import { CaptureStatusBar } from '../shared/CaptureStatusBar'
import { onCaptureProgress } from '@/transport/notifications'
import { domainFromUrl, domainMatches } from '@/domain/term-normalizer'
import type { CaptureProgress, Settings } from '@/domain/models'

interface Status {
  kind: 'ok' | 'err'
  text: string
}

export function Popup() {
  const [domain, setDomain] = useState('')
  const [tabId, setTabId] = useState(-1)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<CaptureProgress | null>(null)
  const [status, setStatus] = useState<Status | null>(null)

  useEffect(() => {
    void load()
    return onCaptureProgress(setProgress)
  }, [])

  async function load() {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    setTabId(tab?.id ?? -1)
    setDomain(domainFromUrl(tab?.url ?? ''))
    setSettings(await glossary.getSettings())
  }

  async function onCapture() {
    setBusy(true)
    setStatus(null)
    setProgress(null)
    try {
      const id = tabId >= 0 ? tabId : await activeTabId()
      const result = await glossary.capture(id)
      setStatus({ kind: result.status === 'error' ? 'err' : 'ok', text: result.message })
    } catch (e) {
      setStatus({ kind: 'err', text: (e as Error).message })
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function onToggleAllow() {
    if (!settings || !domain) return
    const allowed = domainMatches(domain, settings.allowlist)
    const allowlist = allowed
      ? settings.allowlist.filter((d) => d !== domain)
      : [...settings.allowlist, domain]
    setSettings(await glossary.updateSettings({ ...settings, allowlist }))
  }

  async function onOpenGlossary() {
    // Firefox exposes a sidebar (not in the Chrome-typed `browser`), Chrome a side panel. Open whichever
    // exists; where neither does (e.g. mobile), fall back to the full-page glossary tab.
    const sidebar = (browser as unknown as { sidebarAction?: { open(): Promise<void> } }).sidebarAction
    if (sidebar?.open) await sidebar.open()
    else if (browser.sidePanel?.open && tabId >= 0) await browser.sidePanel.open({ tabId })
    else return onOpenInTab()
    window.close()
  }

  async function onOpenInTab() {
    await browser.tabs.create({ url: browser.runtime.getURL('/glossary.html') })
    window.close()
  }

  const allowed = settings && domain ? domainMatches(domain, settings.allowlist) : false

  return (
    <div className="popup col">
      <h1>GlossaryMe</h1>
      {status && <div className={`banner ${status.kind}`}>{status.text}</div>}
      {busy &&
        (progress ? <CaptureStatusBar progress={progress} /> : <div className="banner ok">⏳ Starting…</div>)}
      <div className="muted">{domain || 'This page'}</div>
      <button className="primary" disabled={busy} onClick={onCapture}>
        {busy ? 'Capturing…' : 'Capture this page'}
      </button>
      {busy && (
        <div className="muted" style={{ fontSize: 11 }}>
          Runs in the background — you can close this popup; progress and results show in the glossary panel.
        </div>
      )}
      <button className="ghost" disabled={!domain} onClick={onToggleAllow}>
        {allowed ? '✓ Auto-capturing this domain' : 'Always capture this domain'}
      </button>
      <button className="ghost" onClick={onOpenGlossary}>
        Open glossary
      </button>
      <button className="ghost" onClick={onOpenInTab}>
        Open in tab
      </button>
    </div>
  )
}
