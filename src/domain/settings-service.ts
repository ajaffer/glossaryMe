import type { SettingsStore } from './ports'
import type { Settings, SettingsQuery, SettingsSpec } from './models'

/** Reads and replaces the settings singleton. */
export class SettingsService {
  constructor(private readonly _store: SettingsStore) {}

  /** Current settings, with any missing fields back-filled from defaults by the store. */
  async getSettings(_query: SettingsQuery): Promise<Settings> {
    return this._store.get()
  }

  /** Replace settings wholesale and return the persisted value. */
  async updateSettings(spec: SettingsSpec): Promise<Settings> {
    await this._store.save(spec)
    return this._store.get()
  }
}
