// DESIGN INTENT: This is the domain vocabulary shared by every service and adapter. Request/response
// shapes should follow the CRUD naming convention (XxxQuery / XxxSpec / XxxCollective / XxxRemovalSpec)
// so the transport contract stays mechanical to map. Prefer sentinel/empty defaults over nullables;
// the only optionals here are partial-update patch fields on *Spec, where "absent" must mean "unchanged".

/** Top-level subject areas a term can be filed under. */
export const CATEGORIES = [
  'AWS',
  'Distributed Systems',
  'AI/ML',
  'Java/Spring',
  'Networking',
  'Security',
  'Database',
  'Frontend',
  'DevOps',
  'General',
] as const

export type Category = (typeof CATEGORIES)[number]

/** Whether the page defined a term outright or it was inferred from usage. */
export type DefinitionType = 'explicit' | 'inferred'

/** Lifecycle status of a term in the user's glossary. */
export type TermStatus = 'learning' | 'known' | 'ignored'

/** User's interest vote on a term; steers what future captures prioritize. */
export type TermInterest = 'up' | 'down' | 'neutral'

/** Outcome of a capture attempt. */
export type CaptureStatus = 'success' | 'error' | 'skipped'

/** A stored, normalized glossary term, deduped across sources by its key. */
export interface Term {
  /** Normalized lowercase key — the primary key and dedupe identity. */
  key: string
  /** Human-facing display term. */
  term: string
  definition: string
  category: Category
  aliases: string[]
  relatedTerms: string[]
  definitionType: DefinitionType
  /** Best model confidence seen for this term across captures, 0..1. */
  confidence: number
  /** How advanced/non-obvious the term is, 1 (basic) .. 5 (advanced). */
  difficulty: number
  /** User's interest vote; default 'neutral'. */
  interest: TermInterest
  status: TermStatus
  /** True once the user edits the definition, protecting it from model overwrites. */
  editedByUser: boolean
  createdAt: number
  updatedAt: number
  /** Last time the term was seen in a capture (bumped on every re-read; not by edits/votes). */
  lastSeenAt: number
}

/** A page the user captured. */
export interface Source {
  id: string
  url: string
  /** Canonical form of `url` — the dedupe identity for sources. */
  canonicalUrl: string
  title: string
  domain: string
  capturedAt: number
}

/** A link between a term and a source where it appeared. */
export interface Mention {
  id: string
  termKey: string
  sourceId: string
  contextQuote: string
  definitionType: DefinitionType
  relevance: number
  createdAt: number
}

/** A mention joined with its source — the read model the UI consumes. */
export interface MentionView extends Mention {
  source: Source
}

/** A record of one capture attempt; also the AddCapture result entity. */
export interface Capture {
  id: string
  url: string
  domain: string
  title: string
  status: CaptureStatus
  termsFound: number
  newTerms: number
  /** Human-facing summary of the outcome. */
  message: string
  /** Failure detail, or '' on success/skip. */
  error: string
  /** Characters of cleaned page text sent to the model, or 0 if none were. */
  inputChars: number
  /** Provider used for this capture (for accurate historical cost). */
  provider: LlmProvider
  /** Model used for this capture. */
  model: string
  /** Wall-clock time the capture took, in ms (used to estimate future ETAs). */
  durationMs: number
  createdAt: number
}

/** Stage of an in-progress capture, surfaced to the UI as live status. */
export type CaptureStage = 'queued' | 'reading' | 'extracting' | 'saving'

/** A progress update emitted while a capture runs (or waits in the queue). */
export interface CaptureProgress {
  stage: CaptureStage
  /** Page title, or '' before the page has been read / while queued. */
  title: string
  /** Provider/model — absent on the 'queued' stage (not known until the capture starts). */
  provider?: LlmProvider
  model?: string
  /** Terms about to be saved ('saving'), or items ahead in the queue ('queued'); else 0. */
  termCount: number
  /** Estimated extraction time in ms, on the 'extracting' stage; 0 when unknown (no history yet). */
  etaMs?: number
}

/** Page content extracted by the page reader. */
export interface ExtractedPage {
  url: string
  canonicalUrl: string
  title: string
  domain: string
  text: string
  wordCount: number
}

/** Raw shape returned by the model before validation/normalization. */
export interface RawExtractedTerm {
  term: string
  definition: string
  category: string
  contextQuote: string
  definitionType: string
  aliases: string[]
  relatedTerms: string[]
  confidence: number
  difficulty: number
}

