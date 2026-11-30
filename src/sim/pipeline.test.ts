import { describe, expect, test } from 'vitest'
import { DEFAULT_CONFIG, runPipeline } from './pipeline'
import type { PipelineConfig, ToggleableId } from './types'

function cfg(enabled: Partial<Record<ToggleableId, boolean>> = {}, extra: Partial<PipelineConfig> = {}): PipelineConfig {
  return { ...DEFAULT_CONFIG, ...extra, enabled: { ...DEFAULT_CONFIG.enabled, ...enabled } }
}

const run = (question: string, config: PipelineConfig) => runPipeline({ question, history: [], config })
const contextIds = (question: string, config: PipelineConfig) => {
  const stage = run(question, config).stages.find((s) => s.id === 'prompt')
  return stage?.id === 'prompt' ? stage.contextChunks.map((c) => c.id) : []
}

describe('preset questions demonstrate their component', () => {
  test('vacation: retriever on → correct, off → hallucinated', () => {
    expect(run('How many vacation days do I get?', cfg()).answer.verdict).toBe('correct')
    expect(run('How many vacation days do I get?', cfg({ retriever: false })).answer.verdict).toBe('hallucinated')
  })

  test('part-timers: needs memory + rewrite', () => {
    const q = 'And what about part-timers?'
    expect(run(q, cfg({ memory: false })).answer.verdict).toBe('wrong')
    expect(run(q, cfg({ memory: true, rewrite: false })).answer.verdict).toBe('refused')
    expect(contextIds(q, cfg({ rewrite: false }))).not.toContain('leave#2')
    expect(run(q, cfg({ memory: true, rewrite: true })).answer.verdict).toBe('correct')
  })

  test('sick child: needs HyDE (reranking alone does not help)', () => {
    const q = 'Can I stay home tomorrow? My little one woke up with red spots all over.'
    expect(run(q, cfg()).answer.verdict).toBe('wrong')
    expect(run(q, cfg({ reranker: true })).answer.verdict).not.toBe('correct')
    expect(run(q, cfg({ hyde: true })).answer.verdict).toBe('correct')
  })

  test('hotel wifi: needs the reranker', () => {
    const q = 'Is it safe to use the hotel Wi-Fi for work?'
    expect(run(q, cfg()).answer.verdict).toBe('refused')
    expect(run(q, cfg({ reranker: true })).answer.verdict).toBe('correct')
  })

  test('first day: small fixed chunks break the list', () => {
    const q = 'What do I need to bring on my first day?'
    expect(run(q, cfg()).answer.verdict).toBe('correct')
    const fixed = cfg({}, { chunking: { strategy: 'fixed', size: 150, overlap: 0, semanticThreshold: 0.5 } })
    expect(run(q, fixed).answer.verdict).toBe('partial')
  })

  test('ceo: refuses with RAG, hallucinates without', () => {
    expect(run('Who is the CEO of Lumora Labs?', cfg()).answer.verdict).toBe('refused')
    expect(run('Who is the CEO of Lumora Labs?', cfg({ retriever: false })).answer.verdict).toBe('hallucinated')
  })
})

describe('pipeline mechanics', () => {
  test('context size equals topK, with or without reranker', () => {
    expect(contextIds('How many vacation days do I get?', cfg())).toHaveLength(3)
    expect(contextIds('How many vacation days do I get?', cfg({ reranker: true }, { topK: 2 }))).toHaveLength(2)
  })

  test('stages are always reported in order', () => {
    const ids = run('hello', cfg()).stages.map((s) => s.id)
    expect(ids).toEqual(['memory', 'rewrite', 'hyde', 'embedding', 'retriever', 'reranker', 'prompt', 'llm'])
  })

  test('free-text questions quote context sentences with citations', () => {
    const a = run('How much is the meal allowance per travel day?', cfg()).answer
    expect(a.sentences[0].citations.length).toBeGreaterThan(0)
    expect(a.text).toContain('28 euros')
  })
})
