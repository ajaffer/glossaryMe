// Wires the real domain services over in-memory fakes so contract tests exercise the public API with
// a fully working object graph (only the outermost ports are doubled).

import { CaptureService } from '../capture-service'
import { GlossaryService } from '../glossary-service'
import { SettingsService } from '../settings-service'
import { TermService } from '../term-service'
import type { CaptureSettings, ExtractedPage, LlmProvider } from '../models'
import {
  FakeClock,
  InMemoryCaptureRepository,
  InMemoryMentionRepository,
  InMemorySettingsStore,
  InMemorySourceRepository,
  InMemoryTermRepository,
  NoopCaptureProgressSink,
  StubExtractorRegistry,
  StubPageReader,
  StubTermExtractor,
  pageWith,
} from './fakes'

export interface Harness {
  capture: CaptureService
  terms: TermService
  glossary: GlossaryService
  settings: SettingsService
  clock: FakeClock
  pageReader: StubPageReader
  extractor: StubTermExtractor
  settingsStore: InMemorySettingsStore
}

/** Override knobs for the harness's active provider and capture settings. */
export interface HarnessOverride {
  provider?: LlmProvider
  apiKey?: string
  capture?: CaptureSettings
}

/** Build a service graph. By default the active provider (Anthropic) has a non-empty API key. */
export function makeHarness(over: HarnessOverride = {}): Harness {
  const clock = new FakeClock(10_000)
  const termRepo = new InMemoryTermRepository()
  const sourceRepo = new InMemorySourceRepository()
  const mentionRepo = new InMemoryMentionRepository()
  const captureRepo = new InMemoryCaptureRepository()
  const settingsStore = new InMemorySettingsStore({
    provider: over.provider ?? 'anthropic',
    providers: {
      anthropic: { apiKey: over.apiKey ?? 'sk-test', model: 'claude-sonnet-4-6', baseUrl: '' },
      openai: { apiKey: '', model: 'gpt-4o-mini', baseUrl: '' },
      ollama: { apiKey: '', model: 'tinyllama', baseUrl: 'http://localhost:11434' },
    },
    allowlist: [],
    blocklist: ['blocked.example.com'],
    capture: over.capture ?? {
      minWords: 50,
      maxChars: 48_000,
      maxMentionsPerTerm: 10,
      minConfidence: 0.6,
      maxTermsPerCapture: 25,
      minDifficulty: 1,
    },
    onboardingComplete: true,
  })
  const pageReader = new StubPageReader(pageWith([]))
  const extractor = new StubTermExtractor()
  return {
    capture: new CaptureService(
      pageReader,
      new StubExtractorRegistry(extractor),
      settingsStore,
      termRepo,
      sourceRepo,
      mentionRepo,
      captureRepo,
      clock,
      new NoopCaptureProgressSink(),
    ),
    terms: new TermService(termRepo, mentionRepo, sourceRepo, clock),
    glossary: new GlossaryService(termRepo, sourceRepo, mentionRepo, clock),
    settings: new SettingsService(settingsStore),
    clock,
    pageReader,
    extractor,
    settingsStore,
  }
}

/** Convenience: configure the stub page + extractor for one capture. */
export function arrangePage(h: Harness, page: ExtractedPage): void {
  h.pageReader.setPage(page)
}
