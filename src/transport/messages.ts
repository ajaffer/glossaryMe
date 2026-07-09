// DESIGN INTENT: This is the worker's public API and the single source of truth for surface↔worker
// communication. Every operation is one of the four CRUD verbs over a domain aggregate, carrying a
// *Query (read) or *Spec (mutate) and returning the matching entity / *Collective. Add operations to
// both RequestMessage and ResponseMap together so the router stays exhaustively typed. The router
// returns an ErrorEnvelope on a thrown DomainError; `sendMessage` re-throws it on the caller side.

import type {
  Capture,
  CaptureCollective,
  CaptureQuery,
  CaptureSpec,
  ExportQuery,
  Glossary,
  GlossaryExport,
  GlossarySpec,
  MentionCollective,
  MentionQuery,
  Settings,
  SettingsQuery,
  SettingsSpec,
  Term,
  TermCollective,
  TermQuery,
  TermRemoval,
  TermRemovalSpec,
  TermsRemoval,
  TermsRemovalSpec,
  TermSpec,
} from '@/domain/models'

/** Discriminated union of every request a surface can send to the worker. */
export type RequestMessage =
  | { type: 'AddCapture'; spec: CaptureSpec }
  | { type: 'GetCaptures'; query: CaptureQuery }
  | { type: 'GetTerms'; query: TermQuery }
  | { type: 'GetTerm'; query: TermQuery }
  | { type: 'GetMentions'; query: MentionQuery }
  | { type: 'UpdateTerm'; spec: TermSpec }
  | { type: 'RemoveTerm'; spec: TermRemovalSpec }
  | { type: 'RemoveTerms'; spec: TermsRemovalSpec }
  | { type: 'GetSettings'; query: SettingsQuery }
  | { type: 'UpdateSettings'; spec: SettingsSpec }
  | { type: 'GetGlossaryExport'; query: ExportQuery }
  | { type: 'UpdateGlossary'; spec: GlossarySpec }

/** Maps each request `type` to its success response. */
export interface ResponseMap {
  AddCapture: Capture
  GetCaptures: CaptureCollective
  GetTerms: TermCollective
  GetTerm: Term
  GetMentions: MentionCollective
  UpdateTerm: Term
  RemoveTerm: TermRemoval
  RemoveTerms: TermsRemoval
  GetSettings: Settings
  UpdateSettings: Settings
  GetGlossaryExport: GlossaryExport
  UpdateGlossary: Glossary
}

export type MessageType = RequestMessage['type']

/** Wire envelope returned when the handler throws a contract error. */
export interface ErrorEnvelope {
  error: string
  errorType: string
}

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return !!value && typeof value === 'object' && 'error' in value && 'errorType' in value
}

/** Send a typed request to the worker; rejects with the original message on a contract error. */
export async function sendMessage<T extends RequestMessage>(message: T): Promise<ResponseMap[T['type']]> {
  const response = await browser.runtime.sendMessage(message)
  if (isErrorEnvelope(response)) throw new Error(response.error)
  return response as ResponseMap[T['type']]
}
