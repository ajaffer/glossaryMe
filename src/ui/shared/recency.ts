// Pure presentation helper: map a term's last-seen time to a warm→cold heat color and a human label.
// Warm = recently read, cold = read a long time ago.

const DAY = 86_400_000

export interface Recency {
  /** CSS color for the heat dot. */
  color: string
  /** Human label, e.g. 'today', '3 days ago', '2 months ago'. */
  label: string
}

/** Heat + label for a term last seen at `lastSeenAt`, relative to `now`. */
export function recency(lastSeenAt: number, now: number): Recency {
  const ms = Math.max(0, now - lastSeenAt)
  return { color: _color(ms), label: _label(ms) }
}

function _color(ms: number): string {
  const days = ms / DAY
  if (days < 1) return '#ff5630' // hot — today
  if (days < 7) return '#ff8b00' // warm — this week
  if (days < 30) return '#ffc400' // amber — this month
  if (days < 90) return '#4c9aff' // cool — this quarter
  return '#8c9bb5' // cold — older
}

function _label(ms: number): string {
  const days = Math.floor(ms / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  if (days < 365) return `${Math.floor(days / 30)} months ago`
  return `${Math.floor(days / 365)} years ago`
}
