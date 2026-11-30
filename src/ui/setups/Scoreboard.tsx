import { useMemo, useState } from 'react'
import { evaluate, type Evaluation } from '../../sim/evaluate'
import { PRESETS } from '../../sim/presets'
import { findSetup, SETUPS } from '../../sim/setups'
import type { Answer, PipelineConfig } from '../../sim/types'
import { verdictLabel } from '../canvas/summary'
import './setups.css'

interface Props {
  config: PipelineConfig
  /** Apply a setup; with a question, also ask it so the run can be inspected. */
  onApply: (config: PipelineConfig, question?: string) => void
  onClose: () => void
}

interface Row {
  id: string
  name: string
  description: string
  config: PipelineConfig
  ev: Evaluation
}

const ICON: Record<Answer['verdict'], string> = {
  correct: '✓',
  partial: '◐',
  wrong: '✗',
  refused: '∅',
  hallucinated: '⚠',
  unknown: '?',
}

const SHORT_Q: Record<string, string> = {
  vacation: 'Vacation days',
  'part-time': 'Part-timers (follow-up)',
  'sick-child': 'Sick child',
  'hotel-wifi': 'Hotel Wi-Fi',
  'first-day': 'First day',
  ceo: 'CEO (not in docs)',
}

type Sort = 'list' | 'score'

/** Every setup × every example question, plus what each setup costs. */
export function Scoreboard({ config, onApply, onClose }: Props) {
  const [sort, setSort] = useState<Sort>('list')
  const custom = !findSetup(config)
  const rows = useMemo<Row[]>(() => {
    const list: Row[] = SETUPS.map((s) => ({ ...s, ev: evaluate(s.config) }))
    if (custom) list.unshift({ id: 'custom', name: 'Your setup', description: 'The settings currently in the flow chart.', config, ev: evaluate(config) })
    return list
  }, [config, custom])
  const sorted = sort === 'list' ? rows : [...rows].sort((a, b) => b.ev.passed - a.ev.passed || a.ev.avgContextTokens - b.ev.avgContextTokens)
  const maxTokens = Math.max(...rows.map((r) => r.ev.avgContextTokens), 1)
  const currentId = findSetup(config)?.id ?? 'custom'

  return (
    <div className="scoreboard">
      <header className="sb-head">
        <div>
          <p className="section-title">Scoreboard</p>
          <p className="muted">
            Every setup answers all six example questions. A good setup gets the answers right <em>and</em> keeps the prompt small and on-topic. Click a row to
            use that setup, or a cell to watch that exact run.
          </p>
        </div>
        <div className="sb-actions">
          <label className="muted">
            Sort{' '}
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="list">as listed</option>
              <option value="score">best first</option>
            </select>
          </label>
          <button className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      <div className="sb-table-wrap">
        <table className="sb-table">
          <thead>
            <tr>
              <th className="sb-setup">Setup</th>
              {PRESETS.map((p) => (
                <th key={p.id} className="sb-q" title={p.question}>
                  {SHORT_Q[p.id] ?? p.question}
                </th>
              ))}
              <th title="Example questions answered correctly (for the CEO question: saying “I don't know”)">Score</th>
              <th title="Share of the context text that is actually about the answer. Higher = less noise for the LLM.">Precision</th>
              <th title="Average size of the retrieved context, in tokens (≈ 4 characters each). Bigger = slower and more expensive.">Context</th>
              <th title="LLM calls per question: the answer, plus query rewriting and HyDE if on.">LLM calls</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id} className={r.id === currentId ? 'current' : ''} onClick={() => onApply(r.config)}>
                <td className="sb-setup">
                  <b>{r.name}</b>
                  {r.id === currentId && <span className="chip sb-in-use">in use</span>}
                  <span className="muted">{r.description}</span>
                </td>
                {r.ev.results.map((res) => {
                  const q = PRESETS.find((p) => p.id === res.presetId)!
                  return (
                    <td key={res.presetId} className="sb-cell">
                      <button
                        className={`sb-verdict ${res.pass ? 'pass' : 'fail'} v-${res.verdict}`}
                        title={`${q.question}\n→ ${verdictLabel(res.verdict)}. Click to run it.`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onApply(r.config, q.question)
                        }}
                      >
                        {ICON[res.verdict]}
                      </button>
                    </td>
                  )
                })}
                <td>
                  <span className="sb-score">
                    {r.ev.passed}/{r.ev.total}
                  </span>
                  <span className="sb-bar">
                    <span style={{ width: `${(r.ev.passed / r.ev.total) * 100}%` }} />
                  </span>
                </td>
                <td className="sb-num">{r.ev.precision === null ? '–' : `${Math.round(r.ev.precision * 100)}%`}</td>
                <td>
                  <span className="sb-num">{r.ev.avgContextTokens}</span>
                  <span className="sb-bar cost">
                    <span style={{ width: `${(r.ev.avgContextTokens / maxTokens) * 100}%` }} />
                  </span>
                </td>
                <td className="sb-num">{r.ev.llmCalls}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sb-legend muted">
        <span>
          <b className="pass">✓</b> correct
        </span>
        <span>
          <b className="fail">◐</b> incomplete
        </span>
        <span>
          <b className="fail">✗</b> wrong
        </span>
        <span>
          <b>∅</b> “I don't know”
        </span>
        <span>
          <b className="fail">⚠</b> made up
        </span>
        <span className="sb-note">
          Our handbook has only 7 short documents, so brute force (whole documents, a big top-k) still finds every answer here. With thousands of documents it
          would not fit the prompt, and the extra noise makes real LLMs miss things.
        </span>
      </div>
    </div>
  )
}
