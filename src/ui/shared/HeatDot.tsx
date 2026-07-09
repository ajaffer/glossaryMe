import { recency } from './recency'

interface Props {
  lastSeenAt: number
  /** Show the label text next to the dot (used in the term detail). */
  withLabel?: boolean
}

/** A warm→cold dot indicating how recently a term was read; hover shows the exact age. */
export function HeatDot({ lastSeenAt, withLabel }: Props) {
  const { color, label } = recency(lastSeenAt, Date.now())
  return (
    <span title={`Last seen ${label}`} className="muted" style={{ fontSize: 12 }}>
      <span
        aria-hidden
        style={{
          display: 'inline-block',
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: color,
          marginRight: withLabel ? 6 : 6,
          verticalAlign: 'middle',
        }}
      />
      {withLabel && `seen ${label}`}
    </span>
  )
}
