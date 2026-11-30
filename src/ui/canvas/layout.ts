import type { PipelineConfig, ToggleableId } from '../../sim/types'
import type { NodeId } from '../state'

export type Category = 'io' | 'llm' | 'pipe' | 'model' | 'data'
export type Shape = 'rect' | 'hex' | 'cylinder' | 'stack' | 'circle'

export interface CanvasNode {
  key: string // unique on the canvas
  select: NodeId // what opens in the inspector
  label: string
  sub?: string
  x: number // centre (filled in by buildLayout)
  y: number
  category: Category
  shape: Shape
  toggle?: ToggleableId
  lane: 'index' | 'query'
  /** Playback step at which data arrives at this node (query lane only). */
  step?: number
}

export const VIEW = { w: 1280, h: 400 }
export const NODE_W = 112
export const NODE_H = 54
const IY = 70
const QY = 290
const MEMORY_Y = 175
const LANE_X0 = 90
const LANE_X1 = 1212

/** All nodes in lane order; positions are placeholders until buildLayout() places the visible ones. */
export const NODES: CanvasNode[] = [
  { key: 'docs', select: 'docs', label: 'Documents', sub: 'handbook', x: 90, y: IY, category: 'data', shape: 'stack', lane: 'index' },
  { key: 'chunking', select: 'chunking', label: 'Splitter', sub: 'chunking', x: 270, y: IY, category: 'pipe', shape: 'rect', lane: 'index' },
  { key: 'embed-index', select: 'embedding', label: 'Embedding', sub: 'model', x: 450, y: IY, category: 'model', shape: 'hex', lane: 'index' },
  { key: 'index', select: 'index', label: 'Vector index', x: 660, y: IY, category: 'data', shape: 'cylinder', lane: 'index' },

  { key: 'message', select: 'message', label: 'Message', x: 0, y: QY, category: 'io', shape: 'rect', lane: 'query' },
  { key: 'rewrite', select: 'rewrite', label: 'Query rewrite', sub: 'small LLM', x: 0, y: QY, category: 'llm', shape: 'rect', toggle: 'rewrite', lane: 'query', step: 0 },
  { key: 'hyde', select: 'hyde', label: 'HyDE', sub: 'small LLM', x: 0, y: QY, category: 'llm', shape: 'rect', toggle: 'hyde', lane: 'query', step: 1 },
  { key: 'embed-query', select: 'embedding', label: 'Embedding', sub: 'model', x: 0, y: QY, category: 'model', shape: 'hex', lane: 'query', step: 2 },
  { key: 'retriever', select: 'retriever', label: 'Retriever', sub: 'bi-encoder', x: 0, y: QY, category: 'pipe', shape: 'rect', toggle: 'retriever', lane: 'query', step: 3 },
  { key: 'reranker', select: 'reranker', label: 'Reranker', sub: 'cross-encoder', x: 0, y: QY, category: 'pipe', shape: 'rect', toggle: 'reranker', lane: 'query', step: 4 },
  { key: 'prompt', select: 'prompt', label: 'Prompt', sub: 'assembly', x: 0, y: QY, category: 'pipe', shape: 'rect', lane: 'query', step: 5 },
  { key: 'llm', select: 'llm', label: 'LLM', x: 0, y: QY, category: 'llm', shape: 'circle', lane: 'query', step: 6 },
  { key: 'response', select: 'response', label: 'Response', x: 0, y: QY, category: 'io', shape: 'rect', lane: 'query', step: 7 },
  { key: 'memory', select: 'memory', label: 'Memory', sub: 'chat history', x: 0, y: MEMORY_Y, category: 'pipe', shape: 'rect', toggle: 'memory', lane: 'query', step: 8 },
]

export interface CanvasEdge {
  from: string
  to: string
  /** Playback step at which data travels along this edge; -1 = indexing (always done). */
  step: number
  path: string
  dashed?: boolean
}

export interface Layout {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  /** Playback steps that have something to show, in order. */
  steps: number[]
  /** Retrieval is off, so the indexing lane is unused. */
  indexUnused: boolean
}

export const LAST_STEP = 8

const RETRIEVAL_ONLY = new Set(['rewrite', 'hyde', 'embed-query', 'retriever', 'reranker'])

