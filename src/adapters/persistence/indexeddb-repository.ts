// Generic IndexedDB CRUD shared by every concrete repository. Subclasses add only their store name and
// any index-backed lookups, keeping each repository a few lines (DRY).

import { openDatabase } from './indexeddb-database'

/** Base class providing promise-wrapped object-store operations for entities of type `T`. */
export abstract class IndexedDbRepository<T> {
  constructor(protected readonly _store: string) {}

  async getAll(): Promise<T[]> {
    return this._read((store) => store.getAll() as IDBRequest<T[]>)
  }

  async findByKey(key: IDBValidKey): Promise<T | undefined> {
    return this._read((store) => store.get(key) as IDBRequest<T | undefined>)
  }

  async put(value: T): Promise<void> {
    await this._write((store) => store.put(value))
  }

  async deleteByKey(key: IDBValidKey): Promise<void> {
    await this._write((store) => store.delete(key))
  }

  async clear(): Promise<void> {
    await this._write((store) => store.clear())
  }

  protected async byIndex(index: string, key: IDBValidKey): Promise<T[]> {
    return this._read((store) => store.index(index).getAll(key) as IDBRequest<T[]>)
  }

  protected async _read<R>(run: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await openDatabase()
    return new Promise<R>((resolve, reject) => {
      const req = run(db.transaction(this._store, 'readonly').objectStore(this._store))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  protected async _write(run: (store: IDBObjectStore) => void): Promise<void> {
    const db = await openDatabase()
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(this._store, 'readwrite')
      run(tx.objectStore(this._store))
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  }
}
