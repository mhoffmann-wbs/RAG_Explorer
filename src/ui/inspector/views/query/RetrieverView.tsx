import { getKnowledgeBase } from '../../../../sim/pipeline'
import type { ViewProps } from '..'
import { stage } from '../../../canvas/summary'
import { MeaningMap, type MapQuery } from '../../../viz/MeaningMap'
import { Callout, ChunkPreview, CommitSlider, EmptyState, OffNote, ScoreBar } from './shared'
import { searchLabel } from './util'

export function RetrieverView({ trace, config, setConfig, ask }: ViewProps) {
  const ret = stage(trace, 'retriever')
  const emb = stage(trace, 'embedding')
  if (!trace || !ret || !emb) return <EmptyState component="retriever" ask={ask} text="The retriever compares the embedded query with every chunk and returns the closest ones." />
  if (ret.skipped)
    return (
      <div className="q-view">
        <OffNote title="Retriever is off">
          No chunks are fetched, so the prompt contains no context and the LLM answers from general knowledge only. That is the “hallucination” case: fluent, confident and possibly wrong for this company.
        </OffNote>
      </div>
    )
  const rerankerOn = config.enabled.reranker
  const kb = getKnowledgeBase(config.chunking)
  const q: MapQuery = { id: 'q', label: emb.source === 'hyde' ? 'HyDE' : emb.source === 'rewrite' ? 'rewrite' : 'question', point: emb.point }
  return (
    <div className="q-view">
      <p className="q-note">
        Searching with <b>{searchLabel(emb.source)}</b>: <i>“{emb.text.length > 140 ? emb.text.slice(0, 140) + '…' : emb.text}”</i>
      </p>
      <div className="q-controls">
        <CommitSlider label="Top-k (chunks in the prompt)" value={config.topK} min={1} max={6} onCommit={(topK) => setConfig({ ...config, topK })} />
      </div>
      {rerankerOn ? (
        <Callout>
          <p>The reranker is on: the retriever fetches <b>{ret.fetched}</b> candidates, they all go to the reranker, and only the best {config.topK} reach the prompt.</p>
        </Callout>
      ) : (
        <Callout>
          <p>The top {config.topK} chunks go straight into the prompt.</p>
        </Callout>
      )}
      <div className="q-view" style={{ gap: 6 }}>
        {ret.results.map((r) => {
          const inCtx = rerankerOn || r.rank <= config.topK
          return (
            <div key={r.chunk.id} className="q-rank">
              <span className="q-rank-n">{r.rank}</span>
              <div className={'q-chunk ' + (inCtx ? 'in' : 'out')} style={{ padding: 0 }}>
                <ChunkPreview
                  id={r.chunk.id}
                  title={r.chunk.docTitle}
                  text={r.chunk.text}
                  score={
                    <>
                      <ScoreBar score={r.score} />
                      <span className={'q-tag' + (inCtx ? ' ok' : '')}>{rerankerOn ? 'to reranker' : inCtx ? 'in prompt' : 'cut'}</span>
                    </>
                  }
                />
              </div>
            </div>
          )
        })}
      </div>
      <p className="section-title">Meaning map</p>
      <MeaningMap index={kb.index} queries={[q]} highlight={ret.results.map((r) => r.chunk.id)} linkFrom="q" size={400} />
      <p className="q-note muted">Score = cosine similarity between the query vector and the chunk vector (0 = unrelated, 1 = same direction).</p>
    </div>
  )
}
