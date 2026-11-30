// Runs every preset question through a config and scores it: the scoreboard behind setup comparisons.
import { runPipeline } from './pipeline'
import { PRESETS, type Preset } from './presets'
import { sentenceSpans } from './text'
import type { Answer, Chunk, PipelineConfig } from './types'

export interface QuestionResult {
  presetId: string
  verdict: Answer['verdict']
  pass: boolean
  contextTokens: number
  /** Share of context text that is actually about the answer (null: no context, or no answer exists). */
  precision: number | null
}

export interface Evaluation {
  results: QuestionResult[]
  passed: number
  total: number
  /** Average prompt context size in (rough) tokens: chars / 4. */
  avgContextTokens: number
  /** Average context precision over questions that have an answer and got context (null if none). */
  precision: number | null
  /** LLM calls per question: the answer, plus rewrite and HyDE if on. */
  llmCalls: number
}

/** A question passes when the answer is correct, or — if the handbook has no answer — when the bot says so. */
export function passes(preset: Preset, verdict: Answer['verdict']): boolean {
  return preset.facts.length === 0 ? verdict === 'refused' : verdict === 'correct'
}

export function evaluate(config: PipelineConfig): Evaluation {
  const results = PRESETS.map((p) => {
    const trace = runPipeline({ question: p.question, history: [], config })
    const prompt = trace.stages.find((s) => s.id === 'prompt')
    const context = prompt?.id === 'prompt' ? prompt.contextChunks : []
    const chars = context.reduce((n, c) => n + c.text.length, 0)
    const evidence = p.facts.map((f) => f.evidence.toLowerCase())
    return {
      presetId: p.id,
      verdict: trace.answer.verdict,
      pass: passes(p, trace.answer.verdict),
      contextTokens: Math.round(chars / 4),
      precision: chars && evidence.length ? relevantChars(context, evidence) / chars : null,
    }
  })
  const precisions = results.flatMap((r) => (r.precision === null ? [] : [r.precision]))
  const e = config.enabled
  return {
    results,
    passed: results.filter((r) => r.pass).length,
    total: results.length,
    avgContextTokens: Math.round(results.reduce((n, r) => n + r.contextTokens, 0) / results.length),
    precision: precisions.length ? precisions.reduce((a, b) => a + b, 0) / precisions.length : null,
    llmCalls: 1 + (e.retriever && e.rewrite ? 1 : 0) + (e.retriever && e.hyde ? 1 : 0),
  }
}

/** Characters of context that sit in sentences containing part of the answer. */
function relevantChars(context: Chunk[], evidence: string[]): number {
  let n = 0
  for (const c of context) {
    for (const s of sentenceSpans(c.text)) {
      const sentence = c.text.slice(s.start, s.end).toLowerCase()
      if (evidence.some((e) => sentence.includes(e))) n += s.end - s.start
    }
  }
  return n
}
