import { useMemo } from 'react'
import { getKnowledgeBase } from '../../../../sim/pipeline'
import { rerank, retrieve } from '../../../../sim/retrieval'
import type { RerankedChunk } from '../../../../sim/types'
import type { ViewProps } from '..'
import { stage } from '../../../canvas/summary'
import { Callout, CommitSlider, EmptyState, OffNote } from './shared'

const ROW = 52 // px, keep in sync with .q-rr-row height

export function RerankerView({ trace, config, setConfig, ask }: ViewProps) {
  const rer = stage(trace, 'reranker')
  const emb = stage(trace, 'embedding')
  const rw = stage(trace, 'rewrite')
  const on = config.enabled.reranker && !!rer && !rer.skipped
  const retrieverOn = config.enabled.retriever
  const query = rw && !rw.skipped ? rw.output : (trace?.question ?? '')

  // When the reranker is off, compute what it WOULD do locally.
  const preview = useMemo(() => {
    if (!trace || !emb || on || !retrieverOn) return null
    const kb = getKnowledgeBase(config.chunking)
    const cands = retrieve(kb.index, emb.vector, Math.max(config.rerankCandidates, config.topK))
    return rerank(query, cands, kb.idf)
  }, [trace, emb, on, retrieverOn, config.chunking, config.rerankCandidates, config.topK, query])

  if (!trace || !rer) return <EmptyState component="reranker" ask={ask} text="The reranker re-reads the retriever’s candidates together with the question and reorders them." />

  const results: RerankedChunk[] | null = on ? rer.results : preview
  const kept = on ? rer.kept : config.topK
  return (
    <div className="q-view">
      {!on && (
        <OffNote title="Reranker is off">
          {retrieverOn
            ? 'The retriever’s top-k goes straight into the prompt, in the retriever’s order. Below is a preview of what the reranker would do.'
            : 'The retriever is off, so there are no candidates to rerank.'}
        </OffNote>
      )}
      <div className="q-controls">
        <CommitSlider label="Candidates fetched by the retriever" value={config.rerankCandidates} min={3} max={15} onCommit={(rerankCandidates) => setConfig({ ...config, rerankCandidates })} />
      </div>
      {results && (
        <>
          <div>
            {!on && <span className="q-preview-tag">PREVIEW (reranker off)</span>}
            <p className="q-note muted">Reranking uses the {rw && !rw.skipped ? 'rewritten ' : ''}question: “{query}”</p>
          </div>
          <BeforeAfter results={results} kept={Math.min(kept, results.length)} />
          <p className="q-cutlabel">Dashed line: the top {Math.min(kept, results.length)} survive into the prompt{on ? '' : ' (if the reranker were on)'}.</p>
        </>
      )}
      <Callout>
        <p><b>Bi-encoder (retriever):</b> question and chunks are embedded separately. Chunk vectors are precomputed, so searching is fast, but the model never sees the question and the chunk together.</p>
        <p><b>Cross-encoder (reranker):</b> reads the question and one chunk together, so it can see that a chunk really contains what was asked. It is slower and more precise, so it only looks at the few candidates the retriever found.</p>
      </Callout>
    </div>
  )
}

function BeforeAfter({ results, kept }: { results: RerankedChunk[]; kept: number }) {
  const before = [...results].sort((a, b) => a.previousRank - b.previousRank)
  const n = results.length
  const afterRank = new Map(results.map((r) => [r.chunk.id, r.rank]))
  return (
    <div>
      <div className="q-rr">
        <div className="q-rr-head">Retriever order</div>
        <div />
        <div className="q-rr-head">Reranker order</div>
      </div>
      <div className="q-rr">
        <div className="q-rr-col">
          {before.map((r) => (
            <div key={r.chunk.id} className="q-rr-row">
              <div className="q-rr-top">
                <span className="n">{r.previousRank}</span>
                <span className="id">{r.chunk.id}</span>
                <span className="muted mv">{r.retrieverScore.toFixed(2)}</span>
              </div>
              <div className="snip">{r.chunk.text}</div>
            </div>
          ))}
        </div>
        <svg className="q-rr-lines" viewBox={`0 0 100 ${n * ROW}`} preserveAspectRatio="none" style={{ height: n * ROW }}>
          {before.map((r) => {
            const to = afterRank.get(r.chunk.id)!
            const cls = to < r.previousRank ? 'up' : to > r.previousRank ? 'down' : 'same'
            return <line key={r.chunk.id} className={cls} x1={0} y1={(r.previousRank - 0.5) * ROW} x2={100} y2={(to - 0.5) * ROW} />
          })}
        </svg>
        <div className="q-rr-col">
          {results.map((r) => {
            const d = r.previousRank - r.rank
            return (
              <div key={r.chunk.id} className={'q-rr-row' + (r.rank === kept ? ' cut' : '') + (r.rank > kept ? ' dropped' : '')}>
                <div className="q-rr-top">
                  <span className="n">{r.rank}</span>
                  <span className="id">{r.chunk.id}</span>
                  {d !== 0 && <span className={'mv ' + (d > 0 ? 'up' : 'down')}>{d > 0 ? `▲${d}` : `▼${-d}`}</span>}
                  <span className="muted mv" style={d === 0 ? undefined : { marginLeft: 4 }}>{r.score.toFixed(2)}</span>
                </div>
                <div className="snip">{r.chunk.text}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
