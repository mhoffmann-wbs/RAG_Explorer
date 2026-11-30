import { Fragment, useMemo, useState } from 'react'
import { chunkCorpus, chunkDoc, semanticSplit } from '../../../../sim/chunking'
import { CORPUS } from '../../../../sim/corpus'
import type { Chunk, ChunkStrategy, ChunkingConfig } from '../../../../sim/types'
import type { ViewProps } from '..'
import './data.css'

const STRATEGIES: { id: ChunkStrategy; label: string; desc: string }[] = [
  { id: 'fixed', label: 'Fixed size', desc: 'Cut every N characters, even mid-word.' },
  { id: 'sentence', label: 'Sentence', desc: 'Pack whole sentences up to N characters.' },
  { id: 'paragraph', label: 'Paragraph', desc: 'One chunk per paragraph, whatever its length.' },
  { id: 'recursive', label: 'Recursive', desc: 'Try paragraphs, then lines, sentences, words.' },
  { id: 'semantic', label: 'Semantic', desc: 'Split where neighbouring sentences change topic.' },
]

const USES_SIZE: ChunkStrategy[] = ['fixed', 'sentence', 'recursive']

/** Only the fields that matter for the strategy, so unused sliders don't count as "changes". */
function relevant(c: ChunkingConfig) {
  return JSON.stringify([c.strategy, USES_SIZE.includes(c.strategy) ? c.size : 0, c.strategy === 'fixed' ? c.overlap : 0, c.strategy === 'semantic' ? c.semanticThreshold : 0])
}

const isWord = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch)

function stats(chunks: Chunk[]) {
  const lens = chunks.map((c) => c.text.length)
  if (!lens.length) return { n: 0, avg: 0, min: 0, max: 0 }
  return { n: lens.length, avg: Math.round(lens.reduce((a, b) => a + b, 0) / lens.length), min: Math.min(...lens), max: Math.max(...lens) }
}

