import { useEffect, useRef } from 'react'
import { CORPUS } from '../../sim/corpus'
import type { PipelineConfig, ToggleableId, Trace } from '../../sim/types'
import type { NodeId } from '../state'
import { EDGES, NODE_H, NODE_W, NODES, VIEW, type CanvasNode } from './layout'
import './canvas.css'
import { chunkCountFor, nodeSummary } from './summary'

interface Props {
  config: PipelineConfig
  trace: Trace | null
  /** Current playback step (see layout.EDGES[].step); Infinity = finished. */
  step: number
  selected: NodeId | null
  onSelect: (n: NodeId) => void
  onToggle: (id: ToggleableId) => void
  compact?: boolean
}

export function PipelineCanvas({ config, trace, step, selected, onSelect, onToggle, compact }: Props) {
  const chunkCount = chunkCountFor(trace, config.chunking)
  const enabled = config.enabled
  const ran = trace !== null

  return (
    <svg
      className={'pipeline' + (compact ? ' compact' : '')}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      role="img"
      aria-label="RAG pipeline flow chart"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead" />
        </marker>
      </defs>

      <text x={20} y={22} className="lane-label">
        ① Indexing — happens once, before any question
      </text>
      <text x={20} y={150} className="lane-label">
        ② Querying — happens for every message
      </text>
      <line x1={20} x2={VIEW.w - 20} y1={132} y2={132} className="lane-sep" />

      {EDGES.map((e) => {
        const live = !e.requires || enabled[e.requires]
        const state = !live ? 'off' : e.step < 0 ? 'done' : !ran ? 'idle' : e.step < step ? 'done' : e.step === step ? 'active' : 'idle'
        return (
          <g key={e.from + e.to} className={`edge ${state}${e.dashed ? ' dashed' : ''}`}>
            <path d={e.path} markerEnd="url(#arrow)" />
            {state === 'active' && <Packet path={e.path} />}
          </g>
        )
      })}

      {NODES.map((n) => (
        <Node
          key={n.key}
          node={n}
          off={!!n.toggle && !enabled[n.toggle]}
          dim={isDimmed(n, enabled)}
          selected={selected === n.select}
          summary={!ran || litAt(n.key) <= step ? (n.key === 'docs' ? `${CORPUS.length} documents` : nodeSummary(n.key, trace, chunkCount)) : null}
          lit={ran && litAt(n.key) <= step}
          onSelect={() => onSelect(n.select)}
          onToggle={n.toggle ? () => onToggle(n.toggle!) : undefined}
        />
      ))}
    </svg>
  )
}

/** Without a retriever, the query-side retrieval nodes do nothing. */
function isDimmed(n: CanvasNode, enabled: PipelineConfig['enabled']) {
  if (!enabled.retriever && ['rewrite', 'hyde', 'embed-query', 'reranker'].includes(n.key)) return true
  return false
}

/** Step at which a node "lights up" during playback. */
function litAt(key: string): number {
  const incoming = EDGES.filter((e) => e.to === key).map((e) => e.step)
  return incoming.length ? Math.min(...incoming) + 1 : key === 'message' ? 0 : -1
}

function Packet({ path }: { path: string }) {
  const ref = useRef<SVGAnimateMotionElement>(null)
  useEffect(() => {
    ref.current?.beginElement()
  }, [path])
  return (
    <circle r={6} className="packet">
      <animateMotion ref={ref} dur="0.5s" begin="indefinite" fill="freeze" path={path} />
    </circle>
  )
}

interface NodeProps {
  node: CanvasNode
  off: boolean
  dim: boolean
  selected: boolean
  lit: boolean
  summary: string | null
  onSelect: () => void
  onToggle?: () => void
}

function Node({ node, off, dim, selected, lit, summary, onSelect, onToggle }: NodeProps) {
  const { x, y } = node
  const cls = ['node', `cat-${node.category}`, off && 'off', dim && 'dim', selected && 'selected', lit && 'lit'].filter(Boolean).join(' ')
  return (
    <g
      className={cls}
      transform={`translate(${x},${y})`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`${node.label}${off ? ' (off)' : ''}`}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
    >
      <Shape shape={node.shape} />
      <text className="node-label" y={node.sub ? -3 : 5}>
        {node.label}
      </text>
      {node.sub && (
        <text className="node-sub" y={13}>
          {off ? 'bypassed' : node.sub}
        </text>
      )}
      {summary && !off && (
        <text className="node-summary" x={SUMMARY_DX[node.key] ?? 0} y={node.shape === 'circle' ? 54 : NODE_H / 2 + 18}>
          {summary}
        </text>
      )}
      {onToggle && (
        <g
          className={'toggle' + (off ? '' : ' on')}
          transform={`translate(${NODE_W / 2 - 6},${-NODE_H / 2 + 2})`}
          onClick={(e) => {
            e.stopPropagation()
            onToggle()
          }}
          role="switch"
          aria-checked={!off}
          aria-label={`Turn ${node.label} ${off ? 'on' : 'off'}`}
        >
          <title>{off ? 'Turn on' : 'Turn off'}</title>
          <circle r={11} />
          <path d="M0,-5.5 L0,-0.5 M-3.6,-3.4 A5,5 0 1,0 3.6,-3.4" />
        </g>
      )}
    </g>
  )
}

/** Nodes with a vertical edge leaving/entering below get their readout shifted aside. */
const SUMMARY_DX: Record<string, number> = { index: 46, memory: 46, prompt: 44 }

function Shape({ shape }: { shape: CanvasNode['shape'] }) {
  const w = NODE_W
  const h = NODE_H
  switch (shape) {
    case 'circle':
      return <circle className="shape" r={36} />
    case 'hex': {
      const i = 14
      return <polygon className="shape" points={`${-w / 2 + i},${-h / 2} ${w / 2 - i},${-h / 2} ${w / 2},0 ${w / 2 - i},${h / 2} ${-w / 2 + i},${h / 2} ${-w / 2},0`} />
    }
    case 'cylinder':
      return (
        <g className="shape-group">
          <path className="shape" d={`M${-w / 2},${-h / 2 + 7} L${-w / 2},${h / 2 - 7} A${w / 2},9 0 0,0 ${w / 2},${h / 2 - 7} L${w / 2},${-h / 2 + 7} A${w / 2},9 0 0,0 ${-w / 2},${-h / 2 + 7} Z`} />
          <path className="shape-line" d={`M${-w / 2},${-h / 2 + 7} A${w / 2},9 0 0,0 ${w / 2},${-h / 2 + 7}`} />
        </g>
      )
    case 'stack':
      return (
        <g className="shape-group">
          <rect className="shape back" x={-w / 2 + 8} y={-h / 2 - 8} width={w} height={h} rx={8} />
          <rect className="shape back" x={-w / 2 + 4} y={-h / 2 - 4} width={w} height={h} rx={8} />
          <rect className="shape" x={-w / 2} y={-h / 2} width={w} height={h} rx={8} />
        </g>
      )
    default:
      return <rect className="shape" x={-w / 2} y={-h / 2} width={w} height={h} rx={10} />
  }
}
