import { useState } from 'react'
import { CONTENT } from '../../content/components'
import type { PipelineConfig, ToggleableId, Trace } from '../../sim/types'
import { NODES } from '../canvas/layout'
import type { NodeId } from '../state'
import './inspector.css'
import { VIEWS } from './views'

interface Props {
  node: NodeId | null
  trace: Trace | null
  config: PipelineConfig
  setConfig: (c: PipelineConfig) => void
  ask: (q: string) => void
  onToggle: (id: ToggleableId) => void
  onClose: () => void
}

type Tab = 'explore' | 'learn'

export function Inspector({ node, trace, config, setConfig, ask, onToggle, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('explore')
  if (!node) {
    return (
      <div className="inspector empty">
        <p className="section-title">Inspector</p>
        <p className="muted">Click any box in the flow chart to see what it does and to play with it. The power buttons switch components on and off.</p>
      </div>
    )
  }
  const content = CONTENT[node]
  const canvasNode = NODES.find((n) => n.select === node)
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
        <button className="btn insp-close" onClick={onClose} aria-label="Close inspector">
          ✕
        </button>
      </header>

      <nav className="insp-tabs">
        <button className={tab === 'explore' ? 'on' : ''} onClick={() => setTab('explore')}>
          Explore
        </button>
        <button className={tab === 'learn' ? 'on' : ''} onClick={() => setTab('learn')}>
          How it works
        </button>
      </nav>

      <div className="insp-body">
        {tab === 'learn' ? (
          <Explanation node={node} />
        ) : View ? (
          <View trace={trace} config={config} setConfig={setConfig} ask={ask} />
        ) : (
          <p className="muted">Nothing to explore here yet.</p>
        )}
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
