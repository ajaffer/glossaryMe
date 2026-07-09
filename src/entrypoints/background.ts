// Service-worker entry (Chrome) / event page (Firefox): wires the composition root to the message
// router and runs auto-capture + the selection context menu. Thin — all behavior lives in the services.

import { buildServices } from '@/composition-root'
import { MessageRouter } from '@/transport/message-router'
import type { MessageType, RequestMessage } from '@/transport/messages'
import { broadcastGlossaryChanged } from '@/transport/notifications'
import { domainFromUrl, domainMatches } from '@/domain/term-normalizer'

const SELECTION_MENU_ID = 'glossaryme-extract-selection'

/** Message types that change stored data and should refresh open surfaces. */
const MUTATIONS = new Set<MessageType>([
  'AddCapture',
  'UpdateTerm',
  'RemoveTerm',
  'RemoveTerms',
  'UpdateGlossary',
])

export default defineBackground(() => {
  const services = buildServices()
  const router = new MessageRouter(services)

  browser.runtime.onMessage.addListener((message: RequestMessage, _sender, sendResponse) => {
    router
      .handle(message)
      .then((res) => {
        sendResponse(res)
        if (MUTATIONS.has(message.type)) broadcastGlossaryChanged()
      })
      .catch((e) => sendResponse({ error: (e as Error).message, errorType: 'Error' }))
    return true
  })

  browser.runtime.onInstalled.addListener(async () => {
    // Chrome-only: keep the toolbar click opening the action popup, not the side panel.
    if (browser.sidePanel?.setPanelBehavior) {
      try {
        await browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: false })
      } catch {
        /* not supported on this build */
      }
    }
    browser.contextMenus.create({
      id: SELECTION_MENU_ID,
      title: 'GlossaryMe: extract terms from selection',
      contexts: ['selection'],
    })
  })

  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== SELECTION_MENU_ID || !tab?.id || !info.selectionText) return
    try {
      await services.capture.addCapture({
        tabId: tab.id,
        trigger: 'manual',
        selection: { text: info.selectionText, url: tab.url ?? '', title: tab.title ?? '' },
      })
      broadcastGlossaryChanged()
    } catch {
      /* failures are recorded as a capture-log entry */
    }
  })

  browser.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status !== 'complete' || !tab.url || !/^https?:/.test(tab.url)) return
    const settings = await services.settings.getSettings({})
    const domain = domainFromUrl(tab.url)
    if (!domainMatches(domain, settings.allowlist) || domainMatches(domain, settings.blocklist)) return
    try {
      await services.capture.addCapture({ tabId, trigger: 'auto' })
      broadcastGlossaryChanged()
    } catch {
      /* tab may have navigated away; ignore */
    }
  })
})
