import { describe, expect, it } from 'vitest'
import { SettingsService } from '../settings-service'
import { InMemorySettingsStore } from './fakes'
import { DEFAULT_SETTINGS } from '../defaults'

describe('SettingsService', () => {
  it('returns defaults from a fresh store', async () => {
    const svc = new SettingsService(new InMemorySettingsStore())
    const settings = await svc.getSettings({})
    expect(settings.provider).toBe('anthropic')
    expect(settings.providers.anthropic.model).toBe(DEFAULT_SETTINGS.providers.anthropic.model)
    expect(settings.blocklist).toContain('youtube.com')
  })

  it('persists a provider switch with its own key and returns it', async () => {
    const svc = new SettingsService(new InMemorySettingsStore())
    const next = {
      ...DEFAULT_SETTINGS,
      provider: 'openai' as const,
      providers: {
        ...DEFAULT_SETTINGS.providers,
        openai: { apiKey: 'sk-openai', model: 'gpt-4o', baseUrl: '' },
      },
    }
    const saved = await svc.updateSettings(next)
    expect(saved.provider).toBe('openai')
    expect(saved.providers.openai.apiKey).toBe('sk-openai')
    expect((await svc.getSettings({})).providers.openai.model).toBe('gpt-4o')
  })

  it('folds allowlist edits into updateSettings', async () => {
    const svc = new SettingsService(new InMemorySettingsStore())
    const current = await svc.getSettings({})
    await svc.updateSettings({ ...current, allowlist: ['docs.aws.amazon.com'] })
    expect((await svc.getSettings({})).allowlist).toEqual(['docs.aws.amazon.com'])
  })
})
