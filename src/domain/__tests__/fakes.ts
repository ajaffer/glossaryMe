// In-memory test doubles for the domain ports. Tests inject these as dependencies only — they are
// never asserted on directly; assertions go through the service API.

import { DEFAULT_SETTINGS } from '../defaults'
import type {
  CaptureProgressSink,
  CaptureRepository,
  Clock,
  ExtractionOptions,
  MentionRepository,
  PageReader,
  SettingsStore,
  SourceRepository,
  TermExtractor,
  TermExtractorRegistry,
  TermRepository,
} from '../ports'
import type { Capture, ExtractedPage, Mention, RawExtractedTerm, Settings, Source, Term } from '../models'

export class FakeClock implements Clock {
  constructor(private _t: number = 1_000) {}
  now(): number {
    return this._t
  }
  advance(ms: number): void {
    this._t += ms
  }
}

export class InMemoryTermRepository implements TermRepository {
  private readonly _map = new Map<string, Term>()
  async getAll(): Promise<Term[]> {
    return [...this._map.values()]
  }
  async find(key: string): Promise<Term | undefined> {
    return this._map.get(key)
  }
  async put(term: Term): Promise<void> {
    this._map.set(term.key, term)
  }
  async remove(key: string): Promise<void> {
    this._map.delete(key)
  }
  async clear(): Promise<void> {
    this._map.clear()
  }
}

export class InMemorySourceRepository implements SourceRepository {
  private readonly _map = new Map<string, Source>()
  async getAll(): Promise<Source[]> {
    return [...this._map.values()]
  }
  async find(id: string): Promise<Source | undefined> {
    return this._map.get(id)
  }
  async findByCanonicalUrl(canonicalUrl: string): Promise<Source | undefined> {
    return [...this._map.values()].find((s) => s.canonicalUrl === canonicalUrl)
  }
  async put(source: Source): Promise<void> {
    this._map.set(source.id, source)
  }
  async clear(): Promise<void> {
    this._map.clear()
  }
}

export class InMemoryMentionRepository implements MentionRepository {
  private readonly _list: Mention[] = []
  async getAll(): Promise<Mention[]> {
    return [...this._list]
  }
  async byTerm(termKey: string): Promise<Mention[]> {
    return this._list.filter((m) => m.termKey === termKey)
  }
  async hasForSource(termKey: string, sourceId: string): Promise<boolean> {
    return this._list.some((m) => m.termKey === termKey && m.sourceId === sourceId)
  }
  async put(mention: Mention): Promise<void> {
    this._list.push(mention)
  }
  async removeByTerm(termKey: string): Promise<void> {
    for (let i = this._list.length - 1; i >= 0; i--) {
      if (this._list[i].termKey === termKey) this._list.splice(i, 1)
    }
  }
  async clear(): Promise<void> {
    this._list.length = 0
  }
}

export class InMemoryCaptureRepository implements CaptureRepository {
  private readonly _list: Capture[] = []
  async recent(limit: number): Promise<Capture[]> {
    return [...this._list].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit)
  }
  async put(capture: Capture): Promise<void> {
    this._list.push(capture)
  }
}

export class InMemorySettingsStore implements SettingsStore {
  constructor(private _settings: Settings = structuredClone(DEFAULT_SETTINGS)) {}
  async get(): Promise<Settings> {
    return structuredClone(this._settings)
  }
  async save(settings: Settings): Promise<void> {
    this._settings = structuredClone(settings)
  }
}

/** Returns a fixed page; configurable to simulate short pages. */
export class StubPageReader implements PageReader {
  constructor(private _page: ExtractedPage) {}
  async read(): Promise<ExtractedPage> {
    return this._page
  }
  setPage(page: ExtractedPage): void {
    this._page = page
  }
}

/** Returns canned terms, or throws to simulate an API failure. */
export class StubTermExtractor implements TermExtractor {
  private _terms: RawExtractedTerm[] = []
  private _error: Error | undefined
  /** Records the options of the most recent extract call, for assertions. */
  lastOptions: ExtractionOptions | undefined
  setTerms(terms: RawExtractedTerm[]): void {
    this._terms = terms
  }
  setError(error: Error): void {
    this._error = error
  }
  async extract(_page: ExtractedPage, options: ExtractionOptions): Promise<RawExtractedTerm[]> {
    this.lastOptions = options
    if (this._error) throw this._error
    return this._terms
  }
}

/** Registry that returns the same stub extractor for every provider. */
export class StubExtractorRegistry implements TermExtractorRegistry {
  constructor(private readonly _extractor: TermExtractor) {}
  get(): TermExtractor {
    return this._extractor
  }
}

/** Discards capture-progress updates. */
export class NoopCaptureProgressSink implements CaptureProgressSink {
  report(): void {}
}

/** Build a RawExtractedTerm with sensible defaults; override per test. */
export function rawTerm(over: Partial<RawExtractedTerm> = {}): RawExtractedTerm {
  return {
    term: 'Idempotency',
    definition: 'An operation that has the same effect whether run once or many times.',
    category: 'Distributed Systems',
    contextQuote: 'Idempotency means repeating the request has no additional effect.',
    definitionType: 'explicit',
    aliases: [],
    relatedTerms: [],
    confidence: 0.9,
    difficulty: 4,
    ...over,
  }
}

/** Build an ExtractedPage that includes the given terms' quotes in its text. */
export function pageWith(terms: RawExtractedTerm[], over: Partial<ExtractedPage> = {}): ExtractedPage {
  const body = terms.map((t) => `${t.term}. ${t.contextQuote}`).join(' ')
  const text = `${body} ${'filler word '.repeat(300)}`
  return {
    url: 'https://docs.example.com/guide',
    canonicalUrl: 'https://docs.example.com/guide',
    title: 'Example Guide',
    domain: 'docs.example.com',
    text,
    wordCount: text.split(/\s+/).length,
    ...over,
  }
}