/** A validated term ready to merge into the glossary. */
export interface ExtractedTerm {
  term: string
  definition: string
  category: Category
  contextQuote: string
  definitionType: DefinitionType
  aliases: string[]
  relatedTerms: string[]
  confidence: number
  /** How advanced/non-obvious the term is, 1 (basic) .. 5 (advanced). */
  difficulty: number
}

/** User-configurable capture behavior. */
export interface CaptureSettings {
  /** Skip pages with fewer than this many words. */
  minWords: number
  /** Trim cleaned page text to this many characters before sending to the model. */
  maxChars: number
  /** Cap the number of mentions stored per term. */
  maxMentionsPerTerm: number
  /** Minimum model confidence to keep a term, 0..1. */
  minConfidence: number
  /** Keep at most this many terms per capture (the hardest/most interesting). */
  maxTermsPerCapture: number
  /** Drop terms whose difficulty is below this, 1..5. */
  minDifficulty: number
}

/** LLM backend that performs extraction. */
export type LlmProvider = 'anthropic' | 'openai' | 'ollama'

/** Credentials and endpoint for one LLM provider. */
export interface ProviderConfig {
  /** API key, or '' for providers that don't need one (e.g. local Ollama). */
  apiKey: string
  model: string
  /** Base URL override; '' means the adapter's built-in endpoint. */
  baseUrl: string
}

/** Everything persisted in chrome.storage.local. */
export interface Settings {
  /** Which provider's config is used for captures. */
  provider: LlmProvider
  /** Per-provider credentials, so switching providers preserves both keys. */
  providers: Record<LlmProvider, ProviderConfig>
  allowlist: string[]
  blocklist: string[]
  capture: CaptureSettings
  onboardingComplete: boolean
}

/* ---- Term service shapes ---- */

/** Trigger source for a capture. */
export type CaptureTrigger = 'manual' | 'auto'

/** Query for one or many terms. An empty query returns all `learning`/`known` terms. */
export interface TermQuery {
  /** Exact normalized key, for fetching a single term. */
  key?: string
  /** Case-insensitive substring match over term, aliases, and definition. */
  search?: string
  category?: Category
  status?: TermStatus
}

/** A set of terms. */
export interface TermCollective {
  terms: Term[]
}

/** Partial update to a term. Absent fields are left unchanged. */
export interface TermSpec {
  key: string
  definition?: string
  status?: TermStatus
  category?: Category
  interest?: TermInterest
}

/** Identifies a term to remove. */
export interface TermRemovalSpec {
  key: string
}

/** Result of removing a term. */
export interface TermRemoval {
  key: string
  removed: boolean
}

/** Identifies a set of terms to remove: every term, or a specific list of keys. */
export type TermsRemovalSpec = { scope: 'all' } | { scope: 'keys'; keys: string[] }

/** Result of a bulk removal. */
export interface TermsRemoval {
  removed: number
}

/** Query for the mentions of a term. */
export interface MentionQuery {
  termKey: string
}

/** A term's mentions, joined with their sources. */
export interface MentionCollective {
  mentions: MentionView[]
}

/* ---- Capture service shapes ---- */

/** A user-selected passage to extract from, with its page context. */
export interface SelectionSource {
  text: string
  url: string
  title: string
}

/** Specifies a capture to run against an open tab. */
export interface CaptureSpec {
  tabId: number
  trigger: CaptureTrigger
  /** When set, extract from this selected passage instead of reading the whole page. */
  selection?: SelectionSource
}

/** Query for recent capture records. */
export interface CaptureQuery {
  /** Max records to return, most recent first. Defaults to a sensible cap. */
  limit?: number
}

/** A set of capture records. */
export interface CaptureCollective {
  captures: Capture[]
}

/* ---- Settings service shapes ---- */

/** Empty marker query for the settings singleton. */
export type SettingsQuery = Record<string, never>

/** Full replacement of settings. */
export type SettingsSpec = Settings

/* ---- Glossary service shapes ---- */

export type ExportFormat = 'md' | 'json'

/** Requests an export rendering of the whole glossary. */
export interface ExportQuery {
  format: ExportFormat
}

/** A rendered export payload. */
export interface GlossaryExport {
  format: ExportFormat
  content: string
}

/** A full backup of the glossary aggregate. */
export interface GlossaryBackup {
  version: 1
  exportedAt: number
  terms: Term[]
  sources: Source[]
  mentions: Mention[]
}

/** Specifies a glossary restore from a backup blob (JSON import). */
export interface GlossarySpec {
  backup: string
}

/** Result of restoring the glossary. */
export interface Glossary {
  importedTerms: number
}
