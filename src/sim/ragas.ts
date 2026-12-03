// Simulated Ragas evaluation: a "judge LLM" grades one run of the pipeline against a ground truth.
// The judge's verdicts are derived from the same evidence strings the scripted LLM uses, so the
// scores move exactly when retrieval or the answer changes. The formulas are Ragas' own.
import { embed, cosine } from './embedding'
import { runPipeline } from './pipeline'
import { findPreset, PRESETS, type Preset } from './presets'
import type { Chunk, ChunkingConfig, PipelineConfig, Trace } from './types'

export type MetricId = 'faithfulness' | 'answerCorrectness' | 'contextPrecision' | 'contextRecall'

export const METRIC_IDS: MetricId[] = ['faithfulness', 'answerCorrectness', 'contextPrecision', 'contextRecall']

/** One yes/no decision of the judge LLM, with its reasoning. */
export interface JudgeCheck {
  text: string
  ok: boolean
  reason: string
  chunkId?: string
}

export interface MetricResult {
  id: MetricId
  /** 0..1, or null when the metric cannot be computed for this sample (the note says why). */
  score: number | null
  checks: JudgeCheck[]
  /** The formula with this sample's numbers filled in. */
  formula: string
  note?: string
}

/** One row of the evaluation dataset: the four columns Ragas reads. */
export interface RagasSample {
  question: string
  groundTruth: string | null
  answer: string
  contexts: Chunk[]
  /** False when the retriever is off: the dataset row has an empty contexts list. */
  retrieved: boolean
}

export interface AnswerCorrectnessParts {
  tp: JudgeCheck[]
  fp: JudgeCheck[]
  fn: JudgeCheck[]
  f1: number
  similarity: number
}

export interface RagasResult {
  sample: RagasSample
  metrics: Record<MetricId, MetricResult>
  /** Breakdown of answer correctness (null without a ground truth). */
  correctness: AnswerCorrectnessParts | null
}

/** Answer correctness = 75 % factual overlap (F1) + 25 % semantic similarity, as in Ragas. */
export const CORRECTNESS_WEIGHTS = { factual: 0.75, semantic: 0.25 }

const NOT_IN_DOCS = (p: Preset) => p.groundTruth ?? 'The handbook does not contain this information.'

/** The reference answer a human wrote for the test set. */
export function groundTruthFor(p: Preset): string {
  return p.facts.length ? [p.intro, ...p.facts.map((f) => (/[.!?]$/.test(f.text) ? f.text : f.text + '.'))].filter(Boolean).join(' ') : NOT_IN_DOCS(p)
}

const stripCitations = (s: string) => s.replace(/\s*\[[^\]]+\]/g, '').trim()
const contains = (c: Chunk, evidence: string) => c.text.toLowerCase().includes(evidence.toLowerCase())

export function ragasForTrace(trace: Trace): RagasResult {
  const preset = trace.presetId ? PRESETS.find((p) => p.id === trace.presetId) : findPreset(trace.question)
  const prompt = trace.stages.find((s) => s.id === 'prompt')
  const contexts = prompt?.id === 'prompt' ? prompt.contextChunks : []
  const retrieved = trace.config.enabled.retriever
  const sample: RagasSample = {
    question: trace.question,
    groundTruth: preset ? groundTruthFor(preset) : null,
    answer: stripCitations(trace.answer.text),
    contexts,
    retrieved,
  }
  const correctness = preset ? answerCorrectness(trace, preset) : null
  return {
    sample,
    correctness,
    metrics: {
      faithfulness: faithfulness(trace, contexts),
      answerCorrectness: correctness
        ? {
            id: 'answerCorrectness',
            score: CORRECTNESS_WEIGHTS.factual * correctness.f1 + CORRECTNESS_WEIGHTS.semantic * correctness.similarity,
            checks: [...correctness.tp, ...correctness.fp, ...correctness.fn],
            formula: `0.75 × F1 ${correctness.f1.toFixed(2)} + 0.25 × similarity ${correctness.similarity.toFixed(2)}`,
          }
        : noGroundTruth('answerCorrectness'),
      contextPrecision: preset ? contextPrecision(preset, contexts, retrieved) : noGroundTruth('contextPrecision'),
      contextRecall: preset ? contextRecall(preset, contexts, retrieved) : noGroundTruth('contextRecall'),
    },
  }
}

