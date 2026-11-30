import { useEffect, useState } from 'react'
import { LAST_STEP } from './canvas/layout'

const STEP_MS = 520

/**
 * Drives the data-flow animation: whenever a new trace arrives, step from 0 to LAST_STEP.
 * In manual mode (presenter), steps only advance via next()/prev().
 */
export function usePlayback(traceKey: unknown, manual: boolean) {
  const [step, setStep] = useState(Infinity)
  const [prevKey, setPrevKey] = useState(traceKey)

  // Restart playback when a new trace arrives (state reset during render, React's recommended pattern).
  if (traceKey !== prevKey) {
    setPrevKey(traceKey)
    setStep(traceKey ? 0 : Infinity)
  }

  useEffect(() => {
    if (manual || step > LAST_STEP) return
    const t = setTimeout(() => setStep((s) => (s >= LAST_STEP ? Infinity : s + 1)), STEP_MS)
    return () => clearTimeout(t)
  }, [step, manual])

  return {
    step,
    done: step > LAST_STEP,
    next: () => setStep((s) => (s >= LAST_STEP ? Infinity : s + 1)),
    prev: () => setStep((s) => (s === Infinity ? LAST_STEP : Math.max(0, s - 1))),
    skip: () => setStep(Infinity),
    replay: () => setStep(0),
  }
}
