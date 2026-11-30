import { useState } from 'react'
import { DIMENSIONS, DIM_ANGLES } from '../../sim/dimensions'
import { project } from '../../sim/embedding'
import type { IndexedChunk } from '../../sim/retrieval'
import type { Point2D } from '../../sim/types'
import './viz.css'

export interface MapQuery {
  id: string
  label: string
  point: Point2D
  /** CSS colour; defaults to the accent colour. */
  color?: string
}

interface Props {
  index: IndexedChunk[]
  /** Query-like points (question, rewrite, HyDE answer…) drawn as stars. */
  queries?: MapQuery[]
  /** Chunk ids to highlight, e.g. retrieved results. Lines are drawn from `linkFrom` to them. */
  highlight?: string[]
  linkFrom?: string // id of the query to draw lines from
  selectedChunk?: string | null
  onSelectChunk?: (id: string) => void
  size?: number
}

const R = 1.12 // map radius in projection units (points live in [-1, 1])

/**
 * The 2D "meaning map": each named dimension has a direction on the circle; texts are
 * pulled towards the dimensions they score on. Chunks are dots coloured by their strongest dimension.
 */
export function MeaningMap({ index, queries = [], highlight = [], linkFrom, selectedChunk, onSelectChunk, size = 360 }: Props) {
  const [hover, setHover] = useState<string | null>(null)
  const pts = index.map((ic) => ({ ic, p: project(ic.vector, ic.chunk.id), dim: strongest(ic.vector) }))
  const from = queries.find((q) => q.id === linkFrom)
  const hi = new Set(highlight)
  const hovered = pts.find((p) => p.ic.chunk.id === hover)

  return (
    <div className="mmap" style={{ maxWidth: size }}>
      <svg viewBox={`${-R - 0.32} ${-R - 0.2} ${2 * R + 0.64} ${2 * R + 0.4}`} className="mmap-svg">
        <circle r={R} className="mmap-ring" />
        <circle r={R / 2} className="mmap-ring inner" />
        {DIMENSIONS.map((d, i) => {
          const a = DIM_ANGLES[i]
          const lx = Math.cos(a) * (R + 0.13)
          const ly = Math.sin(a) * (R + 0.1)
          return (
            <g key={d.id}>
              <line x1={0} y1={0} x2={Math.cos(a) * R} y2={Math.sin(a) * R} className="mmap-axis" />
              <text x={lx} y={ly} className="mmap-dim" fill={d.color} textAnchor={Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end'} dominantBaseline="middle">
                {d.label}
              </text>
            </g>
          )
        })}

        {from &&
          pts
            .filter((p) => hi.has(p.ic.chunk.id))
            .map((p) => (
              <line key={'l' + p.ic.chunk.id} x1={from.point.x} y1={from.point.y} x2={p.p.x} y2={p.p.y} className="mmap-link" stroke={from.color ?? 'var(--accent)'} />
            ))}

        {pts.map(({ ic, p, dim }) => {
          const id = ic.chunk.id
          const isHi = hi.has(id)
          return (
            <circle
              key={id}
              cx={p.x}
              cy={p.y}
              r={isHi || id === selectedChunk ? 0.045 : 0.032}
              fill={dim ? dim.color : 'var(--text-3)'}
              className={'mmap-dot' + (isHi ? ' hi' : '') + (highlight.length && !isHi ? ' faded' : '') + (id === selectedChunk ? ' selected' : '')}
              onMouseEnter={() => setHover(id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelectChunk?.(id)}
            />
          )
        })}

        {queries.map((q) => (
          <g key={q.id} transform={`translate(${q.point.x},${q.point.y})`} className="mmap-query">
            <path d={star(0.07)} fill={q.color ?? 'var(--accent)'} />
            <text y={-0.09} className="mmap-qlabel" fill={q.color ?? 'var(--accent)'}>
              {q.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="mmap-tip">{hovered ? <><b>{hovered.ic.chunk.id}</b> {hovered.ic.chunk.text.slice(0, 110)}…</> : 'Hover a dot to see its chunk.'}</div>
    </div>
  )
}

function strongest(v: number[]) {
  let best = -1
  let bi = -1
  v.forEach((x, i) => {
    if (x > best) {
      best = x
      bi = i
    }
  })
  return best > 0 ? DIMENSIONS[bi] : null
}

function star(r: number) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.45
    pts.push(`${Math.cos(a) * rr},${Math.sin(a) * rr}`)
  }
  return 'M' + pts.join(' L') + ' Z'
}
