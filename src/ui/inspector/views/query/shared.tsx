import { useState, type ReactNode } from 'react'
import { presetFor } from './util'
import './query.css'

export function EmptyState({ component, ask, text }: { component: string; ask: (q: string) => void; text?: string }) {
  const p = presetFor(component)
  return (
    <div className="q-empty card">
      <p className="q-empty-title">Nothing to show yet</p>
      <p className="muted">{text ?? 'Send a question through the pipeline and this view shows what goes into this step and what comes out.'}</p>
      <div className="q-empty-actions">
        <button className="btn primary" onClick={() => ask(p.question)}>
          Ask: “{p.question}”
        </button>
      </div>
    </div>
  )
}

export function OffNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="q-off">
      <b>{title}</b>
      <p>{children}</p>
    </div>
  )
}

export function Callout({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return <div className={'q-callout ' + tone}>{children}</div>
}

export function IoCard({ label, tone, children }: { label: string; tone?: 'before' | 'after'; children: ReactNode }) {
  return (
    <div className={'q-io card ' + (tone ?? '')}>
      <p className="section-title">{label}</p>
      <div className="q-io-text">{children}</div>
    </div>
  )
}

export function Arrow() {
  return (
    <div className="q-arrow" aria-hidden>
      <svg viewBox="0 0 24 24" width="28" height="28">
        <path d="M12 3v15m0 0l-6-6m6 6l6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function ScoreBar({ score, color }: { score: number; color?: string }) {
  return (
    <span className="q-score" title={`similarity ${score.toFixed(3)}`}>
      <span className="q-score-track">
        <span className="q-score-fill" style={{ width: `${Math.max(0, Math.min(1, score)) * 100}%`, background: color }} />
      </span>
      <span className="q-score-val">{score.toFixed(2)}</span>
    </span>
  )
}

/** Slider that only reports a value when the user lets go, since each config change re-runs the pipeline. */
export function CommitSlider({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string
  value: number
  min: number
  max: number
  onCommit: (v: number) => void
}) {
  const [v, setV] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setV(value)
  }
  const commit = (raw: string) => {
    const n = Number(raw)
    if (n !== value) onCommit(n)
  }
  return (
    <label className="q-slider">
      <span>
        {label}: <b>{v}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={(e) => commit(e.currentTarget.value)}
        onKeyUp={(e) => commit(e.currentTarget.value)}
        onBlur={(e) => commit(e.currentTarget.value)}
      />
    </label>
  )
}

export function CitationChip({ id, title, active, onClick, onHover }: { id: string; title?: string; active?: boolean; onClick?: () => void; onHover?: (on: boolean) => void }) {
  return (
    <button
      type="button"
      className={'chip q-cite' + (active ? ' active' : '')}
      title={title}
      onClick={onClick}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
    >
      {id}
    </button>
  )
}

export function ChunkPreview({ id, title, text, score }: { id: string; title: string; text: string; score?: ReactNode }) {
  return (
    <details className="q-chunk">
      <summary>
        <span className="q-chunk-id">{id}</span>
        <span className="muted q-chunk-doc">{title}</span>
        {score}
        <span className="q-chunk-snip">{text}</span>
      </summary>
      <p className="q-chunk-full">{text}</p>
    </details>
  )
}
