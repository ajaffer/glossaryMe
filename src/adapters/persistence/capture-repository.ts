import type { Capture } from '@/domain/models'
import type { CaptureRepository } from '@/domain/ports'
import { IndexedDbRepository } from './indexeddb-repository'
import { STORES } from './indexeddb-database'

/** IndexedDB-backed store of capture-attempt records (the activity log). */
export class IndexedDbCaptureRepository extends IndexedDbRepository<Capture> implements CaptureRepository {
  constructor() {
    super(STORES.captures)
  }

  async recent(limit: number): Promise<Capture[]> {
    const all = await this.getAll()
    return all.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit)
  }
}