export function ChunkingView({ trace, config, setConfig }: ViewProps) {
  const [draft, setDraft] = useState<ChunkingConfig>(config.chunking)
  const [seen, setSeen] = useState(config.chunking)
  // If the pipeline's chunking changes elsewhere, follow it.
  if (seen !== config.chunking) {
    setSeen(config.chunking)
    setDraft(config.chunking)
  }
  const [docId, setDocId] = useState(CORPUS[0].id)
  const doc = CORPUS.find((d) => d.id === docId) ?? CORPUS[0]
  const dirty = relevant(draft) !== relevant(config.chunking)
  const patch = (p: Partial<ChunkingConfig>) => setDraft((d) => ({ ...d, ...p }))

  const chunks = useMemo(() => chunkDoc(doc, draft), [doc, draft])
  const corpusStats = useMemo(() => stats(chunkCorpus(CORPUS, draft)), [draft])
  const docStats = stats(chunks)
  const compare = useMemo(
    () => STRATEGIES.map((s) => ({ ...s, ...stats(chunkDoc(doc, { ...draft, strategy: s.id })) })),
    [doc, draft],
  )
  const split = useMemo(() => (draft.strategy === 'semantic' ? semanticSplit(doc.text, draft.semanticThreshold) : null), [doc, draft.strategy, draft.semanticThreshold])

  // Chunk ids only mean something for the chunking the pipeline really used.
  const ctxIds = new Set(!dirty && trace ? trace.stages.flatMap((s) => (s.id === 'prompt' ? s.contextChunks.map((c) => c.id) : [])) : [])

  const segments = useMemo(() => {
    const pts = [...new Set([0, doc.text.length, ...chunks.flatMap((c) => [c.start, c.end])])].sort((a, b) => a - b)
    return pts.slice(0, -1).map((a, i) => {
      const b = pts[i + 1]
      const cover = chunks.filter((c) => c.start <= a && c.end >= b)
      const startsHere = chunks.filter((c) => c.start === a)
      const cut = a > 0 && chunks.some((c) => c.end === a || c.start === a) && isWord(doc.text[a - 1]) && isWord(doc.text[a])
      return { a, b, cover, startsHere, cut }
    })
  }, [doc, chunks])

  const hasOverlap = segments.some((s) => s.cover.length > 1)
  const cuts = segments.filter((s) => s.cut).length

  return (
    <div className="dv">
      <div className="card dv-pad" style={{ display: 'grid', gap: 12 }}>
        <div>
          <div className="section-title">Strategy</div>
          <div className="dv-strategies">
            {STRATEGIES.map((s) => (
              <button key={s.id} className={'btn dv-strategy' + (draft.strategy === s.id ? ' active' : '')} onClick={() => patch({ strategy: s.id })}>
                <b>{s.label}</b>
                <span>{s.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="dv-sliders">
          <Slider label="Chunk size (chars)" min={60} max={600} step={10} value={draft.size} on={USES_SIZE.includes(draft.strategy)} onChange={(v) => patch({ size: v })} />
          <Slider label="Overlap (chars)" min={0} max={150} step={5} value={draft.overlap} on={draft.strategy === 'fixed'} onChange={(v) => patch({ overlap: v })} />
          <Slider label="Similarity threshold" min={0.1} max={0.9} step={0.05} value={draft.semanticThreshold} on={draft.strategy === 'semantic'} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ semanticThreshold: v })} />
        </div>
        <div className="dv-apply">
          <button className="btn primary" disabled={!dirty} onClick={() => setConfig({ ...config, chunking: draft })}>
            Apply to pipeline
          </button>
          {dirty && (
            <button className="btn" onClick={() => setDraft(config.chunking)}>
              Reset draft
            </button>
          )}
          <span className={'dv-status ' + (dirty ? 'dirty' : 'same')}>{dirty ? 'Preview only: differs from the pipeline' : 'Same as the pipeline'}</span>
          <span className="muted" style={{ fontSize: 11 }}>Applying re-runs the pipeline.</span>
        </div>
      </div>

      <div className="dv-stats">
        <Stat v={corpusStats.n} l="chunks, whole corpus" />
        <Stat v={docStats.n} l="chunks in this doc" />
        <Stat v={docStats.avg} l="avg length (chars)" />
        <Stat v={`${docStats.min}–${docStats.max}`} l="min – max length" />
      </div>

      <div className="card dv-pad" style={{ display: 'grid', gap: 10 }}>
        <div className="dv-row" style={{ justifyContent: 'space-between' }}>
          <select className="dv-select" value={docId} onChange={(e) => setDocId(e.target.value)} aria-label="Document">
            {CORPUS.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
          <div className="dv-legend">
            <span><i className="dv-swatch ck c0" />chunk</span>
            <span><i className="dv-swatch ck c1" />next chunk</span>
            {hasOverlap && <span><i className="dv-swatch ck ov" />overlap (in two chunks)</span>}
            <span><span className="ck-cut">✂</span>cut through a word{cuts ? ` (${cuts})` : ''}</span>
            {ctxIds.size > 0 && <span><span className="ck-num ctx">n</span>reached the prompt</span>}
          </div>
        </div>
        <div className="dv-text">
          {segments.map((s) => (
            <Fragment key={s.a}>
              {s.cut && <span className="ck-cut" title="This boundary cuts a word in two">✂</span>}
              {s.startsHere.map((c) => (
                <span key={c.id} className={'ck-num' + (ctxIds.has(c.id) ? ' ctx' : '')} title={ctxIds.has(c.id) ? `${c.id} reached the prompt context` : c.id}>{c.index + 1}</span>
              ))}
              <span
                className={s.cover.length ? 'ck ' + (s.cover.length > 1 ? 'ov c0' : 'c' + (s.cover[0].index % 2)) : 'ck-no'}
              >
                {doc.text.slice(s.a, s.b)}
              </span>
            </Fragment>
          ))}
        </div>
      </div>

      {split && (
        <div className="card dv-pad">
          <h4>Similarity between neighbouring sentences</h4>
          <p className="muted" style={{ margin: '0 0 6px' }}>A chunk ends where the curve dips below the threshold (red dots).</p>
          <Curve sims={split.similarities} breaks={split.breaks} threshold={draft.semanticThreshold} />
        </div>
      )}

      <div className="card dv-pad">
        <h4>Compare strategies on "{doc.title}"</h4>
        <table className="dv-table">
          <thead>
            <tr><th>Strategy</th><th>Chunks</th><th>Avg length</th><th>Min – max</th></tr>
          </thead>
          <tbody>
            {compare.map((s) => (
              <tr key={s.id} className={s.id === draft.strategy ? 'cur' : ''}>
                <td>{s.label}</td><td>{s.n}</td><td>{s.avg}</td><td>{s.min}–{s.max}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 11 }}>Uses the current draft size, overlap and threshold.</p>
      </div>
    </div>
  )
}

function Slider(p: { label: string; min: number; max: number; step: number; value: number; on: boolean; fmt?: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <div className={'dv-slider' + (p.on ? '' : ' off')}>
      <label>
        {p.label}
        <output>{p.on ? (p.fmt ? p.fmt(p.value) : p.value) : 'n/a'}</output>
      </label>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} disabled={!p.on} onChange={(e) => p.onChange(Number(e.target.value))} />
    </div>
  )
}

function Stat({ v, l }: { v: number | string; l: string }) {
  return (
    <div className="card dv-stat">
      <b>{v}</b>
      <span>{l}</span>
    </div>
  )
}

function Curve({ sims, breaks, threshold }: { sims: number[]; breaks: number[]; threshold: number }) {
  const W = 320
  const H = 110
  const L = 22
  const B = 16
  if (sims.length < 2) return <p className="muted">Too few sentences to plot.</p>
  const x = (i: number) => L + (i / (sims.length - 1)) * (W - L - 6)
  const y = (v: number) => 6 + (1 - v) * (H - B - 6)
  return (
    <svg className="dv-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Adjacent sentence similarity">
      <line className="axis" x1={L} y1={y(0)} x2={W - 6} y2={y(0)} />
      <line className="axis" x1={L} y1={y(1)} x2={W - 6} y2={y(1)} />
      <text x={2} y={y(1) + 3}>1.0</text>
      <text x={2} y={y(0) + 3}>0</text>
      <text x={L} y={H - 3}>sentence 1 → 2</text>
      <text x={W - 6} y={H - 3} textAnchor="end">{sims.length} → {sims.length + 1}</text>
      <path className="line" d={sims.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')} />
      {sims.map((v, i) => (!breaks.includes(i) ? <circle key={i} className="pt" cx={x(i)} cy={y(v)} r={2} /> : null))}
      <line className="thr" x1={L} y1={y(threshold)} x2={W - 6} y2={y(threshold)} />
      <text x={W - 6} y={y(threshold) - 3} textAnchor="end">threshold {threshold.toFixed(2)}</text>
      {breaks.map((i) => (
        <circle key={i} className="brk" cx={x(i)} cy={y(sims[i])} r={3.5}>
          <title>Split after sentence {i + 1} (similarity {sims[i].toFixed(2)})</title>
        </circle>
      ))}
    </svg>
  )
}
