import { DIMENSIONS } from '../../sim/dimensions'
import type { Vector } from '../../sim/types'
import './viz.css'

interface Props {
  vector: Vector
  /** Optional second vector drawn as an outline for comparison. */
  compare?: Vector
  compareLabel?: string
  compact?: boolean
}

/** A vector as a bar chart over the named toy dimensions. */
export function VectorBars({ vector, compare, compareLabel, compact }: Props) {
  return (
    <div className={'vbars' + (compact ? ' compact' : '')}>
      {DIMENSIONS.map((d, i) => (
        <div key={d.id} className="vbar-row" title={`${d.label}: ${vector[i].toFixed(2)}`}>
          <span className="vbar-label">{d.label}</span>
          <span className="vbar-track">
            <span className="vbar-fill" style={{ width: `${vector[i] * 100}%`, background: d.color }} />
            {compare && (
              <span className="vbar-compare" style={{ width: `${compare[i] * 100}%` }} title={`${compareLabel ?? 'compare'}: ${compare[i].toFixed(2)}`} />
            )}
          </span>
          {!compact && <span className="vbar-val">{vector[i] ? vector[i].toFixed(2) : '·'}</span>}
        </div>
      ))}
    </div>
  )
}
