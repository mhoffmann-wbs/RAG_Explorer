import { useMemo, useState, type ReactNode } from 'react'
import { PRESETS } from '../../../../sim/presets'
import {
  CORRECTNESS_WEIGHTS,
  evaluateTestSet,
  groundTruthFor,
  METRIC_IDS,
  ragasForTrace,
  runChunkingExperiment,
  type JudgeCheck,
  type MetricId,
  type MetricResult,
  type RagasResult,
} from '../../../../sim/ragas'
import { embed } from '../../../../sim/embedding'
import { VectorBars } from '../../../viz/VectorBars'
import type { ViewProps } from '..'
import { scoreTone } from '../../../canvas/summary'
import type { EvalNodeId } from '../../../state'
import { Callout, ChunkPreview, EmptyState, OffNote } from '../query/shared'
import './eval.css'

type Column = 'question' | 'answer' | 'contexts' | 'ground_truth'

const COLUMNS: Column[] = ['question', 'answer', 'contexts', 'ground_truth']

/** Which dataset columns each metric reads, and what the judge is asked. */
const METRIC_INFO: Record<MetricId, { label: string; reads: Column[]; asks: string; embeddings?: boolean }> = {
  faithfulness: { label: 'Faithfulness', reads: ['answer', 'contexts'], asks: 'Can each claim in the answer be inferred from the contexts?' },
  answerCorrectness: {
    label: 'Answer correctness',
    reads: ['answer', 'ground_truth'],
    asks: 'Which statements appear in both the answer and the ground truth, in only one of them?',
    embeddings: true,
  },
  contextPrecision: { label: 'Context precision', reads: ['question', 'contexts', 'ground_truth'], asks: 'Was this chunk useful for arriving at the ground truth?' },
  contextRecall: { label: 'Context recall', reads: ['contexts', 'ground_truth'], asks: 'Can this ground-truth statement be found in the contexts?' },
}

const fmt = (x: number | null) => (x === null ? 'n/a' : x.toFixed(2))

function Score({ value }: { value: number | null }) {
  return <span className={'ev-score ' + (value === null ? 'na' : scoreTone(value))}>{fmt(value)}</span>
}

function ColumnChips({ cols }: { cols: Column[] }) {
  return (
    <span className="ev-cols">
      {COLUMNS.map((c) => (
        <code key={c} className={cols.includes(c) ? 'on' : ''}>
          {c}
        </code>
      ))}
    </span>
  )
}

