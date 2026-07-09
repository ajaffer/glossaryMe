import { CATEGORIES, type Category, type Mention, type Source, type Term } from './models'

/**
 * Render the glossary as Markdown grouped by category, alphabetized within each group, with up to ten
 * source links per term. Ignored terms are omitted. `now` is the export timestamp.
 */
export function buildMarkdown(terms: Term[], sources: Source[], mentions: Mention[], now: number): string {
  const sourceById = new Map(sources.map((s) => [s.id, s]))
  const mentionsByTerm = _groupMentions(mentions)
  const visible = terms.filter((t) => t.status !== 'ignored')
  const byCategory = _groupByCategory(visible)

  const lines: string[] = [
    '# GlossaryMe',
    '',
    `_Exported ${new Date(now).toISOString()} — ${visible.length} terms_`,
    '',
  ]
  for (const category of CATEGORIES) {
    const group = byCategory.get(category)
    if (!group?.length) continue
    lines.push(`## ${category}`, '')
    for (const t of group.sort((a, b) => a.term.localeCompare(b.term))) {
      _appendTerm(lines, t, mentionsByTerm.get(t.key) ?? [], sourceById)
    }
  }
  return lines.join('\n')
}

function _appendTerm(
  lines: string[],
  term: Term,
  mentions: Mention[],
  sourceById: Map<string, Source>,
): void {
  lines.push(`### ${term.term}`)
  if (term.aliases.length) lines.push(`*Also: ${term.aliases.join(', ')}*`)
  lines.push('', term.definition, '')
  const links = mentions
    .slice(0, 10)
    .map((m) => sourceById.get(m.sourceId))
    .filter((s): s is Source => !!s)
  if (!links.length) return
  lines.push('**Sources:**')
  for (const s of links) lines.push(`- [${s.title || s.url}](${s.url})`)
  lines.push('')
}

function _groupMentions(mentions: Mention[]): Map<string, Mention[]> {
  const map = new Map<string, Mention[]>()
  for (const m of mentions) {
    const list = map.get(m.termKey) ?? []
    list.push(m)
    map.set(m.termKey, list)
  }
  return map
}

function _groupByCategory(terms: Term[]): Map<Category, Term[]> {
  const map = new Map<Category, Term[]>()
  for (const t of terms) {
    const list = map.get(t.category) ?? []
    list.push(t)
    map.set(t.category, list)
  }
  return map
}
