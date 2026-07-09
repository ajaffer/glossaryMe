import type { Clock, MentionRepository, SourceRepository, TermRepository } from './ports'
import {
  type MentionCollective,
  type MentionQuery,
  type MentionView,
  type Term,
  type TermCollective,
  type TermQuery,
  type TermRemoval,
  type TermRemovalSpec,
  type TermsRemoval,
  type TermsRemovalSpec,
  type TermSpec,
} from './models'
import { TermNotFound } from './errors'

/** Reads and mutates glossary terms and their mentions. */
export class TermService {
  constructor(
    private readonly _terms: TermRepository,
    private readonly _mentions: MentionRepository,
    private readonly _sources: SourceRepository,
    private readonly _clock: Clock,
  ) {}

  /** Get all terms matching `query`. Without a status filter, `ignored` terms are hidden. */
  async getTerms(query: TermQuery): Promise<TermCollective> {
    const all = await this._terms.getAll()
    const terms = all.filter((t) => this._matches(t, query)).sort((a, b) => a.term.localeCompare(b.term))
    return { terms }
  }

  /** Get a single term by key. Throws `TermNotFound` if absent. */
  async getTerm(query: TermQuery): Promise<Term> {
    return this._require(query.key ?? '')
  }

  /** Get a term's mentions joined with their sources, best relevance first. */
  async getMentions(query: MentionQuery): Promise<MentionCollective> {
    const raw = await this._mentions.byTerm(query.termKey)
    const ordered = raw.sort((a, b) => b.relevance - a.relevance || a.createdAt - b.createdAt)
    const views: MentionView[] = []
    for (const m of ordered) {
      const source = await this._sources.find(m.sourceId)
      if (source) views.push({ ...m, source })
    }
    return { mentions: views }
  }

  /** Apply a partial update (definition / status / category / interest). Throws `TermNotFound`. */
  async updateTerm(spec: TermSpec): Promise<Term> {
    const existing = await this._require(spec.key)
    const editedByUser =
      existing.editedByUser || (spec.definition !== undefined && spec.definition !== existing.definition)
    const next: Term = {
      ...existing,
      definition: spec.definition ?? existing.definition,
      status: spec.status ?? existing.status,
      category: spec.category ?? existing.category,
      interest: spec.interest ?? existing.interest,
      editedByUser,
      updatedAt: this._clock.now(),
    }
    await this._terms.put(next)
    return next
  }

  /** Hard-delete a term and its mentions. Throws `TermNotFound` if it does not exist. */
  async removeTerm(spec: TermRemovalSpec): Promise<TermRemoval> {
    await this._require(spec.key)
    await this._terms.remove(spec.key)
    await this._mentions.removeByTerm(spec.key)
    return { key: spec.key, removed: true }
  }

  /** Bulk-delete terms: the whole glossary (`all`) or a specific set of keys. */
  async removeTerms(spec: TermsRemovalSpec): Promise<TermsRemoval> {
    return spec.scope === 'all' ? this._removeAll() : this._removeKeys(spec.keys)
  }

  private async _removeAll(): Promise<TermsRemoval> {
    const all = await this._terms.getAll()
    await Promise.all([this._terms.clear(), this._mentions.clear(), this._sources.clear()])
    return { removed: all.length }
  }

  private async _removeKeys(keys: string[]): Promise<TermsRemoval> {
    let removed = 0
    for (const key of keys) {
      if (!(await this._terms.find(key))) continue
      await this._terms.remove(key)
      await this._mentions.removeByTerm(key)
      removed++
    }
    return { removed }
  }

  private async _require(key: string): Promise<Term> {
    const term = key ? await this._terms.find(key) : undefined
    if (!term) throw new TermNotFound(key)
    return term
  }

  private _matches(term: Term, query: TermQuery): boolean {
    if (query.status && term.status !== query.status) return false
    if (!query.status && term.status === 'ignored') return false
    if (query.category && term.category !== query.category) return false
    if (query.search && !this._searchHit(term, query.search)) return false
    return true
  }

  private _searchHit(term: Term, search: string): boolean {
    const needle = search.toLowerCase()
    const haystack = [term.term, term.definition, ...term.aliases].join(' ').toLowerCase()
    return haystack.includes(needle)
  }
}
