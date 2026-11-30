import type { Trace } from '../../sim/types'
import { stepCaption } from './captions'
import './presenter.css'

interface Props {
  trace: Trace | null
  step: number
  /** 0-based position within the visible steps, and how many there are. */
  position: number
  count: number
  lastStep: number
  isFirst: boolean
  next: () => void
  prev: () => void
  replay: () => void
}

/** Step-through narration for live teaching: one pipeline stage at a time. */
export function PresenterBar({ trace, step, position, count, lastStep, isFirst, next, prev, replay }: Props) {
  if (!trace) {
    return (
      <div className="presenter-bar">
        <p className="pb-text muted">Presenter mode: ask a question, then use ◀ ▶ (or the arrow keys) to walk through the pipeline step by step.</p>
      </div>
    )
  }
  const done = step === Infinity
  const cap = stepCaption(done ? lastStep : step, trace)
  return (
    <div className="presenter-bar">
      <button className="btn" onClick={prev} disabled={isFirst} aria-label="Previous step">
        ◀
      </button>
      <div className="pb-body">
        <p className="pb-step">
          Step {Math.min(position, count - 1) + 1} / {count} · {cap.title}
        </p>
        <p className="pb-text">{cap.text}</p>
      </div>
      {done ? (
        <button className="btn" onClick={replay}>
          ↺ Replay
        </button>
      ) : (
        <button className="btn primary" onClick={next} aria-label="Next step">
          ▶
        </button>
      )}
    </div>
  )
}