export function TestSetView({ trace, ask }: ViewProps) {
  return (
    <div className="q-view">
      <p className="q-note muted">
        Each test question comes with a ground truth: the answer a human expert wrote. Click a question to send it through the pipeline and have it graded.
      </p>
      <div className="ev-testset">
        {PRESETS.map((p) => (
          <button key={p.id} className={'ev-tq card' + (trace?.presetId === p.id ? ' current' : '')} onClick={() => ask(p.question)}>
            <span className="ev-tq-q">{p.question}</span>
            <span className="ev-tq-gt">
              <b>Ground truth:</b> {groundTruthFor(p)}
            </span>
            {p.facts.length === 0 && <span className="q-tag">out of domain: the right answer is “I don't know”</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export function DatasetView({ trace, ask }: ViewProps) {
  const ragas = useMemo(() => (trace ? ragasForTrace(trace) : null), [trace])
  if (!ragas) return <EmptyState component="dataset" ask={ask} text="Ragas grades one row per test question: the question, the pipeline's answer, the retrieved contexts and the ground truth." />
  const { sample } = ragas
  return (
    <div className="q-view">
      <p className="q-note muted">One row of the evaluation dataset. Two columns come from the test set, two from running the question through the pipeline.</p>
      <div className="ev-row">
        <Cell name="question" from="test set">
          {sample.question}
        </Cell>
        <Cell name="ground_truth" from="test set">
          {sample.groundTruth ?? <span className="muted">None. Free-text questions have no reference answer, so only faithfulness can be graded.</span>}
        </Cell>
        <Cell name="answer" from="pipeline (Response)">
          {sample.answer}
        </Cell>
        <Cell name="contexts" from="pipeline (chunks in the prompt)">
          {sample.contexts.length === 0 ? (
            <span className="muted">[ ] {sample.retrieved ? 'Nothing was retrieved.' : 'Empty: the retriever is off.'}</span>
          ) : (
            <div className="ev-ctx">
              {sample.contexts.map((c) => (
                <ChunkPreview key={c.id} id={c.id} title={c.docTitle} text={c.text} />
              ))}
            </div>
          )}
        </Cell>
      </div>
      <Callout>
        <p>
          In Python: <code>Dataset.from_dict({'{'}"question": [...], "answer": [...], "contexts": [[...]], "ground_truth": [...]{'}'})</code>, filled by sending each test
          question through the query engine and keeping <code>response.source_nodes</code> as the contexts.
        </p>
      </Callout>
    </div>
  )
}

function Cell({ name, from, children }: { name: Column; from: string; children: ReactNode }) {
  return (
    <div className="ev-cell card">
      <p className="ev-cell-head">
        <code>{name}</code>
        <span className="muted">from {from}</span>
      </p>
      <div className="q-io-text">{children}</div>
    </div>
  )
}

export function JudgeView({ trace }: ViewProps) {
  const ragas = useMemo(() => (trace ? ragasForTrace(trace) : null), [trace])
  return (
    <div className="q-view">
      <p className="q-note muted">Each metric reads a different set of columns and asks the judge a different question.</p>
      <table className="q-table ev-matrix">
        <thead>
          <tr>
            <th>Metric</th>
            {COLUMNS.map((c) => (
              <th key={c}>{c}</th>
            ))}
            <th>{ragas ? 'Verdicts (this run)' : 'Judge asks'}</th>
          </tr>
        </thead>
        <tbody>
          {METRIC_IDS.map((id) => {
            const info = METRIC_INFO[id]
            const m = ragas?.metrics[id]
            return (
              <tr key={id}>
                <td>
                  <b>{info.label}</b>
                  {info.embeddings && <span className="muted"> + embeddings</span>}
                </td>
                {COLUMNS.map((c) => (
                  <td key={c} className="ev-tick">
                    {info.reads.includes(c) ? '●' : ''}
                  </td>
                ))}
                <td>
                  {m ? (
                    <>
                      {m.checks.filter((x) => x.ok).length} ✓ · {m.checks.filter((x) => !x.ok).length} ✗ → <Score value={m.score} />
                    </>
                  ) : (
                    <span className="muted">{info.asks}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Callout tone="warn">
        <p>
          <b>Who judges the judge?</b> Use a different, more capable model than the one you are testing. A model grading its own answers tends to miss its own blind
          spots and score itself higher. And because the judge is an LLM, scores wobble a little from run to run.
        </p>
      </Callout>
      <Callout>
        <p>
          <b>Rate limits.</b> Every metric is several LLM calls per question. Evaluating the whole dataset at once can hit the API's rate limit, so the notebook
          evaluates row by row with a short pause in between.
        </p>
      </Callout>
    </div>
  )
}

export function JudgeEmbeddingView({ trace, ask }: ViewProps) {
  const ragas = useMemo(() => (trace ? ragasForTrace(trace) : null), [trace])
  if (!ragas) return <EmptyState component="judge-embedding" ask={ask} text="Embeds the answer and the ground truth and compares them in meaning, for answer correctness." />
  const { answer, groundTruth } = ragas.sample
  if (!ragas.correctness || !groundTruth) {
    return (
      <div className="q-view">
        <OffNote title="Nothing to compare">This free-text question has no ground truth, so the embedding model is not used and answer correctness has no score.</OffNote>
      </div>
    )
  }
  const a = embed(answer)
  const g = embed(groundTruth)
  const sim = ragas.correctness.similarity
  return (
    <div className="q-view">
      <div className="ev-hero card">
        <Score value={sim} />
        <div>
          <p className="ev-formula">cosine(answer, ground_truth) = {sim.toFixed(2)}</p>
          <p className="q-note muted">
            Reads <ColumnChips cols={['answer', 'ground_truth']} /> · counts {CORRECTNESS_WEIGHTS.semantic * 100} % of answer correctness
          </p>
        </div>
      </div>
      <div className="card ev-group">
        <p className="section-title">answer</p>
        <p className="q-note">{answer}</p>
        <p className="section-title">ground_truth</p>
        <p className="q-note">{groundTruth}</p>
      </div>
      <div>
        <p className="section-title">Answer vector (bars) vs. ground-truth vector (outlines)</p>
        <VectorBars vector={a} compare={g} compareLabel="ground truth" />
      </div>
      <Callout>
        <p>
          <b>Not the pipeline's embedder.</b> This model belongs to the evaluator. Here it reuses the toy model so you can read its dimensions, but switching the
          pipeline's Embedding or Retriever off does not change it.
        </p>
      </Callout>
    </div>
  )
}

export const FaithfulnessView = (p: ViewProps) => <MetricView {...p} metric="faithfulness" node="faithfulness" />
export const AnswerCorrectnessView = (p: ViewProps) => <MetricView {...p} metric="answerCorrectness" node="answer-correctness" />
export const ContextPrecisionView = (p: ViewProps) => <MetricView {...p} metric="contextPrecision" node="context-precision" />
export const ContextRecallView = (p: ViewProps) => <MetricView {...p} metric="contextRecall" node="context-recall" />

function MetricView({ trace, ask, metric: id, node }: ViewProps & { metric: MetricId; node: EvalNodeId }) {
  const ragas = useMemo(() => (trace ? ragasForTrace(trace) : null), [trace])
  const info = METRIC_INFO[id]
  if (!ragas) return <EmptyState component={node} ask={ask} text={`${info.label}: ${info.asks}`} />
  const m = ragas.metrics[id]
  return (
    <div className="q-view">
      <div className="ev-hero card">
        <Score value={m.score} />
        <div>
          <p className="ev-formula">{m.formula}</p>
          <p className="q-note muted">
            Reads <ColumnChips cols={info.reads} />
            {info.embeddings && ' + an embedding model'}
          </p>
        </div>
      </div>
      {m.note && <OffNote title={m.score === null ? 'No score' : 'Note'}>{m.note}</OffNote>}
      {id === 'answerCorrectness' && ragas.correctness ? <CorrectnessDetail ragas={ragas} /> : m.checks.length > 0 && <Checks metric={m} asks={info.asks} />}
    </div>
  )
}

function Checks({ metric, asks }: { metric: MetricResult; asks: string }) {
  return (
    <div>
      <p className="section-title">The judge's verdicts</p>
      <p className="q-note muted">{asks}</p>
      <ul className="ev-checks">
        {metric.checks.map((c, i) => (
          <CheckRow key={i} check={c} />
        ))}
      </ul>
    </div>
  )
}

function CheckRow({ check }: { check: JudgeCheck }) {
  return (
    <li className={check.ok ? 'ok' : 'no'}>
      <span className="ev-mark">{check.ok ? '✓' : '✗'}</span>
      <span>
        {check.text}
        <span className="muted ev-reason"> {check.reason}</span>
      </span>
    </li>
  )
}

function CorrectnessDetail({ ragas }: { ragas: RagasResult }) {
  const c = ragas.correctness!
  const groups: [string, string, JudgeCheck[]][] = [
    ['TP', 'In the answer and in the ground truth', c.tp],
    ['FP', 'In the answer only', c.fp],
    ['FN', 'In the ground truth only', c.fn],
  ]
  return (
    <div className="q-view">
      <div className="ev-groups">
        {groups.map(([tag, label, items]) => (
          <div key={tag} className="ev-group card">
            <p className="section-title">
              {tag} · {label} ({items.length})
            </p>
            {items.length === 0 ? (
              <p className="muted q-note">none</p>
            ) : (
              <ul className="ev-checks">
                {items.map((x, i) => (
                  <CheckRow key={i} check={x} />
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <table className="q-table">
        <tbody>
          <tr>
            <td>Factual F1 = TP / (TP + ½ (FP + FN))</td>
            <td>
              {c.tp.length} / ({c.tp.length} + ½ ({c.fp.length} + {c.fn.length})) = <b>{c.f1.toFixed(2)}</b>
            </td>
            <td>× {CORRECTNESS_WEIGHTS.factual}</td>
          </tr>
          <tr>
            <td>Semantic similarity (cosine of the answer and ground-truth embeddings)</td>
            <td>
              <b>{c.similarity.toFixed(2)}</b>
            </td>
            <td>× {CORRECTNESS_WEIGHTS.semantic}</td>
          </tr>
          <tr>
            <td>
              <b>Answer correctness</b>
            </td>
            <td colSpan={2}>
              <Score value={ragas.metrics.answerCorrectness.score} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function ScorecardView({ trace, config, setConfig, ask }: ViewProps) {
  const ragas = useMemo(() => (trace ? ragasForTrace(trace) : null), [trace])
  const report = useMemo(() => evaluateTestSet(config), [config])
  const [experiment, setExperiment] = useState(false)
  const sweep = useMemo(() => (experiment ? runChunkingExperiment(config) : null), [experiment, config])
  const sameChunking = (c: typeof config.chunking) => JSON.stringify(c) === JSON.stringify(config.chunking)

  return (
    <div className="q-view">
      {ragas && (
        <div>
          <p className="section-title">This question</p>
          <div className="ev-bars">
            {METRIC_IDS.map((id) => (
              <MetricBar key={id} label={METRIC_INFO[id].label} value={ragas.metrics[id].score} />
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="section-title">Whole test set, current setup</p>
        <p className="q-note muted">Every test question is run and graded. Click a row to run that question. n/a scores are left out of the mean.</p>
        <div className="ev-table-wrap">
          <table className="q-table ev-report clickable">
            <thead>
              <tr>
                <th>Question</th>
                {METRIC_IDS.map((id) => (
                  <th key={id}>{METRIC_INFO[id].label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => {
                const p = PRESETS.find((x) => x.id === r.presetId)!
                return (
                  <tr key={r.presetId} className={trace?.presetId === r.presetId ? 'current' : ''} onClick={() => ask(p.question)}>
                    <td>{p.question}</td>
                    {METRIC_IDS.map((id) => (
                      <td key={id}>
                        <Score value={r.result.metrics[id].score} />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>
                  <b>Mean</b>
                </td>
                {METRIC_IDS.map((id) => (
                  <td key={id}>
                    <Score value={report.means[id]} />
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div>
        <p className="section-title">Experiment: chunk size and overlap</p>
        <p className="q-note muted">
          Re-run the whole test set with fixed-size chunks of different sizes (in characters), keeping everything else as it is now. Then pick the setting with the
          best scores at a context size you can afford.
        </p>
        {!sweep ? (
          <button className="btn primary" onClick={() => setExperiment(true)}>
            Run chunking experiment
          </button>
        ) : (
          <div className="ev-table-wrap">
            <table className="q-table ev-report">
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Overlap</th>
                  {METRIC_IDS.map((id) => (
                    <th key={id}>{METRIC_INFO[id].label}</th>
                  ))}
                  <th>Context (tokens)</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sweep.map((row) => (
                  <tr key={`${row.chunking.size}-${row.chunking.overlap}`} className={sameChunking(row.chunking) ? 'current' : ''}>
                    <td>{row.chunking.size}</td>
                    <td>{row.chunking.overlap}</td>
                    {METRIC_IDS.map((id) => (
                      <td key={id}>
                        <Score value={row.report.means[id]} />
                      </td>
                    ))}
                    <td>{row.report.avgContextTokens}</td>
                    <td>
                      {sameChunking(row.chunking) ? (
                        <span className="q-tag ok">in use</span>
                      ) : (
                        <button className="btn ev-use" onClick={() => setConfig({ ...config, chunking: row.chunking })}>
                          Use
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function MetricBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="ev-bar">
      <span>{label}</span>
      <span className="ev-bar-track">{value !== null && <span className={'ev-bar-fill ' + scoreTone(value)} style={{ width: `${value * 100}%` }} />}</span>
      <Score value={value} />
    </div>
  )
}
