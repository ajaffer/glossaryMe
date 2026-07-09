import type { Mention } from '@/domain/models'
import type { MentionRepository } from '@/domain/ports'
import { IndexedDbRepository } from './indexeddb-repository'
import { STORES } from './indexeddb-database'

/** IndexedDB-backed mention store, indexed by term key and by (term, source). */
export class IndexedDbMentionRepository extends IndexedDbRepository<Mention> implements MentionRepository {
  constructor() {
    super(STORES.mentions)
  }

  byTerm(termKey: string): Promise<Mention[]> {
    return this.byIndex('termKey', termKey)
  }

  async hasForSource(termKey: string, sourceId: string): Promise<boolean> {
    const matches = await this.byIndex('term_source', [termKey, sourceId])
    return matches.length > 0
  }

  async removeByTerm(termKey: string): Promise<void> {
    const mentions = await this.byIndex('termKey', termKey)
    for (const m of mentions) await this.deleteByKey(m.id)
  }
}
