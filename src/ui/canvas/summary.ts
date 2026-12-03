// One-line readouts shown under canvas nodes after a run.
import { getKnowledgeBase } from '../../sim/pipeline'
import { PRESETS } from '../../sim/presets'
import { METRIC_IDS, type RagasResult } from '../../sim/ragas'
import type { StageId, StageOf, Trace } from '../../sim/types'

export function stage<K extends StageId>(trace: Trace | null, id: K): StageOf<K> | undefined {
  return trace?.stages.find((s) => s.id === id) as StageOf<K> | undefined
}

const VERDICT_TEXT: Record<Trace['answer']['verdict'], string> = {
  correct: '✓ correct',
  partial: '◐ incomplete',
  wrong: '✗ wrong',
  refused: '“I don’t know”',
  hallucinated: '⚠ made up',
  unknown: 'answered',
}

export function verdictLabel(v: Trace['answer']['verdict']) {
  return VERDICT_TEXT[v]
}

export function nodeSummary(key: string, trace: Trace | null, chunkCount: number): string | null {
  if (key === 'chunking' || key === 'index') return `${chunkCount} chunks`
  if (!trace) return null
  switch (key) {
    case 'memory': {
      const s = stage(trace, 'memory')
      return s?.skipped ? 'off' : `${s?.history.length ?? 0} messages`
    }
    case 'rewrite': {
      const s = stage(trace, 'rewrite')
      if (!s || s.skipped) return null
      return s.output === s.input ? 'unchanged' : 'rewritten'
    }
    case 'hyde':
      return stage(trace, 'hyde')?.skipped ? null : 'fake answer'
    case 'embed-query': {
      const s = stage(trace, 'embedding')
      return s && !s.skipped ? `embeds ${s.source === 'query' ? 'question' : s.source}` : null
    }
    case 'retriever': {
      const s = stage(trace, 'retriever')
      return s && !s.skipped ? `top ${s.results.length}` : null
    }
    case 'reranker': {
      const s = stage(trace, 'reranker')
      if (!s || s.skipped) return null
      return `kept ${s.kept} of ${s.results.length}`
    }
    case 'prompt': {
      const s = stage(trace, 'prompt')
      return s ? `${s.contextChunks.length} chunks` : null
    }
    case 'llm':
    case 'response':
      return verdictLabel(trace.answer.verdict)
  }
  return null
}

export function chunkCountFor(trace: Trace | null, fallbackCfg: Parameters<typeof getKnowledgeBase>[0]) {
  return getKnowledgeBase(trace?.config.chunking ?? fallbackCfg).chunks.length
}

/** Readouts for the evaluation lane (metric bars show their score themselves). */
export function evalSummary(key: string, ragas: RagasResult | null): string | null {
  if (key === 'testset') return `${PRESETS.length} questions`
  if (!ragas) return null
  switch (key) {
    case 'dataset':
      return ragas.sample.groundTruth ? '1 row' : 'no ground truth'
    case 'judge-embedding':
      return ragas.correctness ? `similarity ${ragas.correctness.similarity.toFixed(2)}` : null
    case 'scorecard': {
      const scores = METRIC_IDS.flatMap((id) => (ragas.metrics[id].score === null ? [] : [ragas.metrics[id].score!]))
      return scores.length ? `mean ${(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)}` : null
    }
  }
  return null
}

/** Colour band for a 0..1 score. */
export function scoreTone(score: number): 'good' | 'mid' | 'low' {
  return score >= 0.8 ? 'good' : score >= 0.5 ? 'mid' : 'low'
}
