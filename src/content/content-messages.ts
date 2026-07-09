// The single worker→content request: extract this page's readable text. Kept tiny and separate from
// the surface↔worker CRUD contract because it travels a different channel (tabs.sendMessage).

import type { ExtractedPage } from '@/domain/models'

export interface ReadPageRequest {
  type: 'ReadPage'
  maxChars: number
}

export type ReadPageResponse = { ok: true; page: ExtractedPage } | { ok: false; error: string }
