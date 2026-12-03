import type { MetricId } from '../../sim/ragas'
import type { PipelineConfig, ToggleableId } from '../../sim/types'
import type { EvalNodeId, NodeId } from '../state'

export type Category = 'io' | 'llm' | 'pipe' | 'model' | 'data'
export type Shape = 'rect' | 'hex' | 'cylinder' | 'stack' | 'circle' | 'bar'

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
  lane: 'index' | 'query' | 'eval'
  /** Playback step at which data arrives at this node (query and eval lanes). */
  step?: number
}

export const VIEW_W = 1280
export const NODE_W = 112
export const NODE_H = 54
const MEMORY_Y = 70
const QY = 185
/** Separator and label of the indexing lane, which sits below the query lane. */
export const INDEX_SEP_Y = 262
const IY = 342
const HEIGHT_QUERY = 252
const HEIGHT_FULL = 402
const LANE_X0 = 90
const LANE_X1 = 1212
/** Metric nodes are drawn as score bars. */
export const BAR_W = 190
export const BAR_H = 28
const BAR_GAP = 6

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
  { key: 'reranker', select: 'reranker', label: 'Reranker', sub: 'cross-encoder', x: 0, y: QY, category: 'model', shape: 'hex', toggle: 'reranker', lane: 'query', step: 4 },
  { key: 'prompt', select: 'prompt', label: 'Prompt', sub: 'assembly', x: 0, y: QY, category: 'pipe', shape: 'rect', lane: 'query', step: 5 },
  { key: 'llm', select: 'llm', label: 'LLM', x: 0, y: QY, category: 'llm', shape: 'circle', lane: 'query', step: 6 },
  { key: 'response', select: 'response', label: 'Response', x: 0, y: QY, category: 'io', shape: 'rect', lane: 'query', step: 7 },
  { key: 'memory', select: 'memory', label: 'Memory', sub: 'chat history', x: 0, y: MEMORY_Y, category: 'pipe', shape: 'rect', toggle: 'memory', lane: 'query', step: 8 },
]

/** Metric bars on the canvas, in drawing order, and the Ragas metric each one shows. */
export const METRIC_NODES: { key: EvalNodeId; metric: MetricId; label: string }[] = [
  { key: 'faithfulness', metric: 'faithfulness', label: 'Faithfulness' },
  { key: 'context-precision', metric: 'contextPrecision', label: 'ContextPrecision' },
  { key: 'context-recall', metric: 'contextRecall', label: 'ContextRecall' },
  { key: 'answer-correctness', metric: 'answerCorrectness', label: 'AnswerCorrectness' },
]

const EVAL_X = { testset: 90, dataset: 300, judge: 500, metrics: 720, scorecard: 960 }

/** The evaluation lane; y is filled in by buildLayout (it sits below whichever lanes are drawn). */
export const EVAL_NODES: CanvasNode[] = [
  { key: 'testset', select: 'testset', label: 'Test set', sub: 'question + truth', x: EVAL_X.testset, y: 0, category: 'data', shape: 'stack', lane: 'eval' },
  { key: 'dataset', select: 'dataset', label: 'Q&A dataset', sub: '4 columns', x: EVAL_X.dataset, y: 0, category: 'data', shape: 'rect', lane: 'eval', step: 9 },
  { key: 'judge', select: 'judge', label: 'Judge', sub: 'LLM', x: EVAL_X.judge, y: 0, category: 'llm', shape: 'circle', lane: 'eval', step: 10 },
  { key: 'judge-embedding', select: 'judge-embedding', label: 'Embedding', sub: 'judge model', x: EVAL_X.judge, y: 0, category: 'model', shape: 'hex', lane: 'eval', step: 10 },
  ...METRIC_NODES.map((m): CanvasNode => ({ key: m.key, select: m.key, label: m.label, x: EVAL_X.metrics, y: 0, category: 'llm', shape: 'bar', lane: 'eval', step: 11 })),
  { key: 'scorecard', select: 'scorecard', label: 'Scorecard', sub: 'scores', x: EVAL_X.scorecard, y: 0, category: 'io', shape: 'rect', lane: 'eval', step: 12 },
]

