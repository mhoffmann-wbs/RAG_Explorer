import { describe, expect, test } from 'vitest'
import { DEFAULT_CONFIG, runPipeline } from './pipeline'
import { evaluateTestSet, groundTruthFor, ragasForTrace, runChunkingExperiment } from './ragas'
import { PRESETS } from './presets'
import { SETUPS } from './setups'
import type { PipelineConfig } from './types'

const setup = (id: string) => SETUPS.find((s) => s.id === id)!.config
const grade = (presetId: string, config: PipelineConfig) =>
  ragasForTrace(runPipeline({ question: PRESETS.find((p) => p.id === presetId)!.question, history: [], config })).metrics
const withOn = (patch: Partial<PipelineConfig['enabled']>): PipelineConfig => ({ ...DEFAULT_CONFIG, enabled: { ...DEFAULT_CONFIG.enabled, ...patch } })

describe('ragas metrics for single runs', () => {
  test('without retrieval the answer is unfaithful and nothing is recalled', () => {
    const m = grade('vacation', withOn({ retriever: false }))
    expect(m.faithfulness.score).toBe(0)
    expect(m.contextRecall.score).toBe(0)
    expect(m.contextPrecision.score).toBe(0)
  })

  test('a distractor answer is faithful but not correct (sick child without HyDE)', () => {
    const m = grade('sick-child', DEFAULT_CONFIG)
    expect(m.faithfulness.score).toBe(1)
    expect(m.answerCorrectness.score!).toBeLessThan(0.3)
    expect(grade('sick-child', withOn({ hyde: true })).answerCorrectness.score!).toBeGreaterThan(0.9)
  })

  test('the judge embedding gives partial credit by topic, not by correctness', () => {
    const correctness = (presetId: string) =>
      ragasForTrace(runPipeline({ question: PRESETS.find((p) => p.id === presetId)!.question, history: [], config: DEFAULT_CONFIG })).correctness!
    // Wrong but on topic: no matching statement, some similarity.
    expect(correctness('part-time').f1).toBe(0)
    expect(correctness('part-time').similarity).toBeGreaterThan(0.2)
    // Right but with no topic words: full F1, no similarity, so correctness stops at 0.75.
    expect(correctness('ceo').f1).toBe(1)
    expect(correctness('ceo').similarity).toBe(0)
  })

  test('the reranker raises context recall for the hotel Wi-Fi question', () => {
    expect(grade('hotel-wifi', DEFAULT_CONFIG).contextRecall.score).toBe(0)
    expect(grade('hotel-wifi', withOn({ reranker: true })).contextRecall.score).toBe(1)
  })

  test('query rewriting raises context recall for the part-timer follow-up', () => {
    expect(grade('part-time', DEFAULT_CONFIG).contextRecall.score).toBe(0)
    expect(grade('part-time', withOn({ rewrite: true })).contextRecall.score).toBe(1)
  })

  test('tiny chunks lose part of the first-day list', () => {
    expect(grade('first-day', setup('naive')).contextRecall.score).toBe(1)
    expect(grade('first-day', setup('tiny-chunks')).contextRecall.score!).toBeLessThan(0.5)
  })

  test('context precision rewards relevant chunks at the top', () => {
    const m = grade('part-time', setup('big-k'))
    expect(m.contextRecall.score).toBe(1)
    expect(m.contextPrecision.score!).toBeLessThan(0.5)
  })

  test('out-of-domain question: "I don\'t know" is correct, context metrics are left out', () => {
    const m = grade('ceo', DEFAULT_CONFIG)
    expect(m.answerCorrectness.score!).toBeGreaterThanOrEqual(0.75)
    expect(m.faithfulness.score).toBeNull()
    expect(m.contextRecall.score).toBeNull()
    expect(grade('ceo', withOn({ retriever: false })).answerCorrectness.score!).toBeLessThan(0.25)
  })

  test('free-text questions have no ground truth, but faithfulness still works', () => {
    const r = ragasForTrace(runPipeline({ question: 'Can I expense a train ticket?', history: [], config: DEFAULT_CONFIG }))
    expect(r.sample.groundTruth).toBeNull()
    expect(r.metrics.answerCorrectness.score).toBeNull()
  })

  test('every preset has a ground truth', () => {
    for (const p of PRESETS) expect(groundTruthFor(p).length).toBeGreaterThan(20)
  })
})

describe('ragas test-set averages tell the same story as the scoreboard', () => {
  const means = (id: string) => evaluateTestSet(setup(id)).means

  test('LLM only < naive < rewrite + rerank < advanced on answer correctness', () => {
    const ac = ['llm-only', 'naive', 'rewrite-rerank', 'advanced'].map((id) => means(id).answerCorrectness!)
    for (let i = 1; i < ac.length; i++) expect(ac[i]).toBeGreaterThan(ac[i - 1])
  })

  test('advanced RAG retrieves everything, with useful chunks on top', () => {
    const m = means('advanced')
    expect(m.contextRecall).toBe(1)
    expect(m.contextPrecision).toBe(1)
  })

  test('brute force recalls everything but ranks noise in between', () => {
    expect(means('big-k').contextRecall).toBe(1)
    expect(means('big-k').contextPrecision!).toBeLessThan(means('advanced').contextPrecision!)
  })
})

describe('chunking experiment', () => {
  test('small chunks recall less than medium ones, large ones cost more context', () => {
    const rows = runChunkingExperiment(setup('naive'))
    const at = (size: number) => rows.find((r) => r.chunking.size === size)!.report
    expect(at(120).means.contextRecall!).toBeLessThan(at(500).means.contextRecall!)
    expect(at(1000).avgContextTokens).toBeGreaterThan(at(500).avgContextTokens)
  })
})
