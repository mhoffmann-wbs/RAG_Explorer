// Registry of per-node "playground" views shown in the inspector's Explore tab.
// Each view gets the current trace (null before the first question) and may change the config.
import type { ComponentType } from 'react'
import type { PipelineConfig, Trace } from '../../../sim/types'
import type { NodeId } from '../../state'
import { DATA_VIEWS } from './dataViews'
import { EVAL_VIEWS } from './evalViews'
import { QUERY_VIEWS } from './queryViews'

export interface ViewProps {
  trace: Trace | null
  config: PipelineConfig
  setConfig: (c: PipelineConfig) => void
  ask: (question: string) => void
}

export type ViewRegistry = Partial<Record<NodeId, ComponentType<ViewProps>>>

export const VIEWS: ViewRegistry = { ...DATA_VIEWS, ...QUERY_VIEWS, ...EVAL_VIEWS }
