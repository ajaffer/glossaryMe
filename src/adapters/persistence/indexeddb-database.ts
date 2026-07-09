// DESIGN INTENT: One lazily-opened connection shared by every repository. The schema (stores +
// indexes) is declared here so the upgrade path stays in a single place; bump DB_VERSION and extend
// onupgradeneeded when the shape changes.

import { backfillTerm } from './term-backfill'

const DB_NAME = 'glossaryme'
const DB_VERSION = 2

export const STORES = {
  terms: 'terms',
  sources: 'sources',
  mentions: 'mentions',
  captures: 'captures',
} as const

let _dbPromise: Promise<IDBDatabase> | undefined

/** Open (once) and return the shared database connection. */
export function openDatabase(): Promise<IDBDatabase> {
  if (!_dbPromise) _dbPromise = _open()
  return _dbPromise
}

function _open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (event) => _migrate(req.result, req.transaction!, event.oldVersion)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function _migrate(db: IDBDatabase, tx: IDBTransaction, oldVersion: number): void {
  _createStores(db)
  // v2: backfill newer term fields (difficulty/interest/lastSeenAt) on glossaries created before they existed.
  if (oldVersion >= 1 && oldVersion < 2) _backfillTerms(tx)
}

function _createStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(STORES.terms)) {
    db.createObjectStore(STORES.terms, { keyPath: 'key' })
  }
  if (!db.objectStoreNames.contains(STORES.sources)) {
    const s = db.createObjectStore(STORES.sources, { keyPath: 'id' })
    s.createIndex('canonicalUrl', 'canonicalUrl', { unique: false })
  }
  if (!db.objectStoreNames.contains(STORES.mentions)) {
    const m = db.createObjectStore(STORES.mentions, { keyPath: 'id' })
    m.createIndex('termKey', 'termKey', { unique: false })
    m.createIndex('term_source', ['termKey', 'sourceId'], { unique: false })
  }
  if (!db.objectStoreNames.contains(STORES.captures)) {
    const c = db.createObjectStore(STORES.captures, { keyPath: 'id' })
    c.createIndex('createdAt', 'createdAt', { unique: false })
  }
}

function _backfillTerms(tx: IDBTransaction): void {
  const cursorReq = tx.objectStore(STORES.terms).openCursor()
  cursorReq.onsuccess = () => {
    const cursor = cursorReq.result
    if (!cursor) return
    cursor.update(backfillTerm(cursor.value as Record<string, unknown>))
    cursor.continue()
  }
}
