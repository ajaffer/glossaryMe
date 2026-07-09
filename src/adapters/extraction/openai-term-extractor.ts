// DESIGN INTENT: The browser-direct OpenAI call lives behind the same TermExtractor port as Anthropic,
// using the shared extraction prompt + parser so output is identical across providers. JSON mode
// (response_format: json_object) forces well-formed JSON; a single retry covers a transient bad shape.

import { ExtractionError } from '@/domain/errors'
import type { ExtractedPage, RawExtractedTerm } from '@/domain/models'
import type { ExtractionOptions, TermExtractor } from '@/domain/ports'
import { buildUserContent, SYSTEM_PROMPT } from './extraction-prompt'
import { parseTermsResponse } from './llm-response-parser'

const API_URL = 'https://api.openai.com/v1/chat/completions'
const MAX_TOKENS = 4096

/** TermExtractor backed by the OpenAI Chat Completions API, called directly from the extension. */
export class OpenAiTermExtractor implements TermExtractor {
  async extract(page: ExtractedPage, options: ExtractionOptions): Promise<RawExtractedTerm[]> {
    if (!options.apiKey) throw new ExtractionError('Missing OpenAI API key')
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
      throw new ExtractionError(`OpenAI API error (${res.status}): ${await _detail(res)}`, res.status)
    const data = await res.json()
    const text = data?.choices?.[0]?.message?.content
    if (!text) throw new ExtractionError('Empty response from model')
    return text
  }

  private async _fetch(page: ExtractedPage, options: ExtractionOptions): Promise<Response> {
    try {
      return await fetch(API_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model: options.model,
          max_tokens: MAX_TOKENS,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserContent(page, options.interests) },
          ],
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