export interface CanvasEdge {
  from: string
  to: string
  /** Playback step at which data travels along this edge; -1 = indexing (always done). */
  step: number
  path: string
  dashed?: boolean
}

/** A "+" on a connection where a switched-off component would slot in. */
export interface CanvasAdder {
  toggle: ToggleableId
  label: string
  x: number
  y: number
  /** Faint stand-in connection for adders that sit off the lane (memory). */
  ghost?: string
}

export interface Layout {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  adders: CanvasAdder[]
  /** Playback steps that have something to show, in order. */
  steps: number[]
  /** The indexing lane is drawn (it is only needed when the retriever is on). */
  showIndex: boolean
  /** y of the separator above the evaluation lane, or null when it is not drawn. */
  evalSepY: number | null
  /** Readouts moved sideways because a vertical edge leaves or enters the node from below. */
  summaryDx: Record<string, number>
  /** Dotted link between the two Embedding tiles (one model, used in both lanes), with its label position. */
  sameModel: { path: string; x: number; y: number } | null
  height: number
}
/** Extra first step in Step-by-Step mode: the question waits at the Message node until ▶ is pressed. */
export const MESSAGE_STEP = -1

const RETRIEVAL_ONLY = new Set(['rewrite', 'hyde', 'embed-query', 'retriever', 'reranker'])

export function isVisible(key: string, enabled: PipelineConfig['enabled']): boolean {
  const node = NODES.find((n) => n.key === key)!
  if ((RETRIEVAL_ONLY.has(key) || node.lane === 'index') && !enabled.retriever) return false
  return !node.toggle || enabled[node.toggle]
}

const halfW = (n: CanvasNode) => (n.shape === 'circle' ? 36 : n.shape === 'bar' ? BAR_W / 2 : NODE_W / 2)
const straight = (a: CanvasNode, b: CanvasNode) => `M${a.x + halfW(a)},${a.y} L${b.x - halfW(b)},${b.y}`
const curve = (ax: number, ay: number, bx: number, by: number) => `M${ax},${ay} C${ax + 40},${ay} ${bx - 40},${by} ${bx},${by}`

/** A polyline with rounded corners (axis-aligned segments only). */
function rounded(pts: [number, number][], r = 14): string {
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]
    const [x, y] = pts[i]
    const [nx, ny] = pts[i + 1]
    const a = Math.min(r, Math.hypot(x - px, y - py) / 2)
    const b = Math.min(r, Math.hypot(nx - x, ny - y) / 2)
    d += ` L${x - Math.sign(x - px) * a},${y - Math.sign(y - py) * a} Q${x},${y} ${x + Math.sign(nx - x) * b},${y + Math.sign(ny - y) * b}`
  }
  const [lx, ly] = pts[pts.length - 1]
  return `${d} L${lx},${ly}`
}

/**
 * Place only the enabled components: the query lane is spread evenly, edges skip hidden nodes.
 * With `evaluation`, a Ragas lane is added at the bottom that grades the run.
 */
