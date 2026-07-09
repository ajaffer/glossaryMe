import type { Term } from '@/domain/models'
import type { TermRepository } from '@/domain/ports'
import { IndexedDbRepository } from './indexeddb-repository'
import { STORES } from './indexeddb-database'

/** IndexedDB-backed term store, keyed by normalized term key. */
export class IndexedDbTermRepository extends IndexedDbRepository<Term> implements TermRepository {
  constructor() {
    super(STORES.terms)
  }

  find(key: string): Promise<Term | undefined> {
    return this.findByKey(key)
  }

  remove(key: string): Promise<void> {
    return this.deleteByKey(key)
  }
}