function noGroundTruth(id: MetricId): MetricResult {
  return { id, score: null, checks: [], formula: '–', note: 'This metric compares against a ground truth, and free-text questions have none. Pick an example question from the test set.' }
}

/** Claims in the answer that the context supports, out of all claims in the answer. */
function faithfulness(trace: Trace, contexts: Chunk[]): MetricResult {
  const claims = trace.answer.sentences.filter((s) => s.grounding !== 'meta')
  if (claims.length === 0) {
    return {
      id: 'faithfulness',
      score: null,
      checks: [],
      formula: '0 claims',
      note: 'The answer makes no factual claims (it says it does not know), so there is nothing to check. Ragas returns no score here.',
    }
  }
  const checks = claims.map((s): JudgeCheck => {
    const text = s.text.replace(/^•\s*/, '')
    const source = s.citations.map((c) => contexts.find((x) => x.id === c.chunkId)).find(Boolean)
    if (source) return { text, ok: true, chunkId: source.id, reason: `Stated in ${source.id}.` }
    return { text, ok: false, reason: contexts.length ? 'None of the context chunks says this.' : 'There was no context at all: the model made this up.' }
  })
  const ok = checks.filter((c) => c.ok).length
  return { id: 'faithfulness', score: ok / checks.length, checks, formula: `${ok} supported / ${checks.length} claims` }
}

function answerCorrectness(trace: Trace, p: Preset): AnswerCorrectnessParts {
  const answer = trace.answer
  const tp: JudgeCheck[] = []
  const fp: JudgeCheck[] = []
  const fn: JudgeCheck[] = []
  if (p.facts.length === 0) {
    // Out-of-domain question: the only correct statement is "it's not in the documents".
    if (answer.verdict === 'refused') tp.push({ text: 'The answer is not in the documents.', ok: true, reason: 'Matches the ground truth.' })
    else {
      for (const s of answer.sentences.filter((x) => x.grounding !== 'meta')) fp.push({ text: s.text, ok: false, reason: 'The ground truth says the documents do not answer this.' })
      fn.push({ text: NOT_IN_DOCS(p), ok: false, reason: 'The answer does not admit that it does not know.' })
    }
  } else {
    for (const s of answer.sentences.filter((x) => x.grounding !== 'meta')) {
      const text = s.text.replace(/^•\s*/, '')
      if (p.facts.some((f) => f.text === text)) tp.push({ text, ok: true, reason: 'Also in the ground truth.' })
      else fp.push({ text, ok: false, reason: 'Not in the ground truth.' })
    }
    for (const f of p.facts) {
      if (!tp.some((t) => t.text === f.text)) fn.push({ text: f.text, ok: false, reason: 'In the ground truth, missing from the answer.' })
    }
  }
  const denom = tp.length + 0.5 * (fp.length + fn.length)
  const f1 = denom === 0 ? 0 : tp.length / denom
  const similarity = Math.max(0, cosine(embed(stripCitations(answer.text)), embed(groundTruthFor(p))))
  return { tp, fp, fn, f1, similarity }
}

const relevantTo = (p: Preset, c: Chunk) => p.facts.filter((f) => contains(c, f.evidence))

const OUT_OF_DOMAIN_NOTE =
  'The ground truth says the documents do not contain the answer, so no chunk can be relevant. Real Ragas scores this 0, which drags the average down; we leave it out.'

