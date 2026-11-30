import { useState } from 'react'
import { getKnowledgeBase } from '../../../../sim/pipeline'
import type { StageOf } from '../../../../sim/types'
import { MeaningMap, type MapQuery } from '../../../viz/MeaningMap'
import { VectorBars } from '../../../viz/VectorBars'
import type { ViewProps } from '..'
import './data.css'

const COLORS = { query: 'var(--cat-io)', rewrite: 'var(--cat-llm)', hyde: 'var(--cat-model)' }
const LABELS = { query: 'question', rewrite: 'rewrite', hyde: 'HyDE' }

export function IndexView({ trace, config }: ViewProps) {
  const kb = getKnowledgeBase(config.chunking)
  const [sel, setSel] = useState<string | null>(null)
  const emb = trace?.stages.find((s): s is StageOf<'embedding'> => s.id === 'embedding')
  const ret = trace?.stages.find((s): s is StageOf<'retriever'> => s.id === 'retriever')
  const results = ret && !ret.skipped ? ret.results.filter((r) => kb.index.some((ic) => ic.chunk.id === r.chunk.id)) : []
  const queries: MapQuery[] = (emb?.variants ?? []).map((v) => ({ id: v.source, label: LABELS[v.source], point: v.point, color: COLORS[v.source] }))
  const selected = kb.index.find((ic) => ic.chunk.id === sel)

  return (
    <div className="dv">
      <div className="dv-note">
        The index is just a list of (chunk, vector) pairs: {kb.index.length} chunks here. Retrieval means finding the dots closest to the question star.
        {!trace && ' Ask a question to see where it lands.'}
      </div>
      <div className="dv-grid2">
        <MeaningMap index={kb.index} queries={queries} highlight={results.map((r) => r.chunk.id)} linkFrom={emb?.source} selectedChunk={sel} onSelectChunk={setSel} size={560} />
        <div style={{ display: 'grid', gap: 12 }}>
          {results.length > 0 && (
            <div>
              <div className="section-title">Retrieved (closest first)</div>
              <div className="dv-results">
                {results.map((r) => (
                  <button key={r.chunk.id} className={'btn dv-result' + (r.chunk.id === sel ? ' active' : '')} onClick={() => setSel(r.chunk.id)}>
                    <b>#{r.rank}</b> <span>{r.chunk.id}</span> <span className="sc">{r.score.toFixed(2)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="card dv-pad" style={{ display: 'grid', gap: 8 }}>
            {selected ? (
              <>
                <h4>{selected.chunk.id} <span className="muted" style={{ fontWeight: 400 }}>{selected.chunk.docTitle}</span></h4>
                <div className="dv-chunktext">{selected.chunk.text}</div>
                <VectorBars vector={selected.vector} />
              </>
            ) : (
              <span className="muted">Click a dot on the map to see its chunk and vector.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
