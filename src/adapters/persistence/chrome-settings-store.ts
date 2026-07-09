// DESIGN INTENT: browser.storage.local holds only settings (never glossary data). Reads back-fill from
// DEFAULT_SETTINGS so an older or partially-written value never leaves a field undefined for callers.

import { DEFAULT_SETTINGS } from '@/domain/defaults'
import type { Settings } from '@/domain/models'
import type { SettingsStore } from '@/domain/ports'

const STORAGE_KEY = 'settings'

/** SettingsStore backed by browser.storage.local. */
export class ChromeSettingsStore implements SettingsStore {
  async get(): Promise<Settings> {
    const stored = await browser.storage.local.get(STORAGE_KEY)
    const raw = (stored[STORAGE_KEY] ?? {}) as Partial<Settings>
    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      providers: {
        anthropic: { ...DEFAULT_SETTINGS.providers.anthropic, ...(raw.providers?.anthropic ?? {}) },
        openai: { ...DEFAULT_SETTINGS.providers.openai, ...(raw.providers?.openai ?? {}) },
        ollama: { ...DEFAULT_SETTINGS.providers.ollama, ...(raw.providers?.ollama ?? {}) },
      },
      capture: { ...DEFAULT_SETTINGS.capture, ...(raw.capture ?? {}) },
    }
  }

  async save(settings: Settings): Promise<void> {
    await browser.storage.local.set({ [STORAGE_KEY]: settings })
  }
}