export function isVisible(key: string, enabled: PipelineConfig['enabled']): boolean {
  const node = NODES.find((n) => n.key === key)!
  if (RETRIEVAL_ONLY.has(key) && !enabled.retriever) return false
  return !node.toggle || enabled[node.toggle]
}

const halfW = (n: CanvasNode) => (n.shape === 'circle' ? 36 : NODE_W / 2)
const straight = (a: CanvasNode, b: CanvasNode) => `M${a.x + halfW(a)},${a.y} L${b.x - halfW(b)},${b.y}`

/** Place only the enabled components: the query lane is spread evenly, edges skip hidden nodes. */
export function buildLayout(enabled: PipelineConfig['enabled']): Layout {
  const index = NODES.filter((n) => n.lane === 'index')
  const lane = NODES.filter((n) => n.lane === 'query' && n.key !== 'memory' && isVisible(n.key, enabled))
  const gap = (LANE_X1 - LANE_X0) / (lane.length - 1)
  const placed = lane.map((n, i) => ({ ...n, x: LANE_X0 + i * gap }))
  const at = (key: string) => placed.find((n) => n.key === key)
  const prompt = at('prompt')!
  const nodes: CanvasNode[] = [...index, ...placed]
  const memory = enabled.memory ? { ...NODES.find((n) => n.key === 'memory')!, x: prompt.x } : null
  if (memory) nodes.push(memory)

  const edges: CanvasEdge[] = []
  for (let i = 0; i < index.length - 1; i++) edges.push({ from: index[i].key, to: index[i + 1].key, step: -1, path: straight(index[i], index[i + 1]) })
  for (let i = 0; i < placed.length - 1; i++) {
    const a = placed[i]
    const b = placed[i + 1]
    edges.push({ from: a.key, to: b.key, step: b.step!, path: straight(a, b) })
  }

  const retriever = at('retriever')
  if (retriever) {
    // Index → retriever: straight down if aligned, otherwise an elbow through the gap between the lanes.
    const ix = index[index.length - 1].x
    const top = IY + 32
    const bottom = QY - NODE_H / 2
    const midY = 228
    const path =
      Math.abs(retriever.x - ix) < 4
        ? `M${ix},${top} L${retriever.x},${bottom}`
        : `M${ix},${top} L${ix},${midY} L${retriever.x},${midY} L${retriever.x},${bottom}`
    edges.push({ from: 'index', to: 'retriever', step: retriever.step!, path })

    // The original message also goes straight into the prompt, below the lane.
    const m = at('message')!
    const y = QY + 80
    edges.push({
      from: 'message',
      to: 'prompt',
      step: prompt.step!,
      path: `M${m.x},${QY + NODE_H / 2} L${m.x},${y - 18} Q${m.x},${y} ${m.x + 18},${y} L${prompt.x - 18},${y} Q${prompt.x},${y} ${prompt.x},${y - 18} L${prompt.x},${QY + NODE_H / 2}`,
    })
  }

  if (memory) {
    edges.push({ from: 'memory', to: 'prompt', step: prompt.step!, path: `M${memory.x},${MEMORY_Y + NODE_H / 2} L${prompt.x},${QY - NODE_H / 2}` })
    const response = at('response')!
    edges.push({
      from: 'response',
      to: 'memory',
      step: memory.step!,
      path: `M${response.x},${QY - NODE_H / 2} L${response.x},${MEMORY_Y + 18} Q${response.x},${MEMORY_Y} ${response.x - 18},${MEMORY_Y} L${memory.x + NODE_W / 2},${MEMORY_Y}`,
    })
    const rewrite = at('rewrite')
    if (rewrite) {
      edges.push({
        from: 'memory',
        to: 'rewrite',
        step: rewrite.step!,
        dashed: true,
        path: `M${memory.x - NODE_W / 2},${MEMORY_Y} L${rewrite.x + 18},${MEMORY_Y} Q${rewrite.x},${MEMORY_Y} ${rewrite.x},${MEMORY_Y + 18} L${rewrite.x},${QY - NODE_H / 2}`,
      })
    }
  }

  const steps = [...new Set(edges.filter((e) => e.step >= 0).map((e) => e.step))].sort((a, b) => a - b)
  return { nodes, edges, steps, indexUnused: !enabled.retriever }
}
