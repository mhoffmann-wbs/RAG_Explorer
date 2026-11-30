import { PRESETS } from '../../sim/presets'
import type { ChunkStrategy, PipelineConfig, ToggleableId, Trace } from '../../sim/types'
import { stage, verdictLabel } from '../canvas/summary'
import './compare.css'

interface Props {
  configA: PipelineConfig
  configB: PipelineConfig
  traceA: Trace | null
  traceB: Trace | null
  setConfig: (c: PipelineConfig, side: 'A' | 'B') => void
  ask: (q: string) => void
  onClose: () => void
}

const TOGGLES: { id: ToggleableId; label: string }[] = [
  { id: 'memory', label: 'Memory' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'hyde', label: 'HyDE' },
  { id: 'retriever', label: 'Retriever' },
  { id: 'reranker', label: 'Reranker' },
]

const STRATEGIES: ChunkStrategy[] = ['fixed', 'sentence', 'paragraph', 'recursive', 'semantic']

/** A/B mode: the same question through two pipeline configs, side by side. */
export function ComparePanel({ configA, configB, traceA, traceB, setConfig, ask, onClose }: Props) {
  const idsA = contextIds(traceA)
  const idsB = contextIds(traceB)
  return (
    <div className="compare">
      <header className="cmp-head">
        <div>
          <p className="section-title">A/B compare</p>
          <p className="muted">Same question, two pipelines. The flow chart above shows pipeline A.</p>
        </div>
        <button className="btn" onClick={onClose}>
          Exit compare
        </button>
      </header>

      <div className="cmp-presets">
        {PRESETS.map((p) => (
          <button key={p.id} className={'preset' + (traceA?.presetId === p.id ? ' current' : '')} onClick={() => ask(p.question)}>
            <span className="preset-q">{p.question}</span>
          </button>
        ))}
      </div>
      {traceA && <p className="cmp-question">“{traceA.question}”</p>}

      <div className="cmp-cols">
        <Column side="A" config={configA} trace={traceA} other={idsB} setConfig={(c) => setConfig(c, 'A')} />
        <Column side="B" config={configB} trace={traceB} other={idsA} setConfig={(c) => setConfig(c, 'B')} />
      </div>
    </div>
  )
}

function contextIds(t: Trace | null): Set<string> {
  return new Set(stage(t, 'prompt')?.contextChunks.map((c) => c.id) ?? [])
}

interface ColumnProps {
  side: 'A' | 'B'
  config: PipelineConfig
  trace: Trace | null
  other: Set<string>
  setConfig: (c: PipelineConfig) => void
}

function Column({ side, config, trace, other, setConfig }: ColumnProps) {
  const ctx = stage(trace, 'prompt')?.contextChunks ?? []
  const set = (patch: Partial<PipelineConfig>) => setConfig({ ...config, ...patch })
  return (
    <section className={`cmp-col side-${side}`}>
      <h3>Pipeline {side}</h3>
      <div className="cmp-toggles">
        {TOGGLES.map((t) => (
          <button
            key={t.id}
            className={'cmp-toggle' + (config.enabled[t.id] ? ' on' : '')}
            onClick={() => set({ enabled: { ...config.enabled, [t.id]: !config.enabled[t.id] } })}
            aria-pressed={config.enabled[t.id]}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="cmp-knobs">
        <label>
          Chunking
          <select value={config.chunking.strategy} onChange={(e) => set({ chunking: { ...config.chunking, strategy: e.target.value as ChunkStrategy } })}>
            {STRATEGIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Size
          <select value={config.chunking.size} onChange={(e) => set({ chunking: { ...config.chunking, size: Number(e.target.value) } })}>
            {[100, 150, 200, 300, 400, 600].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Top-k
          <select value={config.topK} onChange={(e) => set({ topK: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      {!trace ? (
        <p className="muted">Ask a question to compare.</p>
      ) : (
        <>
          <p className="section-title">Context sent to the LLM</p>
          {ctx.length === 0 ? (
            <p className="muted">{config.enabled.retriever ? 'No chunks.' : 'No retrieval: the LLM gets no context.'}</p>
          ) : (
            <ol className="cmp-chunks">
              {ctx.map((c) => (
                <li key={c.id} className={other.has(c.id) ? '' : 'unique'} title={c.text}>
                  <span className="cmp-id">{c.id}</span>
                  <span className="cmp-text">{c.text}</span>
                  {!other.has(c.id) && <span className="cmp-only">only {side}</span>}
                </li>
              ))}
            </ol>
          )}
          <p className="section-title">Answer</p>
          <div className="cmp-answer" data-verdict={trace.answer.verdict}>
            <span className={`verdict v-${trace.answer.verdict}`}>{verdictLabel(trace.answer.verdict)}</span>
            <p>{trace.answer.text}</p>
          </div>
        </>
      )}
    </section>
  )
}
