import type { Source } from '@/domain/models'
import type { SourceRepository } from '@/domain/ports'
import { IndexedDbRepository } from './indexeddb-repository'
import { STORES } from './indexeddb-database'

/** IndexedDB-backed source store, with a canonical-URL index for dedupe. */
export class IndexedDbSourceRepository extends IndexedDbRepository<Source> implements SourceRepository {
  constructor() {
    super(STORES.sources)
  }

  find(id: string): Promise<Source | undefined> {
    return this.findByKey(id)
  }

  async findByCanonicalUrl(canonicalUrl: string): Promise<Source | undefined> {
    const matches = await this.byIndex('canonicalUrl', canonicalUrl)
    return matches[0]
  }
}
