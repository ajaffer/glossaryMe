// DESIGN INTENT: The single place adapters are constructed and injected into services. Everything
// downstream depends on the service classes, not on concrete IndexedDB/Anthropic/Chrome adapters, so
// swapping an adapter (or faking one in a test) never reaches past this file.

import { AnthropicTermExtractor } from './adapters/extraction/anthropic-term-extractor'
import { OpenAiTermExtractor } from './adapters/extraction/openai-term-extractor'
import { OllamaTermExtractor } from './adapters/extraction/ollama-term-extractor'
import { DefaultTermExtractorRegistry } from './adapters/extraction/term-extractor-registry'
import { ChromeSettingsStore } from './adapters/persistence/chrome-settings-store'
import { IndexedDbCaptureRepository } from './adapters/persistence/capture-repository'
import { IndexedDbMentionRepository } from './adapters/persistence/mention-repository'
import { IndexedDbSourceRepository } from './adapters/persistence/source-repository'
import { IndexedDbTermRepository } from './adapters/persistence/term-repository'
import { TabPageReader } from './adapters/dom/tab-page-reader'
import { ChromeCaptureProgressSink } from './adapters/notifications/chrome-capture-progress-sink'
import { SystemClock } from './adapters/system-clock'
import { type CaptureAPI, CaptureService } from './domain/capture-service'
import { GlossaryService } from './domain/glossary-service'
import { SettingsService } from './domain/settings-service'
import { TermService } from './domain/term-service'
import { QueuedCaptureService } from './adapters/queued-capture-service'

/** The domain services the transport layer routes to. */
export interface Services {
  capture: CaptureAPI
  terms: TermService
  settings: SettingsService
  glossary: GlossaryService
}

/** Build the production service graph with real adapters. */
export function buildServices(): Services {
  const clock = new SystemClock()
  const terms = new IndexedDbTermRepository()
  const sources = new IndexedDbSourceRepository()
  const mentions = new IndexedDbMentionRepository()
  const captures = new IndexedDbCaptureRepository()
  const settingsStore = new ChromeSettingsStore()
  const pageReader = new TabPageReader()
  const extractors = new DefaultTermExtractorRegistry({
    anthropic: new AnthropicTermExtractor(),
    openai: new OpenAiTermExtractor(),
    ollama: new OllamaTermExtractor(),
  })
  const progress = new ChromeCaptureProgressSink()
  return {
    capture: new QueuedCaptureService(
      new CaptureService(
        pageReader,
        extractors,
        settingsStore,
        terms,
        sources,
        mentions,
        captures,
        clock,
        progress,
      ),
      progress,
    ),
    terms: new TermService(terms, mentions, sources, clock),
    settings: new SettingsService(settingsStore),
    glossary: new GlossaryService(terms, sources, mentions, clock),
  }
}
