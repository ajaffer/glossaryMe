/** Generate a unique id with an optional prefix (e.g. `src`, `men`, `cap`). */
export function uid(prefix = ''): string {
  const rand = crypto.randomUUID()
  return prefix ? `${prefix}_${rand}` : rand
}
