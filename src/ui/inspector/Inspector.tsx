import type { ReactNode } from 'react'
import { CONTENT } from '../../content/components'
import type { PipelineConfig, ToggleableId, Trace } from '../../sim/types'
import { EVAL_NODES, NODES } from '../canvas/layout'
import type { NodeId } from '../state'
import './inspector.css'
import { VIEWS } from './views'

interface Props {
  node: NodeId
  trace: Trace | null
  config: PipelineConfig
  setConfig: (c: PipelineConfig) => void
  ask: (q: string) => void
  onToggle: (id: ToggleableId) => void
  /** The chat, shown as the Explore view of the Message node. */
  chat: ReactNode
}

export function Inspector({ node, trace, config, setConfig, ask, onToggle, chat }: Props) {
  const content = CONTENT[node]
  const canvasNode = [...NODES, ...EVAL_NODES].find((n) => n.select === node)
  const toggle = canvasNode?.toggle
  const View = VIEWS[node]

  return (
    <div className="inspector">
      <header className="insp-head">
        <span className={`insp-dot cat-${canvasNode?.category ?? 'pipe'}`} />
        <div className="insp-titles">
          <h2>{content.title}</h2>
          <p className="muted">{content.tagline}</p>
        </div>
        {toggle && (
          <button className={'btn' + (config.enabled[toggle] ? ' active' : '')} onClick={() => onToggle(toggle)}>
            {config.enabled[toggle] ? 'On' : 'Off'}
          </button>
        )}
      </header>

      <div className="insp-cols">
        <section className={'insp-col explore' + (node === 'message' ? ' is-chat' : '')}>
          <p className="section-title insp-col-title">Explore</p>
          <div className="insp-body">
            {node === 'message' ? (
              chat
            ) : View ? (
              <View trace={trace} config={config} setConfig={setConfig} ask={ask} />
            ) : (
              <p className="muted">Nothing to explore here yet.</p>
            )}
          </div>
        </section>
        <section className="insp-col learn">
          <p className="section-title insp-col-title">How it works</p>
          <div className="insp-body">
            <Explanation node={node} />
          </div>
        </section>
      </div>
    </div>
  )
}

function Explanation({ node }: { node: NodeId }) {
  const c = CONTENT[node]
  return (
    <div className="explain">
      {c.what.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {c.analogy && <blockquote>{c.analogy}</blockquote>}
      {c.why && (
        <>
          <p className="section-title">Why it matters</p>
          <p>{c.why}</p>
        </>
      )}
      {c.tradeoffs.length > 0 && (
        <>
          <p className="section-title">Trade-offs</p>
          <ul>
            {c.tradeoffs.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      )}
      {c.tryIt.length > 0 && (
        <>
          <p className="section-title">Try it</p>
          <ul className="tryit">
            {c.tryIt.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
