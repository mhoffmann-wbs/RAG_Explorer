import type { ToggleableId } from '../../sim/types'
import type { NodeId } from '../state'

export type Category = 'io' | 'llm' | 'pipe' | 'model' | 'data'
export type Shape = 'rect' | 'hex' | 'cylinder' | 'stack' | 'circle'

export interface CanvasNode {
  key: string // unique on the canvas
  select: NodeId // what opens in the inspector
  label: string
  sub?: string
  x: number // centre
  y: number
  category: Category
  shape: Shape
  toggle?: ToggleableId
  lane: 'index' | 'query'
}

export const VIEW = { w: 1280, h: 400 }
const IY = 70
const QY = 290

export const NODES: CanvasNode[] = [
  { key: 'docs', select: 'docs', label: 'Documents', sub: 'handbook', x: 90, y: IY, category: 'data', shape: 'stack', lane: 'index' },
  { key: 'chunking', select: 'chunking', label: 'Splitter', sub: 'chunking', x: 270, y: IY, category: 'pipe', shape: 'rect', lane: 'index' },
  { key: 'embed-index', select: 'embedding', label: 'Embedding', sub: 'model', x: 450, y: IY, category: 'model', shape: 'hex', lane: 'index' },
  { key: 'index', select: 'index', label: 'Vector index', x: 660, y: IY, category: 'data', shape: 'cylinder', lane: 'index' },

  { key: 'message', select: 'message', label: 'Message', x: 90, y: QY, category: 'io', shape: 'rect', lane: 'query' },
  { key: 'rewrite', select: 'rewrite', label: 'Query rewrite', sub: 'small LLM', x: 240, y: QY, category: 'llm', shape: 'rect', toggle: 'rewrite', lane: 'query' },
  { key: 'hyde', select: 'hyde', label: 'HyDE', sub: 'small LLM', x: 385, y: QY, category: 'llm', shape: 'rect', toggle: 'hyde', lane: 'query' },
  { key: 'embed-query', select: 'embedding', label: 'Embedding', sub: 'model', x: 525, y: QY, category: 'model', shape: 'hex', lane: 'query' },
  { key: 'retriever', select: 'retriever', label: 'Retriever', sub: 'bi-encoder', x: 660, y: QY, category: 'pipe', shape: 'rect', toggle: 'retriever', lane: 'query' },
  { key: 'reranker', select: 'reranker', label: 'Reranker', sub: 'cross-encoder', x: 805, y: QY, category: 'pipe', shape: 'rect', toggle: 'reranker', lane: 'query' },
  { key: 'prompt', select: 'prompt', label: 'Prompt', sub: 'assembly', x: 955, y: QY, category: 'pipe', shape: 'rect', lane: 'query' },
  { key: 'llm', select: 'llm', label: 'LLM', x: 1090, y: QY, category: 'llm', shape: 'circle', lane: 'query' },
  { key: 'response', select: 'response', label: 'Response', x: 1212, y: QY, category: 'io', shape: 'rect', lane: 'query' },
  { key: 'memory', select: 'memory', label: 'Memory', sub: 'chat history', x: 955, y: 175, category: 'pipe', shape: 'rect', toggle: 'memory', lane: 'query' },
]

export const NODE_W = 112
export const NODE_H = 54

export interface CanvasEdge {
  from: string
  to: string
  /** Playback step at which data travels along this edge; -1 = indexing (always done). */
  step: number
  path: string
  dashed?: boolean
  /** Edge only carries data when this component is enabled. */
  requires?: ToggleableId
}

const n = (key: string) => NODES.find((x) => x.key === key)!
const right = (k: string) => [n(k).x + NODE_W / 2, n(k).y] as const
const left = (k: string) => [n(k).x - NODE_W / 2, n(k).y] as const
const straight = (a: readonly [number, number], b: readonly [number, number]) => `M${a[0]},${a[1]} L${b[0]},${b[1]}`

export const EDGES: CanvasEdge[] = [
  { from: 'docs', to: 'chunking', step: -1, path: straight(right('docs'), left('chunking')) },
  { from: 'chunking', to: 'embed-index', step: -1, path: straight(right('chunking'), left('embed-index')) },
  { from: 'embed-index', to: 'index', step: -1, path: straight(right('embed-index'), left('index')) },

  { from: 'message', to: 'rewrite', step: 0, path: straight(right('message'), left('rewrite')) },
  { from: 'rewrite', to: 'hyde', step: 1, path: straight(right('rewrite'), left('hyde')) },
  { from: 'hyde', to: 'embed-query', step: 2, path: straight(right('hyde'), left('embed-query')) },
  { from: 'embed-query', to: 'retriever', step: 3, path: straight(right('embed-query'), left('retriever')), requires: 'retriever' },
  {
    from: 'index',
    to: 'retriever',
    step: 3,
    path: `M${n('index').x},${IY + 32} L${n('retriever').x},${QY - NODE_H / 2}`,
    requires: 'retriever',
  },
  { from: 'retriever', to: 'reranker', step: 4, path: straight(right('retriever'), left('reranker')), requires: 'retriever' },
  { from: 'reranker', to: 'prompt', step: 5, path: straight(right('reranker'), left('prompt')), requires: 'retriever' },
  {
    from: 'message',
    to: 'prompt',
    step: 5,
    path: `M${n('message').x},${QY + NODE_H / 2} L${n('message').x},${QY + 62} Q${n('message').x},${QY + 80} ${n('message').x + 18},${QY + 80} L${n('prompt').x - 18},${QY + 80} Q${n('prompt').x},${QY + 80} ${n('prompt').x},${QY + 62} L${n('prompt').x},${QY + NODE_H / 2}`,
  },
  { from: 'memory', to: 'prompt', step: 5, path: `M${n('memory').x},${175 + NODE_H / 2} L${n('prompt').x},${QY - NODE_H / 2}`, requires: 'memory' },
  {
    from: 'memory',
    to: 'rewrite',
    step: 0,
    dashed: true,
    requires: 'rewrite',
    path: `M${n('memory').x - NODE_W / 2},175 L${n('rewrite').x + 18},175 Q${n('rewrite').x},175 ${n('rewrite').x},193 L${n('rewrite').x},${QY - NODE_H / 2}`,
  },
  { from: 'prompt', to: 'llm', step: 6, path: straight(right('prompt'), [n('llm').x - 34, QY]) },
  { from: 'llm', to: 'response', step: 7, path: straight([n('llm').x + 34, QY], left('response')) },
  {
    from: 'response',
    to: 'memory',
    step: 8,
    requires: 'memory',
    path: `M${n('response').x},${QY - NODE_H / 2} L${n('response').x},193 Q${n('response').x},175 ${n('response').x - 18},175 L${n('memory').x + NODE_W / 2},175`,
  },
]

export const LAST_STEP = 8
