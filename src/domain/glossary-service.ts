import type { Clock, MentionRepository, SourceRepository, TermRepository } from './ports'
import {
  type ExportQuery,
  type Glossary,
  type GlossaryBackup,
  type GlossaryExport,
  type GlossarySpec,
} from './models'
import { InvalidBackup } from './errors'
import { buildMarkdown } from './glossary-markdown'

/** Exports the glossary (Markdown/JSON) and restores it from a JSON backup. */
export class GlossaryService {
  constructor(
    private readonly _terms: TermRepository,
    private readonly _sources: SourceRepository,
    private readonly _mentions: MentionRepository,
    private readonly _clock: Clock,
  ) {}

  /** Render the whole glossary in the requested format. */
  async getGlossaryExport(query: ExportQuery): Promise<GlossaryExport> {
    const [terms, sources, mentions] = await Promise.all([
      this._terms.getAll(),
      this._sources.getAll(),
      this._mentions.getAll(),
    ])
    const now = this._clock.now()
    if (query.format === 'json') {
      const backup: GlossaryBackup = { version: 1, exportedAt: now, terms, sources, mentions }
      return { format: 'json', content: JSON.stringify(backup, null, 2) }
    }
    return { format: 'md', content: buildMarkdown(terms, sources, mentions, now) }
  }

  /** Replace the glossary with the contents of a JSON backup. Throws `InvalidBackup`. */
  async updateGlossary(spec: GlossarySpec): Promise<Glossary> {
    const backup = this._parse(spec.backup)
    await Promise.all([this._terms.clear(), this._sources.clear(), this._mentions.clear()])
    for (const t of backup.terms) await this._terms.put(t)
    for (const s of backup.sources) await this._sources.put(s)
    for (const m of backup.mentions) await this._mentions.put(m)
    return { importedTerms: backup.terms.length }
  }

  private _parse(raw: string): GlossaryBackup {
    let data: unknown
    try {
      data = JSON.parse(raw)
    } catch {
      throw new InvalidBackup('Backup is not valid JSON')
    }
    const b = data as GlossaryBackup
    if (!b || !Array.isArray(b.terms) || !Array.isArray(b.sources) || !Array.isArray(b.mentions)) {
      throw new InvalidBackup('File is not a valid GlossaryMe backup')
    }
    return b
  }
}
