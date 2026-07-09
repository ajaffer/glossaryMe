import type { ReadPageRequest, ReadPageResponse } from '@/content/content-messages'
import type { ExtractedPage } from '@/domain/models'
import type { PageReader } from '@/domain/ports'

/** PageReader that asks a tab's content script to extract its readable text. */
export class TabPageReader implements PageReader {
  async read(tabId: number, maxChars: number): Promise<ExtractedPage> {
    const request: ReadPageRequest = { type: 'ReadPage', maxChars }
    const res = (await browser.tabs.sendMessage(tabId, request)) as ReadPageResponse | undefined
    if (!res?.ok) throw new Error(res?.error || 'Could not read page content')
    return res.page
  }
}
