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
  skip: () => void
}

/** Step-through narration for live teaching: one pipeline stage at a time. */
export function PresenterBar({ trace, step, position, count, lastStep, isFirst, next, prev, replay, skip }: Props) {
  if (!trace) {
    return (
      <div className="presenter-bar">
        <p className="pb-text muted">Step-by-Step: ask a question, then use ◀ ▶ (or the arrow keys; ⏮ ⏭ or Home / End jump to the start or end) to walk through the pipeline step by step.</p>
      </div>
    )
  }
  const done = step === Infinity
  const cap = stepCaption(done ? lastStep : step, trace)
  return (
    <div className="presenter-bar">
      <button className="btn" onClick={replay} disabled={isFirst} aria-label="First step">
        ⏮
      </button>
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
      <button className="btn" onClick={skip} disabled={done} aria-label="Last step">
        ⏭
      </button>
    </div>
  )
}
