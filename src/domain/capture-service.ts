// DESIGN INTENT: AddCapture is the heart of the app and must uphold three invariants.
// (1) Privacy: full page text should never be persisted — only URL/title/date and short context
// quotes survive a capture; the cleaned text is sent to the model and then discarded.
// (2) Dedupe: term identity is the normalized term key and source identity is the canonical URL, so
// the same term across pages should appear once with multiple mentions (capped per term), and
// re-capturing a URL should not duplicate the source or its mentions.
// (3) Resilience: API errors should never interrupt browsing — every attempt, success or failure,
// writes a Capture record and AddCapture resolves (it does not throw on extraction failure).

import type {
  CaptureProgressSink,
  CaptureRepository,
  Clock,
  MentionRepository,
  PageReader,
  SettingsStore,
  SourceRepository,
  TermExtractorRegistry,
  TermRepository,
} from './ports'
import {
  type Capture,
  type CaptureCollective,
  type CaptureQuery,
  type CaptureSettings,
  type CaptureSpec,
  type CaptureStage,
  type ExtractedPage,
  type ExtractedTerm,
  type ProviderConfig,
  type SelectionSource,
  type Settings,
  type Source,
  type Term,
} from './models'
import { canonicalizeUrl, domainFromUrl, domainMatches, normalizeTermKey } from './term-normalizer'
import { validateExtractedTerms } from './term-validator'
import { selectInterestingTerms } from './term-selector'
import { computePreferences } from './term-preferences'
import { estimateCaptureMs } from './capture-eta'
import { PROVIDERS } from './providers'
import { uid } from './id'

interface MergeOutcome {
  source: Source
  termsFound: number
  newTerms: number
  isNewSource: boolean
}

const DEFAULT_CAPTURE_LIMIT = 100

export interface CaptureAPI {
  /** Capture an open tab (or a selected passage). Always resolves with a Capture record. */
  addCapture(spec: CaptureSpec): Promise<Capture>

  /** Most-recent-first capture records. */
  getCaptures(query: CaptureQuery): Promise<CaptureCollective>
}

/** Orchestrates the capture pipeline: read → extract → validate → merge → log. */
export class CaptureService implements CaptureAPI {
  constructor(
    private readonly _pageReader: PageReader,
    private readonly _extractors: TermExtractorRegistry,
    private readonly _settings: SettingsStore,
    private readonly _terms: TermRepository,
    private readonly _sources: SourceRepository,
    private readonly _mentions: MentionRepository,
    private readonly _captures: CaptureRepository,
    private readonly _clock: Clock,
    private readonly _progress: CaptureProgressSink,
  ) {}

  /** Capture an open tab (or a selected passage). Always resolves with a Capture record. */
  async addCapture(spec: CaptureSpec): Promise<Capture> {
    const startMs = this._clock.now()
    const settings = await this._settings.get()
    this._report('reading', '', settings, 0)
    const page = spec.selection
      ? this._pageFromSelection(spec.selection, settings.capture.maxChars)
      : await this._pageReader.read(spec.tabId, settings.capture.maxChars)
    const guard = this._guard(page, settings, !!spec.selection, startMs)
    const capture = guard ?? (await this._runPipeline(page, settings, startMs))
    await this._captures.put(capture)
    return capture
  }

  private _pageFromSelection(selection: SelectionSource, maxChars: number): ExtractedPage {
    const text = selection.text.trim().slice(0, maxChars)
    return {
      url: selection.url,
      canonicalUrl: canonicalizeUrl(selection.url),
      title: selection.title,
      domain: domainFromUrl(selection.url),
      text,
      wordCount: text ? text.split(/\s+/).length : 0,
    }
  }

  private _report(
    stage: CaptureStage,
    title: string,
    settings: Settings,
    termCount: number,
    etaMs = 0,
  ): void {
    this._progress.report({
      stage,
      title,
      provider: settings.provider,
      model: this._config(settings).model,
      termCount,
      etaMs,
    })
  }

  /** Most-recent-first capture records. */
  async getCaptures(query: CaptureQuery): Promise<CaptureCollective> {
    return { captures: await this._captures.recent(query.limit ?? DEFAULT_CAPTURE_LIMIT) }
  }

  private _guard(
    page: ExtractedPage,
    settings: Settings,
    isSelection: boolean,
    startMs: number,
  ): Capture | undefined {
    const domain = page.domain || domainFromUrl(page.url)
    // A selection is an explicit user action, so it bypasses the blocklist and the min-word gate.
    if (!isSelection && domainMatches(domain, settings.blocklist)) {
      const message = `${domain} is blocklisted — not captured.`
      return this._record(page, settings, startMs, { status: 'skipped', message })
    }
    if (!isSelection && page.wordCount < settings.capture.minWords) {
      const message = `Page too short (${page.wordCount} words, need ${settings.capture.minWords}).`
      return this._record(page, settings, startMs, { status: 'skipped', message })
    }
    if (PROVIDERS[settings.provider].requiresApiKey && !this._config(settings).apiKey) {
      const message = `No ${settings.provider} API key set. Add one in Settings.`
      return this._record(page, settings, startMs, { status: 'error', message, error: message })
    }
    return undefined
  }

  private _config(settings: Settings): ProviderConfig {
    return settings.providers[settings.provider]
  }

