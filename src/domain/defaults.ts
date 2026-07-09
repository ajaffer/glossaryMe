import type { Settings } from './models'
import { defaultProviderConfig } from './providers'

/** Domains never auto/manually captured unless the user removes them. */
export const DEFAULT_BLOCKLIST = [
  'mail.google.com',
  'accounts.google.com',
  'youtube.com',
  'twitter.com',
  'x.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'reddit.com',
  'localhost',
]

/** Baseline settings used on first run and to back-fill missing fields. */
export const DEFAULT_SETTINGS: Settings = {
  provider: 'anthropic',
  providers: {
    anthropic: defaultProviderConfig('anthropic'),
    openai: defaultProviderConfig('openai'),
    ollama: defaultProviderConfig('ollama'),
  },
  allowlist: [],
  blocklist: [...DEFAULT_BLOCKLIST],
  capture: {
    minWords: 300,
    maxChars: 48_000,
    maxMentionsPerTerm: 10,
    minConfidence: 0.6,
    maxTermsPerCapture: 6,
    minDifficulty: 3,
  },
  onboardingComplete: false,
}
