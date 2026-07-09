import type { LlmProvider } from '@/domain/models'
import type { TermExtractor, TermExtractorRegistry } from '@/domain/ports'

/** Resolves an extractor from a fixed per-provider map built at the composition root. */
export class DefaultTermExtractorRegistry implements TermExtractorRegistry {
  constructor(private readonly _byProvider: Record<LlmProvider, TermExtractor>) {}

  get(provider: LlmProvider): TermExtractor {
    return this._byProvider[provider]
  }
}
