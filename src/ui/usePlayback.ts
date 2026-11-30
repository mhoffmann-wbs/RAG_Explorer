import { useEffect, useState } from 'react'

const STEP_MS = 520

/**
 * Drives the data-flow animation: whenever a new trace arrives, walk through `steps`
 * (the playback steps of the visible components). In manual mode (presenter),
 * steps only advance via next()/prev(). Infinity = finished.
 */
export function usePlayback(traceKey: unknown, manual: boolean, steps: number[]) {
  const [step, setStep] = useState(Infinity)
  const [prevKey, setPrevKey] = useState(traceKey)

  // Restart playback when a new trace arrives (state reset during render, React's recommended pattern).
  if (traceKey !== prevKey) {
    setPrevKey(traceKey)
    setStep(traceKey ? steps[0] : Infinity)
  }

  const after = (s: number) => steps.find((x) => x > s) ?? Infinity
  const before = (s: number) => [...steps].reverse().find((x) => x < s) ?? steps[0]

  useEffect(() => {
    if (manual || step === Infinity) return
    const t = setTimeout(() => setStep((s) => steps.find((x) => x > s) ?? Infinity), STEP_MS)
    return () => clearTimeout(t)
  }, [step, manual, steps])

  return {
    step,
    done: step === Infinity,
    /** 0-based position of the current step within `steps` (steps.length when done). */
    position: step === Infinity ? steps.length : steps.indexOf(step),
    count: steps.length,
    isFirst: step === steps[0],
    next: () => setStep(after),
    prev: () => setStep(before),
    skip: () => setStep(Infinity),
    replay: () => setStep(steps[0]),
  }
}
