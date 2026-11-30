import type { Trace } from '../../sim/types'
import { LAST_STEP } from '../canvas/layout'
import { stepCaption } from './captions'
import './presenter.css'

interface Props {
  trace: Trace | null
  step: number
  next: () => void
  prev: () => void
  replay: () => void
}

/** Step-through narration for live teaching: one pipeline stage at a time. */
export function PresenterBar({ trace, step, next, prev, replay }: Props) {
  if (!trace) {
    return (
      <div className="presenter-bar">
        <p className="pb-text muted">Presenter mode: ask a question, then use ◀ ▶ (or the arrow keys) to walk through the pipeline step by step.</p>
      </div>
    )
  }
  const done = step > LAST_STEP
  const cap = stepCaption(done ? LAST_STEP : step, trace)
  return (
    <div className="presenter-bar">
      <button className="btn" onClick={prev} disabled={step === 0} aria-label="Previous step">
        ◀
      </button>
      <div className="pb-body">
        <p className="pb-step">
          Step {Math.min(step, LAST_STEP) + 1} / {LAST_STEP + 1} · {cap.title}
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
