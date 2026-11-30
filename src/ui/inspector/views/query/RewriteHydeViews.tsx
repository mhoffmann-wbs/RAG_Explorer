import { useMemo } from 'react'
import { embed, project } from '../../../../sim/embedding'
import { getKnowledgeBase } from '../../../../sim/pipeline'
import { retrieve } from '../../../../sim/retrieval'
import type { ViewProps } from '..'
import { stage } from '../../../canvas/summary'
import { MeaningMap, type MapQuery } from '../../../viz/MeaningMap'
import { Arrow, Callout, EmptyState, IoCard, OffNote } from './shared'

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Wrap words that do not occur in `before` in a highlight. */
function DiffText({ before, after }: { before: string; after: string }) {
  const seen = new Set(before.split(/\s+/).map(norm))
  return (
    <>
      {after.split(/(\s+)/).map((tok, i) => (tok.trim() && !seen.has(norm(tok)) ? <mark key={i} className="q-add">{tok}</mark> : tok))}
    </>
  )
}

function pointOf(text: string, source: string) {
  return project(embed(text), source + text)
}

export function RewriteView({ trace, config, ask }: ViewProps) {
  const rw = stage(trace, 'rewrite')
  const kb = getKnowledgeBase(config.chunking)
  const emb = stage(trace, 'embedding')
  const queries = useMemo<MapQuery[]>(() => {
    if (!rw || rw.skipped) return []
    const q: MapQuery[] = [{ id: 'q', label: 'before', point: emb?.variants.find((v) => v.source === 'query')?.point ?? pointOf(rw.input, 'query'), color: 'var(--text-3)' }]
    if (rw.output !== rw.input) q.push({ id: 'r', label: 'after', point: emb?.variants.find((v) => v.source === 'rewrite')?.point ?? pointOf(rw.output, 'rewrite'), color: 'var(--cat-llm)' })
    return q
  }, [rw, emb])
  if (!trace || !rw)
    return <EmptyState component="rewrite" ask={ask} text="Query rewriting turns a follow-up question into a standalone one, using the chat history." />
  if (rw.skipped)
    return (
      <div className="q-view">
        <OffNote title={config.enabled.rewrite ? 'Rewrite did not run' : 'Query rewrite is off'}>
          {config.enabled.rewrite
            ? 'It needs the retriever: without retrieval there is no search to improve.'
            : 'The retriever searches with the raw question exactly as typed. A follow-up like “And what about part-timers?” then lands near whatever chunk mentions those words.'}
        </OffNote>
        <IoCard label="Question used for search">{rw.input}</IoCard>
      </div>
    )
  const changed = rw.output !== rw.input
  return (
    <div className="q-view">
      <div className="q-flow">
        <IoCard label="Before: question as typed" tone="before">{rw.input}</IoCard>
        <Arrow />
        <IoCard label={changed ? 'After: standalone query' : 'After: unchanged'} tone="after">
          <DiffText before={rw.input} after={rw.output} />
        </IoCard>
      </div>
      <p className="q-note muted">{rw.note}</p>
      {changed && <p className="q-note"><mark className="q-add">Green words</mark> were added by the rewriter{rw.usedHistory ? ', using the chat history' : ''}.</p>}
      <p className="section-title">Where both texts land on the meaning map</p>
      <MeaningMap index={kb.index} queries={queries} highlight={stage(trace, 'retriever')?.results.map((r) => r.chunk.id)} linkFrom={changed ? 'r' : 'q'} size={400} />
      <p className="q-note muted">{changed ? 'The rewrite moves the query towards the topic cluster the answer lives in.' : 'Both texts are the same, so there is one star.'}</p>
    </div>
  )
}

export function HydeView({ trace, config, ask }: ViewProps) {
  const hy = stage(trace, 'hyde')
  const emb = stage(trace, 'embedding')
  const kb = getKnowledgeBase(config.chunking)
  const data = useMemo(() => {
    if (!hy || hy.skipped) return null
    const qv = embed(hy.input)
    const hv = embed(hy.output)
    return {
      withQ: retrieve(kb.index, qv, 3),
      withH: retrieve(kb.index, hv, 3),
      qPoint: emb?.variants.find((v) => v.text === hy.input)?.point ?? pointOf(hy.input, 'query'),
      hPoint: emb?.variants.find((v) => v.source === 'hyde')?.point ?? pointOf(hy.output, 'hyde'),
    }
  }, [hy, emb, kb])
  if (!trace || !hy) return <EmptyState component="hyde" ask={ask} text="HyDE (hypothetical document embeddings) searches with a fake answer instead of the question." />
  if (!data)
    return (
      <div className="q-view">
        <OffNote title={config.enabled.hyde ? 'HyDE did not run' : 'HyDE is off'}>
          {config.enabled.hyde
            ? 'It needs the retriever.'
            : 'The retriever searches with the question itself (or its rewrite). If the question uses everyday words that the handbook never uses, the right chunk can be missed.'}
        </OffNote>
        <IoCard label="Search text">{hy.input}</IoCard>
      </div>
    )
  const qIds = new Set(data.withQ.map((r) => r.chunk.id))
  const queries: MapQuery[] = [
    { id: 'q', label: 'question', point: data.qPoint, color: 'var(--text-3)' },
    { id: 'h', label: 'HyDE', point: data.hPoint, color: 'var(--cat-llm)' },
  ]
  return (
    <div className="q-view">
      <div className="q-flow">
        <IoCard label="Question" tone="before">{hy.input}</IoCard>
        <Arrow />
        <IoCard label="Hypothetical answer (written by an LLM, may be wrong)" tone="after">{hy.output}</IoCard>
      </div>
      <Callout>
        <p>The fake answer doesn’t need correct facts, it just has to <i>look like</i> the real answer. Answers are written in “handbook language”, so their embedding sits close to the real handbook chunks.</p>
      </Callout>
      <p className="section-title">Meaning map: both texts and the chunks found with the HyDE text</p>
      <MeaningMap index={kb.index} queries={queries} highlight={data.withH.map((r) => r.chunk.id)} linkFrom="h" size={400} />
      <p className="section-title">Top 3 chunks, by search text</p>
      <table className="q-table">
        <thead>
          <tr><th>#</th><th>Search with the question</th><th>Search with the HyDE text</th></tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((i) => {
            const a = data.withQ[i]
            const b = data.withH[i]
            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{a && <><code>{a.chunk.id}</code> <span className="muted">{a.score.toFixed(2)}</span><br />{a.chunk.text.slice(0, 70)}…</>}</td>
                <td className={b && !qIds.has(b.chunk.id) ? 'new' : ''}>{b && <><code>{b.chunk.id}</code> <span className="muted">{b.score.toFixed(2)}</span><br />{b.chunk.text.slice(0, 70)}…</>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="q-note muted">Green cells are chunks that only the HyDE search found.</p>
    </div>
  )
}
