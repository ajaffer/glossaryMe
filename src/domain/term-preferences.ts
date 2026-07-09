// DESIGN INTENT: The personalization loop, with no model training. Up/down votes on terms are aggregated
// into a lightweight preference profile that (1) becomes a short hint injected into the extraction prompt
// and (2) biases the ranker toward liked categories and away from disliked ones. A down-vote only steers
// FUTURE captures — it never hides the voted term (that's the user's explicit choice).

import type { Category, Term } from './models'

const MAX_LIKED_TERMS = 8

export interface Preferences {
  /** Short natural-language hint for the extraction prompt; '' when there are no votes. */
  hint: string
  likedCategories: Set<Category>
  dislikedCategories: Set<Category>
}

/** Derive the preference profile from the user's voted terms. */
export function computePreferences(terms: Term[]): Preferences {
  const liked = terms.filter((t) => t.interest === 'up')
  const disliked = terms.filter((t) => t.interest === 'down')
  const likedCategories = new Set(liked.map((t) => t.category))
  // A category the user also likes overall is not treated as disliked.
  const dislikedCategories = new Set(disliked.map((t) => t.category).filter((c) => !likedCategories.has(c)))
  return {
    hint: _buildHint(liked, likedCategories, dislikedCategories),
    likedCategories,
    dislikedCategories,
  }
}

function _buildHint(
  liked: Term[],
  likedCategories: Set<Category>,
  dislikedCategories: Set<Category>,
): string {
  if (liked.length === 0 && dislikedCategories.size === 0) return ''
  const parts: string[] = []
  const likedTerms = liked.slice(0, MAX_LIKED_TERMS).map((t) => t.term)
  const likes = [...likedTerms, ...[...likedCategories].map((c) => `${c} topics`)]
  if (likes.length) parts.push(`especially interested in: ${likes.join(', ')}`)
  if (dislikedCategories.size) parts.push(`less interested in: ${[...dislikedCategories].join(', ')}`)
  return `The user's interests (prioritize accordingly, but still include genuinely important terms) — ${parts.join('; ')}.`
}
