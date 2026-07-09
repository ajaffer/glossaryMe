// DESIGN INTENT: A thin adapter from the message contract to the domain services — it dispatches and
// translates thrown DomainErrors into an ErrorEnvelope, and holds no business logic of its own.

import { DomainError } from '@/domain/errors'
import type { Services } from '@/composition-root'
import type { ErrorEnvelope, RequestMessage, ResponseMap } from './messages'

type Handlers = {
  [K in RequestMessage['type']]: (m: Extract<RequestMessage, { type: K }>) => Promise<ResponseMap[K]>
}

/** Routes a typed request message to the matching service method. */
export class MessageRouter {
  private readonly _handlers: Handlers

  constructor(services: Services) {
    this._handlers = {
      AddCapture: (m) => services.capture.addCapture(m.spec),
      GetCaptures: (m) => services.capture.getCaptures(m.query),
      GetTerms: (m) => services.terms.getTerms(m.query),
      GetTerm: (m) => services.terms.getTerm(m.query),
      GetMentions: (m) => services.terms.getMentions(m.query),
      UpdateTerm: (m) => services.terms.updateTerm(m.spec),
      RemoveTerm: (m) => services.terms.removeTerm(m.spec),
      RemoveTerms: (m) => services.terms.removeTerms(m.spec),
      GetSettings: (m) => services.settings.getSettings(m.query),
      UpdateSettings: (m) => services.settings.updateSettings(m.spec),
      GetGlossaryExport: (m) => services.glossary.getGlossaryExport(m.query),
      UpdateGlossary: (m) => services.glossary.updateGlossary(m.spec),
    }
  }

  /** Dispatch one message; returns the service result or an ErrorEnvelope on a contract error. */
  async handle(message: RequestMessage): Promise<ResponseMap[RequestMessage['type']] | ErrorEnvelope> {
    const handler = this._handlers[message.type] as (
      m: RequestMessage,
    ) => Promise<ResponseMap[RequestMessage['type']]>
    if (!handler) return { error: `Unknown message type: ${message.type}`, errorType: 'UnknownMessage' }
    try {
      return await handler(message)
    } catch (e) {
      return this._toEnvelope(e)
    }
  }

  private _toEnvelope(e: unknown): ErrorEnvelope {
    const error = e instanceof Error ? e.message : String(e)
    const errorType = e instanceof DomainError ? e.name : 'Error'
    return { error, errorType }
  }
}
