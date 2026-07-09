import { useEffect, useMemo, useRef, useState } from 'react'
import { glossary } from '../shared/glossary-client'
import { onGlossaryChanged } from '@/transport/notifications'
import { CATEGORIES, type Category, type Term } from '@/domain/models'
import { HeatDot } from '../shared/HeatDot'
import { TermDetail } from './TermDetail'

type SortMode = 'difficulty' | 'alpha' | 'recent' | 'stale'

export function GlossaryView() {
  const [terms, setTerms] = useState<Term[]>([])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [hideKnown, setHideKnown] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>('difficulty')
  const [collapsed, setCollapsed] = useState<Set<Category>>(new Set())
  const searchRef = useRef(search)
  searchRef.current = search

  async function reload() {
    const { terms } = await glossary.getTerms({ search: searchRef.current.trim() || undefined })
    setTerms(terms)
  }

  useEffect(() => {
    const id = setTimeout(() => void reload(), 150)
    return () => clearTimeout(id)
  }, [search])

  // Live-refresh when a capture or edit lands while the panel is open.
  useEffect(() => onGlossaryChanged(() => void reload()), [])

  const grouped = useMemo(() => {
    const visible = hideKnown ? terms.filter((t) => t.status !== 'known') : terms
    return groupByCategory(visible, sortMode)
  }, [terms, hideKnown, sortMode])

  const activeCategories = CATEGORIES.filter((c) => grouped.get(c)?.length)

  function exitSelection() {
    setSelecting(false)
    setChecked(new Set())
  }

  function toggleChecked(key: string) {
    setChecked((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  function toggleCollapsed(cat: Category) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      next.has(cat) ? next.delete(cat) : next.add(cat)
      return next
    })
  }

  async function deleteSelected() {
    if (checked.size === 0) return
    if (!confirm(`Delete ${checked.size} selected term(s)?`)) return
    await glossary.removeTerms([...checked])
    exitSelection()
    await reload()
  }

  async function deleteAll() {
    if (terms.length === 0) return
    if (!confirm(`Delete ALL ${terms.length} terms? This cannot be undone.`)) return
    await glossary.removeAllTerms()
    exitSelection()
    await reload()
  }

  function onItemClick(key: string) {
    if (selecting) toggleChecked(key)
    else setSelected(key)
  }

  if (selected) {
    return (
      <div className="scroll">
        <button className="ghost" onClick={() => setSelected(null)}>
          ← Back
        </button>
        <TermDetail
          termKey={selected}
          onChanged={reload}
          onRemoved={() => {
            setSelected(null)
            void reload()
          }}
        />
      </div>
    )
  }

  return (
    <>
      <div style={{ padding: '10px 12px 0' }} className="col">
        <input placeholder="Search terms…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <label className="muted" style={{ fontSize: 12 }}>
            <input
              type="checkbox"
              checked={hideKnown}
              onChange={(e) => setHideKnown(e.target.checked)}
              style={{ width: 'auto', marginRight: 6 }}
            />
            Hide known
          </label>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            style={{ width: 'auto' }}
          >
            <option value="difficulty">Hardest first</option>
            <option value="alpha">A–Z</option>
            <option value="recent">Recently seen</option>
            <option value="stale">Oldest seen</option>
          </select>
          <button className="ghost" onClick={() => setCollapsed(new Set(activeCategories))}>
            Collapse all
          </button>
          <button className="ghost" onClick={() => setCollapsed(new Set())}>
            Expand all
          </button>
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {selecting ? (
            <>
              <button onClick={deleteSelected} disabled={checked.size === 0}>
                Delete selected ({checked.size})
              </button>
              <button className="ghost" onClick={exitSelection}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button className="ghost" onClick={() => setSelecting(true)} disabled={terms.length === 0}>
                Select
              </button>
              <button className="ghost" onClick={deleteAll} disabled={terms.length === 0}>
                Delete all
              </button>
            </>
          )}
        </div>
      </div>
      <div className="scroll">
        {terms.length === 0 && <p className="muted">No terms yet. Capture a page to get started.</p>}
        {activeCategories.map((cat) => {
          const group = grouped.get(cat)!
          const isCollapsed = collapsed.has(cat)
          return (
            <div key={cat}>
              <div
                className="category-head"
                style={{ cursor: 'pointer', userSelect: 'none' }}
                onClick={() => toggleCollapsed(cat)}
              >
                {isCollapsed ? '▸' : '▾'} {cat} ({group.length})
              </div>
              {!isCollapsed &&
                group.map((t) => (
                  <div
                    key={t.key}
                    className="term-item"
                    style={selecting && checked.has(t.key) ? { borderColor: 'var(--accent)' } : undefined}
                    onClick={() => onItemClick(t.key)}
                  >
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span className="name">
                        {selecting && (
                          <input
                            type="checkbox"
                            checked={checked.has(t.key)}
                            readOnly
                            style={{ width: 'auto', marginRight: 8 }}
                          />
                        )}
                        <HeatDot lastSeenAt={t.lastSeenAt} />
                        {voteMark(t)}
                        {t.term}
                      </span>
                      <span className="tag">L{t.difficulty}</span>
                    </div>
                    <div className="def">{t.definition}</div>
                  </div>
                ))}
            </div>
          )
        })}
      </div>
    </>
  )
}

function voteMark(t: Term): string {
  if (t.interest === 'up') return '👍 '
  if (t.interest === 'down') return '👎 '
  return ''
}

function groupByCategory(terms: Term[], sortMode: SortMode): Map<Category, Term[]> {
  const map = new Map<Category, Term[]>()
  for (const t of terms) {
    const list = map.get(t.category) ?? []
    list.push(t)
    map.set(t.category, list)
  }
  for (const list of map.values()) list.sort(comparator(sortMode))
  return map
}

function comparator(sortMode: SortMode): (a: Term, b: Term) => number {
  if (sortMode === 'alpha') return (a, b) => a.term.localeCompare(b.term)
  if (sortMode === 'recent') return (a, b) => b.lastSeenAt - a.lastSeenAt || a.term.localeCompare(b.term)
  if (sortMode === 'stale') return (a, b) => a.lastSeenAt - b.lastSeenAt || a.term.localeCompare(b.term)
  return (a, b) => b.difficulty - a.difficulty || a.term.localeCompare(b.term)
}
