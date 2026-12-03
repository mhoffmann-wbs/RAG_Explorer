import { PRESETS, type Preset } from '../../../../sim/presets'
import type { ComponentId } from '../../../../sim/types'

/** Preset used by the empty state: the one that showcases the component, else a sensible default. */
const FALLBACK: Partial<Record<string, string>> = {
  memory: 'part-time',
  message: 'vacation',
  prompt: 'vacation',
  response: 'vacation',
  faithfulness: 'sick-child',
  'answer-correctness': 'first-day',
  'judge-embedding': 'first-day',
  'context-precision': 'hotel-wifi',
  'context-recall': 'part-time',
}

export function presetFor(component: string): Preset {
  return (
    PRESETS.find((p) => p.showcases === (component as ComponentId)) ??
    PRESETS.find((p) => p.id === FALLBACK[component]) ??
    PRESETS[0]
  )
}

export const tokens = (s: string) => Math.max(1, Math.round(s.length / 4))

export function searchLabel(source: 'query' | 'rewrite' | 'hyde') {
  return source === 'query' ? 'the question' : source === 'rewrite' ? 'the rewritten question' : 'the HyDE answer'
}
