// DESIGN INTENT: These two functions define identity for the whole glossary — normalizeTermKey is a
// term's dedupe key and canonicalizeUrl is a source's. Changing either silently re-partitions existing
// data, so treat them as a stable contract and cover edits with the unit tests.

/** Tracking query params that should never affect a source's canonical identity. */
const _TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^mc_/i,
  /^ref$/i,
  /^ref_/i,
  /^source$/i,
  /^igshid$/i,
]

/**
 * Normalize a term into its stable dedupe key: lowercase, Unicode NFKC, smart quotes folded,
 * surrounding punctuation stripped, internal whitespace collapsed. Internal `. + # / -` survive so
 * `node.js`, `c#`, and `ci/cd` keep their identity.
 */
export function normalizeTermKey(term: string): string {
  return term
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}+#]+$/u, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Canonicalize a URL for source dedupe: drop the hash and tracking params, lowercase the host, sort
 * remaining params, and strip a trailing slash (root `/` kept). Returns the input trimmed if it is
 * not a parseable URL.
 */
export function canonicalizeUrl(input: string): string {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return input.trim()
  }
  url.hash = ''
  url.host = url.host.toLowerCase()
  url.search = _keptParams(url.search).toString()
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '')
  }
  return url.toString()
}

/** Extract the lowercase hostname from a URL, or '' if it is not parseable. */
export function domainFromUrl(input: string): string {
  try {
    return new URL(input).hostname.toLowerCase()
  } catch {
    return ''
  }
}

/** True if `domain` equals or is a subdomain of any entry in `list`. */
export function domainMatches(domain: string, list: string[]): boolean {
  const d = domain.toLowerCase()
  return list.some((entry) => {
    const e = entry.toLowerCase().trim()
    return !!e && (d === e || d.endsWith(`.${e}`))
  })
}

function _keptParams(search: string): URLSearchParams {
  // Use native sort()/forEach() rather than spreading entries(): Firefox content scripts run in a separate
  // compartment where spreading a URLSearchParams iterator throws "entries() is not iterable".
  const params = new URLSearchParams(search)
  params.sort()
  const kept = new URLSearchParams()
  params.forEach((value, key) => {
    if (!_TRACKING_PARAMS.some((re) => re.test(key))) kept.append(key, value)
  })
  return kept
}
