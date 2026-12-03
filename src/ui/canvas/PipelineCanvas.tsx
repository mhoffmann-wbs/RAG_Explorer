import { useEffect, useMemo, useRef } from 'react'
import { CORPUS } from '../../sim/corpus'
import { ragasForTrace } from '../../sim/ragas'
import type { PipelineConfig, ToggleableId, Trace } from '../../sim/types'
import type { NodeId } from '../state'
import { BAR_H, BAR_W, buildLayout, INDEX_SEP_Y, METRIC_NODES, NODE_H, NODE_W, VIEW_W, type CanvasAdder, type CanvasEdge, type CanvasNode } from './layout'
import './canvas.css'
import { chunkCountFor, evalSummary, nodeSummary, scoreTone } from './summary'

interface Props {
  config: PipelineConfig
  trace: Trace | null
  /** Current playback step (see CanvasEdge.step); Infinity = finished. */
  step: number
  selected: NodeId | null
  onSelect: (n: NodeId) => void
  onToggle: (id: ToggleableId) => void
  compact?: boolean
  /** Also draw the Ragas evaluation lane. */
  evaluation?: boolean
}

export function PipelineCanvas({ config, trace, step, selected, onSelect, onToggle, compact, evaluation = false }: Props) {
  const chunkCount = chunkCountFor(trace, config.chunking)
  const { nodes, edges, adders, showIndex, evalSepY, summaryDx, sameModel, height } = useMemo(() => buildLayout(config.enabled, evaluation), [config.enabled, evaluation])
  const ragas = useMemo(() => (evaluation && trace ? ragasForTrace(trace) : null), [evaluation, trace])
  const ran = trace !== null
  const summaryFor = (n: CanvasNode) => {
    if (n.key === 'docs') return `${CORPUS.length} documents`
    return n.lane === 'eval' ? evalSummary(n.key, ragas) : nodeSummary(n.key, trace, chunkCount)
  }

  return (
    <svg className={'pipeline' + (compact ? ' compact' : '')} viewBox={`0 0 ${VIEW_W} ${height}`} role="img" aria-label="RAG pipeline flow chart">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead" />
        </marker>
      </defs>

      <text x={20} y={22} className="lane-label">
        Querying — happens for every message
      </text>
      {showIndex && (
        <>
          <line x1={20} x2={VIEW_W - 20} y1={INDEX_SEP_Y} y2={INDEX_SEP_Y} className="lane-sep" />
          <text x={20} y={INDEX_SEP_Y + 22} className="lane-label">
            Indexing — happens once, before any question
          </text>
        </>
      )}
      {evalSepY !== null && (
        <>
          <line x1={20} x2={VIEW_W - 20} y1={evalSepY} y2={evalSepY} className="lane-sep" />
          <text x={20} y={evalSepY + 22} className="lane-label">
            Evaluation (Ragas) — run by developers over a test set, not for real users
          </text>
        </>
      )}

      {sameModel && (
        <g className="same-model">
          <path d={sameModel.path} />
          <g transform={`translate(${sameModel.x},${sameModel.y})`}>
            <rect x={-42} y={-10} width={84} height={20} rx={10} />
            <text y={4}>same model</text>
          </g>
        </g>
      )}

      {edges.map((e) => {
        const state = e.step < 0 ? 'done' : !ran ? 'idle' : e.step < step ? 'done' : e.step === step ? 'active' : 'idle'
        return (
          <g key={e.from + e.to} className={`edge ${state}${e.dashed ? ' dashed' : ''}`}>
            <path d={e.path} markerEnd="url(#arrow)" />
            {state === 'active' && <Packet path={e.path} />}
          </g>
        )
      })}

      {nodes.map((n) => {
        const lit = isLit(n, edges, step)
        const metric = METRIC_NODES.find((m) => m.key === n.key)?.metric
        return (
          <Node
            key={n.key}
            node={n}
            selected={selected === n.select}
            summary={!ran || lit ? summaryFor(n) : null}
            summaryDx={summaryDx[n.key] ?? 0}
            meter={metric && ragas && lit ? ragas.metrics[metric].score : undefined}
            lit={ran && lit}
            onSelect={() => onSelect(n.select)}
            onToggle={n.toggle ? () => onToggle(n.toggle!) : undefined}
          />
        )
      })}

      {adders.map((a) => (
        <Adder key={a.toggle} adder={a} onAdd={() => onToggle(a.toggle)} />
      ))}
    </svg>
  )
}

