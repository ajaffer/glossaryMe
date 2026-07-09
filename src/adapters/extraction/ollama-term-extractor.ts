// DESIGN INTENT: Local Ollama behind the same TermExtractor port — no API key, endpoint from the
// provider's baseUrl. Uses /api/chat with format:"json" so generation is constrained to valid JSON,
// then the shared parser extracts terms. A single retry covers a transient bad shape.

import { ExtractionError } from '@/domain/errors'
import type { ExtractedPage, RawExtractedTerm } from '@/domain/models'
import type { ExtractionOptions, TermExtractor } from '@/domain/ports'
import { buildUserContent, SYSTEM_PROMPT } from './extraction-prompt'
import { parseTermsResponse } from './llm-response-parser'

const DEFAULT_BASE_URL = 'http://localhost:11434'

/** TermExtractor backed by a local Ollama server's chat API. */
export class OllamaTermExtractor implements TermExtractor {
  async extract(page: ExtractedPage, options: ExtractionOptions): Promise<RawExtractedTerm[]> {
    try {
      return parseTermsResponse(await this._call(page, options))
    } catch (e) {
      if (e instanceof ExtractionError && /JSON/i.test(e.message)) {
        return parseTermsResponse(await this._call(page, options))
      }
      throw e
    }
  }

  private async _call(page: ExtractedPage, options: ExtractionOptions): Promise<string> {
    const res = await this._fetch(page, options)
    if (!res.ok)
      throw new ExtractionError(`Ollama API error (${res.status}): ${await _detail(res)}`, res.status)
    const data = await res.json()
    const text = data?.message?.content
    if (!text) throw new ExtractionError('Empty response from model')
    return text
  }

  private async _fetch(page: ExtractedPage, options: ExtractionOptions): Promise<Response> {
    const base = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '')
    try {
      return await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: options.model,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserContent(page, options.interests) },
          ],
        }),
      })
    } catch (e) {
      throw new ExtractionError(`Network error: ${(e as Error).message}. Is Ollama running at ${base}?`)
    }
  }
}

async function _detail(res: Response): Promise<string> {
  try {
    const body = await res.json()
    return body?.error ?? JSON.stringify(body)
  } catch {
    return (await res.text().catch(() => '')) || res.statusText
  }
}