  private async _runPipeline(page: ExtractedPage, settings: Settings, startMs: number): Promise<Capture> {
    try {
      const config = this._config(settings)
      const extractor = this._extractors.get(settings.provider)
      const allTerms = await this._terms.getAll()
      const prefs = computePreferences(allTerms)
      this._report('extracting', page.title, settings, 0, await this._estimateEta(settings, page))
      const raw = await extractor.extract(page, {
        apiKey: config.apiKey,
        model: config.model,
        baseUrl: config.baseUrl,
        interests: prefs.hint,
      })
      const validated = validateExtractedTerms(raw, page.text, {
        minConfidence: settings.capture.minConfidence,
        excludeKeys: this._excludeKeys(allTerms),
      })
      const terms = selectInterestingTerms(validated, {
        maxTerms: settings.capture.maxTermsPerCapture,
        minDifficulty: settings.capture.minDifficulty,
        likedCategories: prefs.likedCategories,
        dislikedCategories: prefs.dislikedCategories,
      })
      this._report('saving', page.title, settings, terms.length)
      const merged = await this._merge(page, terms, settings.capture)
      return this._record(page, settings, startMs, {
        status: 'success',
        message: this._summary(merged),
        termsFound: merged.termsFound,
        newTerms: merged.newTerms,
        inputChars: page.text.length,
      })
    } catch (e) {
      const message = (e as Error).message
      return this._record(page, settings, startMs, {
        status: 'error',
        message,
        error: message,
        inputChars: page.text.length,
      })
    }
  }

  private async _estimateEta(settings: Settings, page: ExtractedPage): Promise<number> {
    const recent = await this._captures.recent(DEFAULT_CAPTURE_LIMIT)
    return estimateCaptureMs(recent, settings.provider, this._config(settings).model, page.text.length)
  }

  private _summary(m: MergeOutcome): string {
    const tail = `${m.termsFound} terms (${m.newTerms} new).`
    return m.isNewSource ? `Captured ${tail}` : `Re-captured: ${tail}`
  }

  private _excludeKeys(terms: Term[]): Set<string> {
    return new Set(terms.filter((t) => t.status !== 'learning').map((t) => t.key))
  }

  private async _merge(
    page: ExtractedPage,
    extracted: ExtractedTerm[],
    capture: CaptureSettings,
  ): Promise<MergeOutcome> {
    const { source, isNew } = await this._upsertSource(page)
    let newTerms = 0
    for (const e of extracted) {
      const key = normalizeTermKey(e.term)
      if (!key) continue
      if (await this._mergeTerm(key, e)) newTerms++
      await this._addMention(key, source.id, e, capture)
    }
    return { source, termsFound: extracted.length, newTerms, isNewSource: isNew }
  }

  private async _mergeTerm(key: string, e: ExtractedTerm): Promise<boolean> {
    const now = this._clock.now()
    const existing = await this._terms.find(key)
    if (!existing) {
      await this._terms.put({
        key,
        term: e.term,
        definition: e.definition,
        category: e.category,
        aliases: e.aliases,
        relatedTerms: e.relatedTerms,
        definitionType: e.definitionType,
        confidence: e.confidence,
        difficulty: e.difficulty,
        interest: 'neutral',
        status: 'learning',
        editedByUser: false,
        createdAt: now,
        updatedAt: now,
        lastSeenAt: now,
      })
      return true
    }
    await this._terms.put(this._reconcile(existing, e, now))
    return false
  }

  private _reconcile(existing: Term, e: ExtractedTerm, now: number): Term {
    const keepDefinition = existing.editedByUser || existing.confidence >= e.confidence
    return {
      ...existing,
      definition: keepDefinition ? existing.definition : e.definition,
      category: existing.editedByUser ? existing.category : e.category,
      aliases: _union(existing.aliases, e.aliases),
      relatedTerms: _union(existing.relatedTerms, e.relatedTerms),
      confidence: Math.max(existing.confidence, e.confidence),
      difficulty: Math.max(existing.difficulty, e.difficulty),
      updatedAt: now,
      lastSeenAt: now,
    }
  }

  private async _addMention(
    key: string,
    sourceId: string,
    e: ExtractedTerm,
    capture: CaptureSettings,
  ): Promise<void> {
    if (await this._mentions.hasForSource(key, sourceId)) return
    const existing = await this._mentions.byTerm(key)
    if (existing.length >= capture.maxMentionsPerTerm) return
    await this._mentions.put({
      id: uid('men'),
      termKey: key,
      sourceId,
      contextQuote: e.contextQuote,
      definitionType: e.definitionType,
      relevance: e.confidence,
      createdAt: this._clock.now(),
    })
  }

  private async _upsertSource(page: ExtractedPage): Promise<{ source: Source; isNew: boolean }> {
    const canonicalUrl = page.canonicalUrl || canonicalizeUrl(page.url)
    const found = await this._sources.findByCanonicalUrl(canonicalUrl)
    if (found) return { source: found, isNew: false }
    const source: Source = {
      id: uid('src'),
      url: page.url,
      canonicalUrl,
      title: page.title,
      domain: page.domain || domainFromUrl(page.url),
      capturedAt: this._clock.now(),
    }
    await this._sources.put(source)
    return { source, isNew: true }
  }

  private _record(
    page: ExtractedPage,
    settings: Settings,
    startMs: number,
    fields: Partial<Capture> & Pick<Capture, 'status' | 'message'>,
  ): Capture {
    const now = this._clock.now()
    return {
      id: uid('cap'),
      url: page.url,
      domain: page.domain || domainFromUrl(page.url),
      title: page.title,
      termsFound: 0,
      newTerms: 0,
      error: '',
      inputChars: 0,
      provider: settings.provider,
      model: this._config(settings).model,
      durationMs: now - startMs,
      createdAt: now,
      ...fields,
    }
  }
}

function _union(existing: string[], incoming: string[]): string[] {
  const seen = new Set(existing.map((s) => s.toLowerCase()))
  const out = [...existing]
  for (const item of incoming) {
    const k = item.toLowerCase().trim()
    if (k && !seen.has(k)) {
      seen.add(k)
      out.push(item.trim())
    }
  }
  return out
}