/** A small "+" on a connection; hovering names the component, clicking switches it on. */
function Adder({ adder, onAdd }: { adder: CanvasAdder; onAdd: () => void }) {
  const text = `Add ${adder.label}`
  const w = text.length * 7 + 18
  return (
    <>
      {adder.ghost && <path className="adder-ghost" d={adder.ghost} />}
      <g
        className="adder"
        transform={`translate(${adder.x},${adder.y})`}
        onClick={onAdd}
        role="button"
        tabIndex={0}
        aria-label={text}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onAdd()}
      >
        <circle className="adder-hit" r={14} />
        <circle className="adder-dot" r={7.5} />
        <path d="M-3.5,0 L3.5,0 M0,-3.5 L0,3.5" />
        <g className="adder-tip" transform="translate(0,-26)">
          <rect x={-w / 2} y={-12} width={w} height={24} rx={12} />
          <text y={4.5}>{text}</text>
        </g>
      </g>
    </>
  )
}

/** A node lights up once data has arrived over one of its incoming edges. */
function isLit(n: CanvasNode, edges: CanvasEdge[], step: number): boolean {
  if (n.lane === 'index' || n.key === 'message' || n.key === 'testset') return true
  return edges.some((e) => e.to === n.key && e.step < step)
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
  selected: boolean
  lit: boolean
  summary: string | null
  summaryDx: number
  /** Score bars only: the metric's score (null = not computable), undefined = not graded yet. */
  meter?: number | null
  onSelect: () => void
  onToggle?: () => void
}

function Node({ node, selected, lit, summary, summaryDx, meter, onSelect, onToggle }: NodeProps) {
  const { x, y } = node
  const cls = ['node', `cat-${node.category}`, selected && 'selected', lit && 'lit'].filter(Boolean).join(' ')
  if (node.shape === 'bar') {
    return (
      <g
        className={cls + ' bar'}
        transform={`translate(${x},${y})`}
        onClick={onSelect}
        role="button"
        tabIndex={0}
        aria-label={`${node.label}${typeof meter === 'number' ? ` ${meter.toFixed(2)}` : ''}`}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
      >
        <rect className="shape" x={-BAR_W / 2} y={-BAR_H / 2} width={BAR_W} height={BAR_H} rx={7} />
        {typeof meter === 'number' && (
          <rect className={'meter ' + scoreTone(meter)} x={-BAR_W / 2} y={-BAR_H / 2} width={Math.max(meter * BAR_W, 2)} height={BAR_H} rx={7} />
        )}
        <text className="bar-label" x={-BAR_W / 2 + 10} y={5}>
          {node.label}
        </text>
        {meter !== undefined && (
          <text className="bar-score" x={BAR_W / 2 - 10} y={5}>
            {meter === null ? 'n/a' : meter.toFixed(2)}
          </text>
        )}
      </g>
    )
  }
  return (
    <g
      className={cls}
      transform={`translate(${x},${y})`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={node.label}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
    >
      <Shape shape={node.shape} />
      <text className="node-label" y={node.sub ? -3 : 5}>
        {node.label}
      </text>
      {node.sub && (
        <text className="node-sub" y={13}>
          {node.sub}
        </text>
      )}
      {summary && (
        <text className="node-summary" x={summaryDx} y={node.shape === 'circle' ? 54 : NODE_H / 2 + 18}>
          {summary}
        </text>
      )}
      {onToggle && (
        <g
          className="remove"
          transform={`translate(${NODE_W / 2 - 2},${-NODE_H / 2 + 2})`}
          onClick={(e) => {
            e.stopPropagation()
            onToggle()
          }}
          role="button"
          aria-label={`Remove ${node.label}`}
        >
          <title>Remove {node.label}</title>
          <circle r={8} />
          <path d="M-3,-3 L3,3 M3,-3 L-3,3" />
        </g>
      )}
    </g>
  )
}

function Shape({ shape }: { shape: CanvasNode['shape'] }) {
  const w = NODE_W
  const h = NODE_H
  switch (shape) {
    case 'circle':
      return <circle className="shape" r={36} />
    case 'hex': {
      const i = 14
      return (
        <polygon
          className="shape"
          points={`${-w / 2 + i},${-h / 2} ${w / 2 - i},${-h / 2} ${w / 2},0 ${w / 2 - i},${h / 2} ${-w / 2 + i},${h / 2} ${-w / 2},0`}
        />
      )
    }
    case 'cylinder':
      return (
        <g className="shape-group">
          <path
            className="shape"
            d={`M${-w / 2},${-h / 2 + 7} L${-w / 2},${h / 2 - 7} A${w / 2},9 0 0,0 ${w / 2},${h / 2 - 7} L${w / 2},${-h / 2 + 7} A${w / 2},9 0 0,0 ${-w / 2},${-h / 2 + 7} Z`}
          />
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
