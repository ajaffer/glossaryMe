// Content script: responds to the worker's ReadPage request with extracted readable text.

import { extractReadablePage } from '@/content/dom-extraction'
import type { ReadPageRequest, ReadPageResponse } from '@/content/content-messages'

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main() {
    browser.runtime.onMessage.addListener((message: ReadPageRequest, _sender, sendResponse) => {
      if (message?.type !== 'ReadPage') return undefined
      try {
        const page = extractReadablePage(message.maxChars)
        sendResponse({ ok: true, page } satisfies ReadPageResponse)
      } catch (e) {
        sendResponse({ ok: false, error: (e as Error).message } satisfies ReadPageResponse)
      }
      return true
    })
  },
})