export function buildLayout(enabled: PipelineConfig['enabled'], evaluation = false): Layout {
  const index = NODES.filter((n) => n.lane === 'index' && isVisible(n.key, enabled)).map((n) => ({ ...n, y: IY }))
  const lane = NODES.filter((n) => n.lane === 'query' && n.key !== 'memory' && isVisible(n.key, enabled))
  const gap = (LANE_X1 - LANE_X0) / (lane.length - 1)
  const placed = lane.map((n, i) => ({ ...n, x: LANE_X0 + i * gap, y: QY }))
  const at = (key: string) => placed.find((n) => n.key === key)
  const prompt = at('prompt')!
  const nodes: CanvasNode[] = [...index, ...placed]
  const memory = enabled.memory ? { ...NODES.find((n) => n.key === 'memory')!, x: prompt.x, y: MEMORY_Y } : null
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
    // Index → retriever: straight up if aligned, otherwise an elbow just inside the indexing lane.
    const ix = index[index.length - 1].x
    const top = IY - NODE_H / 2
    const bottom = QY + NODE_H / 2
    const midY = INDEX_SEP_Y + 24
    const path =
      Math.abs(retriever.x - ix) < 4
        ? `M${ix},${top} L${retriever.x},${bottom}`
        : `M${ix},${top} L${ix},${midY} L${retriever.x},${midY} L${retriever.x},${bottom}`
    edges.push({ from: 'index', to: 'retriever', step: retriever.step!, path })

    // The original message also goes straight into the prompt, above the lane (left of the memory arrow).
    const m = at('message')!
    const px = prompt.x - 30
    const y = QY - 58
    edges.push({
      from: 'message',
      to: 'prompt',
      step: prompt.step!,
      path: `M${m.x},${QY - NODE_H / 2} L${m.x},${y + 18} Q${m.x},${y} ${m.x + 18},${y} L${px - 18},${y} Q${px},${y} ${px},${y + 18} L${px},${QY - NODE_H / 2}`,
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

  const adders: CanvasAdder[] = []
  // Each missing lane component goes on the edge between its nearest visible neighbours; several on one edge sit side by side.
  const laneAll = NODES.filter((n) => n.lane === 'query' && n.key !== 'memory')
  const slots = new Map<string, CanvasNode[]>()
  laneAll.forEach((n, i) => {
    if (!n.toggle || isVisible(n.key, enabled)) return
    if (RETRIEVAL_ONLY.has(n.key) && n.key !== 'retriever' && !enabled.retriever) return
    const prev = laneAll.slice(0, i).reverse().find((m) => isVisible(m.key, enabled))!
    const next = laneAll.slice(i + 1).find((m) => isVisible(m.key, enabled))!
    const slot = prev.key + '>' + next.key
    slots.set(slot, [...(slots.get(slot) ?? []), n])
  })
  for (const [slot, missing] of slots) {
    const [a, b] = slot.split('>').map((k) => at(k)!)
    const mid = (a.x + halfW(a) + b.x - halfW(b)) / 2
    missing.forEach((n, i) => adders.push({ toggle: n.toggle!, label: n.label, x: mid + (i - (missing.length - 1) / 2) * 30, y: QY }))
  }
  if (!memory) {
    adders.push({ toggle: 'memory', label: 'Memory', x: prompt.x, y: MEMORY_Y, ghost: `M${prompt.x},${MEMORY_Y + 12} L${prompt.x},${QY - NODE_H / 2}` })
  }

  const showIndex = index.length > 0
  let height = showIndex ? HEIGHT_FULL : HEIGHT_QUERY
  const summaryDx: Record<string, number> = { retriever: 46, memory: 46 }

  // Chunks and questions must be embedded by the same model, so the two Embedding tiles are tied together.
  const eq = at('embed-query')
  const ei = index.find((n) => n.key === 'embed-index')
  let sameModel: Layout['sameModel'] = null
  if (eq && ei) {
    const y = QY + NODE_H / 2 + 28
    sameModel = { path: rounded([[eq.x, QY + NODE_H / 2], [eq.x, y], [ei.x, y], [ei.x, IY - NODE_H / 2]], 10), x: ei.x - 50, y: IY - NODE_H / 2 - 24 }
    // The label sits left of the link: the vector index arrow runs to the right of it.
    // Keep the query tile's readout clear of the link's horizontal run.
    summaryDx['embed-query'] = eq.x < ei.x ? -50 : 50
  }
  let evalSepY: number | null = null
  if (evaluation) {
    evalSepY = height + 10
    height = evalLane(evalSepY, placed, nodes, edges, summaryDx)
  }

  const steps = [...new Set(edges.filter((e) => e.step >= 0).map((e) => e.step))].sort((a, b) => a - b)
  return { nodes, edges, adders, steps, showIndex, evalSepY, summaryDx, sameModel, height }
}

/**
 * The Ragas lane: test set → dataset row ← (contexts from the prompt, answer from the response)
 * → judge → one bar per metric → scorecard; below the judge, its embedding model feeds AnswerCorrectness only. Answer and contexts drop down the right-hand side,
 * which the indexing lane leaves free, and run along a bus above the lane's nodes.
 * Returns the new canvas height.
 */
function evalLane(sepY: number, lane: CanvasNode[], nodes: CanvasNode[], edges: CanvasEdge[], summaryDx: Record<string, number>): number {
  const y = sepY + 125
  const busContexts = sepY + 36
  const busAnswer = sepY + 48
  const step = BAR_H + BAR_GAP
  const embedY = y + 100
  const placed = EVAL_NODES.map((n) => {
    const m = METRIC_NODES.findIndex((x) => x.key === n.key)
    return { ...n, y: n.key === 'judge-embedding' ? embedY : m < 0 ? y : y + (m - (METRIC_NODES.length - 1) / 2) * step }
  })
  nodes.push(...placed)
  const at = (key: string) => placed.find((n) => n.key === key)!
  const testset = at('testset')
  const dataset = at('dataset')
  const judge = at('judge')
  const embedding = at('judge-embedding')
  const scorecard = at('scorecard')
  const top = y - NODE_H / 2
  const bottom = QY + NODE_H / 2

  // The test question is what gets sent into the pipeline (drawn along the left margin, past the indexing lane).
  const message = lane.find((n) => n.key === 'message')!
  const left = testset.x - NODE_W / 2
  edges.push({ from: 'testset', to: 'message', step: -1, dashed: true, path: rounded([[left, y], [14, y], [14, QY], [message.x - NODE_W / 2, QY]]) })
  edges.push({ from: 'testset', to: 'dataset', step: 9, path: straight(testset, dataset) })

  const prompt = lane.find((n) => n.key === 'prompt')!
  if (lane.some((n) => n.key === 'retriever')) {
    edges.push({ from: 'prompt', to: 'dataset', step: 9, path: rounded([[prompt.x, bottom], [prompt.x, busContexts], [dataset.x - 24, busContexts], [dataset.x - 24, top]]) })
  }
  const response = lane.find((n) => n.key === 'response')!
  edges.push({ from: 'response', to: 'dataset', step: 9, path: rounded([[response.x, bottom], [response.x, busAnswer], [dataset.x + 24, busAnswer], [dataset.x + 24, top]]) })
  summaryDx.prompt = 46
  summaryDx.response = -46

  edges.push({ from: 'dataset', to: 'judge', step: 10, path: straight(dataset, judge) })
  // Answer and ground truth also go to the judge's embedding model, whose similarity only AnswerCorrectness uses.
  edges.push({ from: 'dataset', to: 'judge-embedding', step: 10, path: rounded([[dataset.x, y + NODE_H / 2], [dataset.x, embedY], [embedding.x - NODE_W / 2, embedY]]) })
  summaryDx.dataset = 46
  for (const m of placed.filter((n) => n.shape === 'bar')) {
    edges.push({ from: 'judge', to: m.key, step: 11, path: curve(judge.x + 36, y, m.x - BAR_W / 2, m.y) })
    edges.push({ from: m.key, to: 'scorecard', step: 12, path: curve(m.x + BAR_W / 2, m.y, scorecard.x - NODE_W / 2, y) })
  }
  const correctness = at('answer-correctness')
  edges.push({ from: 'judge-embedding', to: 'answer-correctness', step: 11, path: curve(embedding.x + NODE_W / 2, embedY, correctness.x - BAR_W / 2, correctness.y) })
  return embedY + NODE_H / 2 + 34
}
