// DESIGN INTENT: The browser-direct Anthropic call lives behind the TermExtractor port so the domain
// never imports fetch or knows about API shapes. It retries once on malformed JSON (a transient model
// hiccup) but surfaces auth/network failures as ExtractionError for the capture service to record.

import { ExtractionError } from '@/domain/errors'
import type { ExtractedPage, RawExtractedTerm } from '@/domain/models'
import type { ExtractionOptions, TermExtractor } from '@/domain/ports'
import { buildUserContent, SYSTEM_PROMPT } from './extraction-prompt'
import { parseTermsResponse } from './llm-response-parser'

const API_URL = 'https://api.anthropic.com/v1/messages'
const API_VERSION = '2023-06-01'
const MAX_TOKENS = 4096

/** TermExtractor backed by the Anthropic Messages API, called directly from the extension. */
export class AnthropicTermExtractor implements TermExtractor {
  async extract(page: ExtractedPage, options: ExtractionOptions): Promise<RawExtractedTerm[]> {
    if (!options.apiKey) throw new ExtractionError('Missing Anthropic API key')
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
      throw new ExtractionError(`Anthropic API error (${res.status}): ${await _detail(res)}`, res.status)
    const data = await res.json()
    const text = (data?.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('\n')
    if (!text) throw new ExtractionError('Empty response from model')
    return text
  }

  private async _fetch(page: ExtractedPage, options: ExtractionOptions): Promise<Response> {
    try {
      return await fetch(API_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': options.apiKey,
          'anthropic-version': API_VERSION,
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: options.model,
          max_tokens: MAX_TOKENS,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: buildUserContent(page, options.interests) }],
        }),
      })
    } catch (e) {
      throw new ExtractionError(`Network error: ${(e as Error).message}`)
    }
  }
}

async function _detail(res: Response): Promise<string> {
  try {
    const body = await res.json()
    return body?.error?.message ?? JSON.stringify(body)
  } catch {
    return (await res.text().catch(() => '')) || res.statusText
  }
}
