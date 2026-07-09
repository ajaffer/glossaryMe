// Thin typed convenience wrapper over the message contract, so React components read like an SDK
// rather than juggling message shapes.

import { sendMessage } from '@/transport/messages'
import type {
  Capture,
  CaptureCollective,
  ExportFormat,
  Glossary,
  GlossaryExport,
  MentionCollective,
  Settings,
  Term,
  TermCollective,
  TermQuery,
  TermSpec,
} from '@/domain/models'

export const glossary = {
  capture: (tabId: number): Promise<Capture> =>
    sendMessage({ type: 'AddCapture', spec: { tabId, trigger: 'manual' } }),
  getCaptures: (limit?: number): Promise<CaptureCollective> =>
    sendMessage({ type: 'GetCaptures', query: { limit } }),
  getTerms: (query: TermQuery = {}): Promise<TermCollective> => sendMessage({ type: 'GetTerms', query }),
  getTerm: (key: string): Promise<Term> => sendMessage({ type: 'GetTerm', query: { key } }),
  getMentions: (termKey: string): Promise<MentionCollective> =>
    sendMessage({ type: 'GetMentions', query: { termKey } }),
  updateTerm: (spec: TermSpec): Promise<Term> => sendMessage({ type: 'UpdateTerm', spec }),
  removeTerm: (key: string) => sendMessage({ type: 'RemoveTerm', spec: { key } }),
  removeAllTerms: () => sendMessage({ type: 'RemoveTerms', spec: { scope: 'all' } }),
  removeTerms: (keys: string[]) => sendMessage({ type: 'RemoveTerms', spec: { scope: 'keys', keys } }),
  getSettings: (): Promise<Settings> => sendMessage({ type: 'GetSettings', query: {} }),
  updateSettings: (spec: Settings): Promise<Settings> => sendMessage({ type: 'UpdateSettings', spec }),
  exportAs: (format: ExportFormat): Promise<GlossaryExport> =>
    sendMessage({ type: 'GetGlossaryExport', query: { format } }),
  importBackup: (backup: string): Promise<Glossary> =>
    sendMessage({ type: 'UpdateGlossary', spec: { backup } }),
}

/** The id of the active tab in the current window. */
export async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) throw new Error('No active tab')
  return tab.id
}
