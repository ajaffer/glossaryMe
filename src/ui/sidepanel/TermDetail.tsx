import { useEffect, useState } from 'react'
import { glossary } from '../shared/glossary-client'
import { HeatDot } from '../shared/HeatDot'
import type { MentionView, Term, TermInterest, TermStatus } from '@/domain/models'

interface Props {
  termKey: string
  onChanged: () => void
  onRemoved: () => void
}

export function TermDetail({ termKey, onChanged, onRemoved }: Props) {
  const [term, setTerm] = useState<Term | null>(null)
  const [mentions, setMentions] = useState<MentionView[]>([])
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    void load()
  }, [termKey])

  async function load() {
    const t = await glossary.getTerm(termKey)
    const { mentions } = await glossary.getMentions(termKey)
    setTerm(t)
    setDraft(t.definition)
    setMentions(mentions)
  }

  async function setStatus(status: TermStatus) {
    await glossary.updateTerm({ key: termKey, status })
    await load()
    onChanged()
  }

  async function vote(interest: TermInterest) {
    // Toggle: voting the same way again clears it back to neutral.
    const next = term?.interest === interest ? 'neutral' : interest
    await glossary.updateTerm({ key: termKey, interest: next })
    await load()
    onChanged()
  }

  async function saveDefinition() {
    await glossary.updateTerm({ key: termKey, definition: draft.trim() })
    setEditing(false)
    await load()
    onChanged()
  }

  async function remove() {
    await glossary.removeTerm(termKey)
    onRemoved()
  }

  if (!term) return <p className="muted">Loading…</p>

  return (
    <div className="detail">
      <h2>{term.term}</h2>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="tag">{term.category}</span>
        <span className="tag">Lvl {term.difficulty}/5</span>
        <span className="tag">{term.status}</span>
        <HeatDot lastSeenAt={term.lastSeenAt} withLabel />
        {term.aliases.map((a) => (
          <span key={a} className="tag">
            {a}
          </span>
        ))}
      </div>

      {editing ? (
        <div className="col" style={{ marginTop: 10 }}>
          <textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="row">
            <button className="primary" onClick={saveDefinition}>
              Save
            </button>
            <button className="ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p style={{ marginTop: 10 }}>{term.definition}</p>
      )}

      <div className="row" style={{ marginTop: 10, alignItems: 'center' }}>
        <button className={term.interest === 'up' ? 'primary' : 'ghost'} onClick={() => vote('up')}>
          👍 More like this
        </button>
        <button className={term.interest === 'down' ? 'primary' : 'ghost'} onClick={() => vote('down')}>
          👎 Less of this topic
        </button>
      </div>
      <div className="muted" style={{ fontSize: 11 }}>
        Votes steer future captures toward topics you like.
      </div>

      <div className="row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
        {!editing && <button onClick={() => setEditing(true)}>Edit definition</button>}
        <button onClick={() => setStatus(term.status === 'known' ? 'learning' : 'known')}>
          {term.status === 'known' ? 'Mark learning' : 'Mark known'}
        </button>
        <button onClick={() => setStatus('ignored')}>Ignore</button>
        <button onClick={remove}>Delete</button>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="category-head">Seen in {mentions.length} source(s)</div>
        {mentions.map((m) => (
          <a key={m.id} className="source-link" href={sourceUrl(m)} target="_blank" rel="noreferrer">
            <div className="name">{m.source.title || m.source.domain}</div>
            <div className="def">“{m.contextQuote}”</div>
          </a>
        ))}
      </div>
    </div>
  )
}

/** Build a scroll-to-text URL when the quote is short enough to be a reliable fragment. */
function sourceUrl(m: MentionView): string {
  const quote = m.contextQuote.trim()
  if (quote.length > 0 && quote.length <= 100 && !m.source.url.includes('#')) {
    return `${m.source.url}#:~:text=${encodeURIComponent(quote)}`
  }
  return m.source.url
}
