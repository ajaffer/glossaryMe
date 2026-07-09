// DESIGN INTENT: These ports are the only seam between the domain core and the outside world
// (IndexedDB, chrome.storage, the provider HTTP APIs, the page DOM, the wall clock). Domain services
// should depend on these interfaces alone; adapters under src/adapters and src/content implement them,
// and the composition root injects them. Keeping the surface minimal keeps the fakes used in contract
// tests trivial.

import type {
  Capture,
  CaptureProgress,
  ExtractedPage,
  LlmProvider,
  Mention,
  RawExtractedTerm,
  Settings,
  Source,
  Term,
} from './models'

/** Injected source of wall-clock time, so merge/export stay deterministic in tests. */
export interface Clock {
  now(): number
}

/** Persistence for normalized terms, keyed by term key. */
export interface TermRepository {
  getAll(): Promise<Term[]>
  find(key: string): Promise<Term | undefined>
  put(term: Term): Promise<void>
  remove(key: string): Promise<void>
  clear(): Promise<void>
}

/** Persistence for captured sources. */
export interface SourceRepository {
  getAll(): Promise<Source[]>
  find(id: string): Promise<Source | undefined>
  findByCanonicalUrl(canonicalUrl: string): Promise<Source | undefined>
  put(source: Source): Promise<void>
  clear(): Promise<void>
}

/** Persistence for term↔source mentions. */
export interface MentionRepository {
  getAll(): Promise<Mention[]>
  byTerm(termKey: string): Promise<Mention[]>
  hasForSource(termKey: string, sourceId: string): Promise<boolean>
  put(mention: Mention): Promise<void>
  removeByTerm(termKey: string): Promise<void>
  clear(): Promise<void>
}

/** Persistence for capture-attempt records (the activity log). */
export interface CaptureRepository {
  recent(limit: number): Promise<Capture[]>
  put(capture: Capture): Promise<void>
}

/** Read/write access to the settings singleton. */
export interface SettingsStore {
  get(): Promise<Settings>
  save(settings: Settings): Promise<void>
}

/** Options the term extractor needs to authenticate, pick a model, and reach the endpoint. */
export interface ExtractionOptions {
  apiKey: string
  model: string
  /** Base URL override; '' means the adapter's built-in endpoint. */
  baseUrl: string
  /** Personalization hint to bias extraction; '' when the user has no votes yet. */
  interests: string
}

/** Turns a page into candidate terms by calling the model. */
export interface TermExtractor {
  extract(page: ExtractedPage, options: ExtractionOptions): Promise<RawExtractedTerm[]>
}

/** Resolves the term extractor to use for a given provider. */
export interface TermExtractorRegistry {
  get(provider: LlmProvider): TermExtractor
}

/** Reads readable text from an open tab. The DOM-side adapter performs the extraction. */
export interface PageReader {
  read(tabId: number, maxChars: number): Promise<ExtractedPage>
}

/** Receives in-progress capture stage updates; the worker adapter broadcasts them to UI surfaces. */
export interface CaptureProgressSink {
  report(progress: CaptureProgress): void
}
