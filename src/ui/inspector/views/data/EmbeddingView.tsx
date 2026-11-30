import { useMemo, useState } from 'react'
import { DIMENSIONS } from '../../../../sim/dimensions'
import { cosine, dimensionHits, embed, project } from '../../../../sim/embedding'
import { getKnowledgeBase } from '../../../../sim/pipeline'
import type { StageOf } from '../../../../sim/types'
import { MeaningMap, type MapQuery } from '../../../viz/MeaningMap'
import { VectorBars } from '../../../viz/VectorBars'
import type { ViewProps } from '..'
import './data.css'

const EXAMPLES: [string, string][] = [
  ['How many days off do I get?', 'vacation policy'],
  ['Is hotel Wi-Fi safe?', 'VPN on public networks'],
  ['My child has a fever', 'sick note from the doctor'],
]

const VARIANT_COLORS = { query: 'var(--cat-io)', rewrite: 'var(--cat-llm)', hyde: 'var(--cat-model)' }
const VARIANT_LABELS = { query: 'question', rewrite: 'rewrite', hyde: 'HyDE' }

function Hits({ text }: { text: string }) {
  const hits = useMemo(() => {
    const m = new Map<string, { dimId: string; term: string; n: number }>()
    for (const h of dimensionHits(text)) {
      const k = h.dimId + h.term
      m.set(k, { dimId: h.dimId, term: h.term, n: (m.get(k)?.n ?? 0) + 1 })
    }
    return [...m.values()]
  }, [text])
  return (
    <div className="dv-hits">
      {hits.length === 0 && <span className="muted">No lexicon word found, so the vector is all zeros. This toy model only knows handbook topics.</span>}
      {hits.map((h) => {
        const d = DIMENSIONS.find((x) => x.id === h.dimId)
        return (
          <span key={h.dimId + h.term} className="chip dv-hit" style={{ borderLeftColor: d?.color }} title={`"${h.term}" adds to ${d?.label}`}>
            {h.term}{h.n > 1 ? ` ×${h.n}` : ''} → {d?.label}
          </span>
        )
      })}
    </div>
  )
}

export function EmbeddingView({ trace, config }: ViewProps) {
  const emb = trace?.stages.find((s): s is StageOf<'embedding'> => s.id === 'embedding')
  const [text, setText] = useState(emb?.text ?? 'How many vacation days do I get?')
  const [other, setOther] = useState('')
  const [seen, setSeen] = useState(emb?.text)
  // A new question replaces the text box content.
  if (seen !== emb?.text) {
    setSeen(emb?.text)
    if (emb) setText(emb.text)
  }
  const kb = getKnowledgeBase(config.chunking)
  const vec = useMemo(() => embed(text), [text])
  const vec2 = useMemo(() => embed(other), [other])
  const sim = cosine(vec, vec2)

  const queries: MapQuery[] = [
    ...(emb?.variants ?? []).map((v) => ({ id: 'v-' + v.source, label: VARIANT_LABELS[v.source], point: v.point, color: VARIANT_COLORS[v.source] })),
    // Skip the typed star when it is just one of the run's variants (it would sit on top of it).
    ...(emb?.variants.some((v) => v.text === text) ? [] : [{ id: 'typed', label: 'your text', point: project(vec, 'typed' + text), color: 'var(--accent)' }]),
    ...(other.trim() ? [{ id: 'other', label: 'text B', point: project(vec2, 'other' + other), color: 'var(--ok)' }] : []),
  ]
  const simWords = other.trim() ? (sim > 0.8 ? 'very similar meaning' : sim > 0.4 ? 'partly related' : sim > 0 ? 'barely related' : 'unrelated (or no known words)') : ''

  return (
    <div className="dv">
      <div className="dv-callout">
        <b>Toy model.</b> Real embedding models output hundreds or thousands of unnamed dimensions that no one can read. Ours has just {DIMENSIONS.length} named ones, so you can see
        <i> why</i> a text lands where it does. It only knows handbook topics, so general sentences come out empty.
      </div>

      <div className="dv-grid2">
        <div style={{ display: 'grid', gap: 10 }}>
          <div>
            <div className="section-title">Type any text</div>
            <textarea className="dv-textarea" value={text} onChange={(e) => setText(e.target.value)} />
            {emb && <p className="muted" style={{ margin: '4px 0 0', fontSize: 11 }}>Prefilled with the text the pipeline embedded ({VARIANT_LABELS[emb.source]}).</p>}
          </div>
          <div>
            <div className="section-title">Words that fired</div>
            <Hits text={text} />
          </div>
          <div>
            <div className="section-title">Vector</div>
            <VectorBars vector={vec} compare={other.trim() ? vec2 : undefined} compareLabel="text B" />
          </div>
        </div>
        <div>
          <div className="section-title">Where it lands</div>
          <MeaningMap index={kb.index} queries={queries} size={380} />
        </div>
      </div>

      <div className="card dv-pad" style={{ display: 'grid', gap: 10 }}>
        <h4>Compare two texts</h4>
        <textarea className="dv-textarea" style={{ minHeight: 44 }} placeholder="Second text (optional)" value={other} onChange={(e) => setOther(e.target.value)} />
        <div className="dv-examples">
          {EXAMPLES.map(([a, b]) => (
            <button key={a} className="btn" onClick={() => { setText(a); setOther(b) }}>
              "{a}" vs "{b}"
            </button>
          ))}
        </div>
        {other.trim() && (
          <div className="dv-sim">
            <big>{sim.toFixed(2)}</big>
            <span className="muted">cosine similarity: {simWords}</span>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
              1.0 means the vectors point the same way, 0 means they share no dimension. Different words can still score high when they fire the same dimensions. The outlines in the bars above are text B.
            </p>
          </div>
        )}
      </div>

      {emb && (
        <div className="card dv-pad" style={{ display: 'grid', gap: 6 }}>
          <h4>Variants embedded in the last run</h4>
          {emb.variants.map((v) => (
            <div key={v.source}><span className="chip" style={{ color: VARIANT_COLORS[v.source] }}>{VARIANT_LABELS[v.source]}</span> <button className="btn" style={{ padding: '1px 8px' }} onClick={() => setText(v.text)}>edit above</button> {v.text}</div>
          ))}
        </div>
      )}
    </div>
  )
}
