import { useCallback, useMemo, useReducer } from 'react'
import { DEFAULT_CONFIG, historyFor, runPipeline } from '../sim/pipeline'
import type { ChatTurn, ComponentId, PipelineConfig, Trace } from '../sim/types'

/** The Ragas evaluation lane: test set, dataset row, judge LLM and embeddings, the four metrics and the scorecard. */
export type EvalNodeId =
  | 'testset'
  | 'dataset'
  | 'judge'
  | 'judge-embedding'
  | 'faithfulness'
  | 'answer-correctness'
  | 'context-precision'
  | 'context-recall'
  | 'scorecard'

/** Everything on the canvas that can be selected: pipeline components, the data/IO nodes and the evaluation lane. */
export type NodeId = ComponentId | 'docs' | 'index' | 'message' | 'response' | EvalNodeId

export interface AppState {
  config: PipelineConfig
  /** Second config, only used in A/B compare mode. */
  configB: PipelineConfig
  compare: boolean
  history: ChatTurn[]
  trace: Trace | null
  traceB: Trace | null
  selected: NodeId
}

type Action =
  | { type: 'setConfig'; config: PipelineConfig; side?: 'A' | 'B' }
  | { type: 'select'; node: NodeId }
  | { type: 'ask'; question: string }
  | { type: 'rerun' }
  | { type: 'clearChat' }
  | { type: 'setCompare'; on: boolean }

const initial: AppState = {
  config: DEFAULT_CONFIG,
  configB: { ...DEFAULT_CONFIG, enabled: { ...DEFAULT_CONFIG.enabled, reranker: true } },
  compare: false,
  history: [],
  trace: null,
  traceB: null,
  selected: 'message',
}

function run(state: AppState, question: string, history: ChatTurn[]): { trace: Trace; traceB: Trace | null } {
  return {
    trace: runPipeline({ question, history, config: state.config }),
    traceB: state.compare ? runPipeline({ question, history, config: state.configB }) : null,
  }
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setConfig': {
      const next = action.side === 'B' ? { ...state, configB: action.config } : { ...state, config: action.config }
      // Re-run the current question so the user immediately sees the effect of a change.
      return next.trace ? { ...next, ...rerun(next) } : next
    }
    case 'select':
      return { ...state, selected: action.node }
    case 'ask': {
      const history = historyFor(action.question, state.history)
      const result = run(state, action.question, history)
      const turns: ChatTurn[] = [
        { role: 'user', text: action.question },
        { role: 'assistant', text: result.trace.answer.text },
      ]
      return { ...state, ...result, history: [...history, ...turns] }
    }
    case 'rerun':
      return state.trace ? { ...state, ...rerun(state) } : state
    case 'clearChat':
      return { ...state, history: [], trace: null, traceB: null }
    case 'setCompare': {
      const next = { ...state, compare: action.on }
      return next.trace ? { ...next, ...rerun(next) } : next
    }
  }
}

/**
 * Re-run the last question against the history as it was *before* that question was asked,
 * and replace the last assistant message with the new answer.
 */
function rerun(state: AppState): Pick<AppState, 'trace' | 'traceB' | 'history'> {
  const q = state.trace!.question
  const before = state.history.slice(0, -2)
  const result = run(state, q, before)
  return { ...result, history: [...before, { role: 'user', text: q }, { role: 'assistant', text: result.trace.answer.text }] }
}

export function useAppState() {
  const [state, dispatch] = useReducer(reducer, initial)
  const actions = useMemo(
    () => ({
      setConfig: (config: PipelineConfig, side: 'A' | 'B' = 'A') => dispatch({ type: 'setConfig', config, side }),
      select: (node: NodeId) => dispatch({ type: 'select', node }),
      ask: (question: string) => dispatch({ type: 'ask', question }),
      clearChat: () => dispatch({ type: 'clearChat' }),
      setCompare: (on: boolean) => dispatch({ type: 'setCompare', on }),
    }),
    [],
  )
  const toggle = useCallback(
    (id: keyof PipelineConfig['enabled'], side: 'A' | 'B' = 'A') => {
      const cfg = side === 'B' ? state.configB : state.config
      actions.setConfig({ ...cfg, enabled: { ...cfg.enabled, [id]: !cfg.enabled[id] } }, side)
    },
    [state.config, state.configB, actions],
  )
  return { state, ...actions, toggle }
}

export type AppActions = Omit<ReturnType<typeof useAppState>, 'state'>
