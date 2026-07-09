// DESIGN INTENT: Single source of truth for per-provider policy — whether a key is required, the
// default model and endpoint, and the display label. Keeping this in the domain lets the capture
// guard, the settings defaults, and the UI all agree without hardcoding provider names in each place.

import type { LlmProvider, ProviderConfig } from './models'

export interface ProviderMeta {
  label: string
  /** Whether a capture should be blocked when this provider has no API key. */
  requiresApiKey: boolean
  defaultModel: string
  /** Built-in endpoint; '' means the adapter uses its own constant URL. */
  defaultBaseUrl: string
  keyHint: string
}

export const PROVIDERS: Record<LlmProvider, ProviderMeta> = {
  anthropic: {
    label: 'Anthropic (Claude)',
    requiresApiKey: true,
    defaultModel: 'claude-sonnet-4-6',
    defaultBaseUrl: '',
    keyHint: 'sk-ant-…',
  },
  openai: {
    label: 'OpenAI',
    requiresApiKey: true,
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: '',
    keyHint: 'sk-…',
  },
  ollama: {
    label: 'Ollama (local)',
    requiresApiKey: false,
    defaultModel: 'tinyllama',
    defaultBaseUrl: 'http://localhost:11434',
    keyHint: 'not required',
  },
}

/** Build the default config for a provider from its metadata. */
export function defaultProviderConfig(provider: LlmProvider): ProviderConfig {
  const meta = PROVIDERS[provider]
  return { apiKey: '', model: meta.defaultModel, baseUrl: meta.defaultBaseUrl }
}
