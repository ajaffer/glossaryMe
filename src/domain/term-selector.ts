// DESIGN INTENT: Quality gate that runs after validation and before merge. The model returns more
// candidates than we want to keep; this ranks them by difficulty (then confidence), drops anything
// below the difficulty floor, and keeps only the top few — so each capture adds a handful of the
// hardest/most interesting terms rather than every term on the page. Liked/disliked categories (from the
// user's votes) nudge the ranking so the kept few skew toward topics the user cares about.

import type { Category, ExtractedTerm } from './models'

const _NO_CATEGORIES: Set<Category> = new Set()

export interface SelectionOptions {
  /** Keep at most this many terms. */
  maxTerms: number
  /** Drop terms whose difficulty is below this, 1..5. */
  minDifficulty: number
  /** Categories the user up-voted; terms in these rank higher. */
  likedCategories?: Set<Category>
  /** Categories the user down-voted; terms in these rank lower. */
  dislikedCategories?: Set<Category>
}

/** Rank by preference-adjusted difficulty (then confidence), apply the floor, take the top `maxTerms`. */
export function selectInterestingTerms(terms: ExtractedTerm[], options: SelectionOptions): ExtractedTerm[] {
  const liked = options.likedCategories ?? _NO_CATEGORIES
  const disliked = options.dislikedCategories ?? _NO_CATEGORIES
  return terms
    .filter((t) => t.difficulty >= options.minDifficulty)
    .map((t) => ({ term: t, score: _score(t, liked, disliked) }))
    .sort((a, b) => b.score - a.score || b.term.confidence - a.term.confidence)
    .slice(0, Math.max(0, options.maxTerms))
    .map((x) => x.term)
}

function _score(term: ExtractedTerm, liked: Set<Category>, disliked: Set<Category>): number {
  const adjustment = liked.has(term.category) ? 0.5 : disliked.has(term.category) ? -1 : 0
  return term.difficulty + adjustment
}
