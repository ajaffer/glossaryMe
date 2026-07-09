// Pure, idempotent backfill for term records written before newer fields existed (difficulty, interest,
// lastSeenAt). Applied during the v2 IndexedDB migration so older glossaries conform to the current Term
// shape. Kept pure so the defaulting logic is unit-testable without IndexedDB.

type Record_ = Record<string, unknown>

/** Fill any missing/invalid newer fields on an old term record; leaves valid existing values untouched. */
export function backfillTerm(raw: Record_): Record_ {
  const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : 0
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : 0
  return {
    ...raw,
    difficulty: typeof raw.difficulty === 'number' ? raw.difficulty : 3,
    interest: raw.interest === 'up' || raw.interest === 'down' ? raw.interest : 'neutral',
    lastSeenAt:
      typeof raw.lastSeenAt === 'number' && raw.lastSeenAt > 0 ? raw.lastSeenAt : updatedAt || createdAt,
    aliases: Array.isArray(raw.aliases) ? raw.aliases : [],
    relatedTerms: Array.isArray(raw.relatedTerms) ? raw.relatedTerms : [],
  }
}