/** Are the useful chunks ranked at the top? Average of precision@k at every rank that holds a relevant chunk. */
function contextPrecision(p: Preset, contexts: Chunk[], retrieved: boolean): MetricResult {
  if (p.facts.length === 0) return { id: 'contextPrecision', score: null, checks: [], formula: '–', note: OUT_OF_DOMAIN_NOTE }
  if (contexts.length === 0) {
    return { id: 'contextPrecision', score: 0, checks: [], formula: 'no contexts', note: retrieved ? 'Nothing was retrieved.' : 'The retriever is off, so the contexts list is empty.' }
  }
  let hits = 0
  let sum = 0
  const terms: string[] = []
  const checks = contexts.map((c, i): JudgeCheck => {
    const rel = relevantTo(p, c)
    if (rel.length) {
      hits++
      sum += hits / (i + 1)
      terms.push(`${hits}/${i + 1}`)
    }
    return {
      text: `#${i + 1} ${c.id}`,
      chunkId: c.id,
      ok: rel.length > 0,
      reason: rel.length ? `Useful: contains “${rel[0].evidence}”. Precision@${i + 1} = ${hits}/${i + 1}.` : 'Not useful for the ground truth.',
    }
  })
  const score = hits ? sum / hits : 0
  return { id: 'contextPrecision', score, checks, formula: hits ? `(${terms.join(' + ')}) / ${hits} relevant` : `0 relevant of ${contexts.length}` }
}

/** Share of ground-truth statements that can be found in the contexts. */
function contextRecall(p: Preset, contexts: Chunk[], retrieved: boolean): MetricResult {
  if (p.facts.length === 0) return { id: 'contextRecall', score: null, checks: [], formula: '–', note: OUT_OF_DOMAIN_NOTE }
  const checks = p.facts.map((f): JudgeCheck => {
    const c = contexts.find((x) => contains(x, f.evidence))
    return c
      ? { text: f.text, ok: true, chunkId: c.id, reason: `Found in ${c.id}.` }
      : { text: f.text, ok: false, reason: retrieved ? 'Not in any retrieved chunk.' : 'Nothing was retrieved.' }
  })
  const ok = checks.filter((c) => c.ok).length
  return { id: 'contextRecall', score: ok / checks.length, checks, formula: `${ok} found / ${checks.length} ground-truth statements` }
}

export interface TestSetRow {
  presetId: string
  result: RagasResult
}

export interface TestSetReport {
  rows: TestSetRow[]
  /** Mean per metric over the questions where it could be computed (like pandas' mean, which skips NaN). */
  means: Record<MetricId, number | null>
  /** Average prompt context size in (rough) tokens: chars / 4. */
  avgContextTokens: number
}

/** Runs every test question through a config and grades it: the notebook's "detailed" and "summary" CSV in one. */
export function evaluateTestSet(config: PipelineConfig): TestSetReport {
  const rows = PRESETS.map((p) => ({ presetId: p.id, result: ragasForTrace(runPipeline({ question: p.question, history: [], config })) }))
  const means = Object.fromEntries(
    METRIC_IDS.map((id) => {
      const xs = rows.flatMap((r) => (r.result.metrics[id].score === null ? [] : [r.result.metrics[id].score!]))
      return [id, xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null]
    }),
  ) as Record<MetricId, number | null>
  const chars = rows.reduce((n, r) => n + r.result.sample.contexts.reduce((m, c) => m + c.text.length, 0), 0)
  return { rows, means, avgContextTokens: Math.round(chars / 4 / rows.length) }
}

/** Chunk size / overlap pairs to sweep, as in CHUNKING_STRATEGY_CONFIGS (sizes in characters here). */
export const CHUNKING_EXPERIMENTS: { size: number; overlap: number }[] = [
  { size: 120, overlap: 0 },
  { size: 120, overlap: 60 },
  { size: 250, overlap: 50 },
  { size: 500, overlap: 100 },
  { size: 1000, overlap: 200 },
]

export interface ChunkingExperimentRow {
  chunking: ChunkingConfig
  report: TestSetReport
}

/** Re-runs the whole test set once per chunking config, everything else kept as in `config`. */
export function runChunkingExperiment(config: PipelineConfig): ChunkingExperimentRow[] {
  return CHUNKING_EXPERIMENTS.map(({ size, overlap }) => {
    const chunking: ChunkingConfig = { ...config.chunking, strategy: 'fixed', size, overlap }
    return { chunking, report: evaluateTestSet({ ...config, chunking }) }
  })
}
