import { useEffect, useRef, useState } from 'react'
import { glossary } from '../shared/glossary-client'
import type { ExportFormat, LlmProvider, ProviderConfig, Settings } from '@/domain/models'
import { PROVIDERS } from '@/domain/providers'

export function SettingsView() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [saved, setSaved] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void glossary.getSettings().then(setSettings)
  }, [])

  if (!settings) return <div className="scroll muted">Loading…</div>

  function patch(p: Partial<Settings>) {
    setSettings((s) => (s ? { ...s, ...p } : s))
    setSaved(false)
  }

  function patchProvider(p: Partial<ProviderConfig>) {
    setSettings((s) =>
      s ? { ...s, providers: { ...s.providers, [s.provider]: { ...s.providers[s.provider], ...p } } } : s,
    )
    setSaved(false)
  }

  async function save() {
    if (!settings) return
    setSettings(await glossary.updateSettings(settings))
    setSaved(true)
  }

  async function exportAs(format: ExportFormat) {
    const { content } = await glossary.exportAs(format)
    download(content, format === 'md' ? 'glossary.md' : 'glossary.json')
  }

  async function importFile(file: File) {
    const text = await file.text()
    const result = await glossary.importBackup(text)
    setSaved(false)
    alert(`Imported ${result.importedTerms} terms.`)
  }

  return (
    <div className="scroll col">
      {saved && <div className="banner ok">Settings saved.</div>}

      <div className="field">
        <label>Provider</label>
        <select
          value={settings.provider}
          onChange={(e) => patch({ provider: e.target.value as LlmProvider })}
        >
          {(Object.keys(PROVIDERS) as LlmProvider[]).map((p) => (
            <option key={p} value={p}>
              {PROVIDERS[p].label}
            </option>
          ))}
        </select>
      </div>

      {PROVIDERS[settings.provider].requiresApiKey && (
        <div className="field">
          <label>{PROVIDERS[settings.provider].label} API key</label>
          <input
            type="password"
            value={settings.providers[settings.provider].apiKey}
            placeholder={PROVIDERS[settings.provider].keyHint}
            onChange={(e) => patchProvider({ apiKey: e.target.value })}
          />
        </div>
      )}

      {PROVIDERS[settings.provider].defaultBaseUrl !== '' && (
        <div className="field">
          <label>Server URL</label>
          <input
            value={settings.providers[settings.provider].baseUrl}
            placeholder={PROVIDERS[settings.provider].defaultBaseUrl}
            onChange={(e) => patchProvider({ baseUrl: e.target.value })}
          />
        </div>
      )}

      <div className="field">
        <label>Model</label>
        <input
          value={settings.providers[settings.provider].model}
          onChange={(e) => patchProvider({ model: e.target.value })}
        />
      </div>

      <div className="field">
        <label>Auto-capture domains (one per line)</label>
        <textarea
          rows={3}
          value={settings.allowlist.join('\n')}
          onChange={(e) => patch({ allowlist: splitLines(e.target.value) })}
        />
      </div>

      <div className="field">
        <label>Blocked domains (one per line)</label>
        <textarea
          rows={4}
          value={settings.blocklist.join('\n')}
          onChange={(e) => patch({ blocklist: splitLines(e.target.value) })}
        />
      </div>

      <div className="row">
        <div className="field" style={{ flex: 1 }}>
          <label>Min words</label>
          <input
            type="number"
            value={settings.capture.minWords}
            onChange={(e) => patch({ capture: { ...settings.capture, minWords: +e.target.value } })}
          />
        </div>
        <div className="field" style={{ flex: 1 }}>
          <label>Min confidence</label>
          <input
            type="number"
            step="0.05"
            min="0"
            max="1"
            value={settings.capture.minConfidence}
            onChange={(e) => patch({ capture: { ...settings.capture, minConfidence: +e.target.value } })}
          />
        </div>
      </div>

      <div className="row">
        <div className="field" style={{ flex: 1 }}>
          <label>Max terms / capture</label>
          <input
            type="number"
            min="1"
            value={settings.capture.maxTermsPerCapture}
            onChange={(e) => patch({ capture: { ...settings.capture, maxTermsPerCapture: +e.target.value } })}
          />
        </div>
        <div className="field" style={{ flex: 1 }}>
          <label>Min difficulty (1–5)</label>
          <input
            type="number"
            min="1"
            max="5"
            value={settings.capture.minDifficulty}
            onChange={(e) => patch({ capture: { ...settings.capture, minDifficulty: +e.target.value } })}
          />
        </div>
      </div>

      <button className="primary" onClick={save}>
        Save settings
      </button>

      <div className="category-head">Backup</div>
      <div className="row">
        <button onClick={() => exportAs('md')}>Export Markdown</button>
        <button onClick={() => exportAs('json')}>Export JSON</button>
        <button onClick={() => fileInput.current?.click()}>Import JSON</button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])}
      />
    </div>
  )
}

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

function download(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
