import { useEffect, useMemo, useState } from 'react'
import { PipelineCanvas } from './ui/canvas/PipelineCanvas'
import { ChatPanel } from './ui/chat/ChatPanel'
import { Inspector } from './ui/inspector/Inspector'
import { ComparePanel } from './ui/compare/ComparePanel'
import { ComponentToggles } from './ui/canvas/ComponentToggles'
import { buildLayout, MESSAGE_STEP } from './ui/canvas/layout'
import { stepCaption } from './ui/presenter/captions'
import { PresenterBar } from './ui/presenter/PresenterBar'
import { useAppState, type EvalNodeId, type NodeId } from './ui/state'
import { Scoreboard } from './ui/setups/Scoreboard'
import { SetupPicker } from './ui/setups/SetupPicker'
import { usePlayback } from './ui/usePlayback'
import './App.css'

const EVAL_NODES = new Set<NodeId>([
  'testset',
  'dataset',
  'judge',
  'judge-embedding',
  'faithfulness',
  'answer-correctness',
  'context-precision',
  'context-recall',
  'scorecard',
] satisfies EvalNodeId[])

const LEGEND = [
  ['io', 'What the user sees'],
  ['llm', 'LLM call'],
  ['pipe', 'Pipeline step'],
  ['model', 'Embedding / reranker'],
  ['data', 'Stored data'],
] as const

export default function App() {
  const { state, select, ask, clearChat, setConfig, setCompare, toggle } = useAppState()
  const [presenting, setPresenting] = useState(false)
  const [scoreboard, setScoreboard] = useState(false)
  const [evaluation, setEvaluation] = useState(false)
  const { steps: layoutSteps } = useMemo(() => buildLayout(state.config.enabled, evaluation), [state.config.enabled, evaluation])
  // Step-by-Step starts at the Message node, so sending a question doesn't jump ahead on its own.
  const steps = useMemo(() => (presenting ? [MESSAGE_STEP, ...layoutSteps] : layoutSteps), [presenting, layoutSteps])
  const playback = usePlayback(state.trace, presenting, steps)
  const lastStep = steps[steps.length - 1]
  const theme = useTheme()
  const { next, prev, replay, skip } = playback

  // Step-by-Step: the inspector follows the step being narrated; arrow keys step through.
  const focus = presenting && state.trace ? stepCaption(playback.done ? lastStep : playback.step, state.trace).focus : null
  useEffect(() => {
    if (focus) select(focus)
  }, [focus, select])
  useEffect(() => {
    if (!presenting) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'Home') replay()
      if (e.key === 'End') skip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting, next, prev, replay, skip])

  // Clicking a node opens its Explore / How it works panel, replacing the scoreboard or A/B compare.
  const openNode = (node: NodeId) => {
    select(node)
    setScoreboard(false)
    if (state.compare) setCompare(false)
  }

  // The evaluation lane opens on the test set; closing it leaves no evaluation node selected.
  const toggleEvaluation = () => {
    const on = !evaluation
    setEvaluation(on)
    if (on) openNode('testset')
    else if (EVAL_NODES.has(state.selected)) select('message')
  }

  return (
    <div className={'app' + (presenting ? ' presenting' : '')}>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ◈
          </span>
          <div>
            <h1>RAG Explorer</h1>
            <p className="muted">How a retrieval-augmented chatbot answers a question, step by step</p>
          </div>
        </div>
        <ul className="legend">
          {LEGEND.map(([cat, label]) => (
            <li key={cat}>
              <span className={`swatch cat-${cat}`} />
              {label}
            </li>
          ))}
        </ul>
        <div className="top-actions">
          <button
            className={'btn' + (scoreboard ? ' active' : '')}
            onClick={() => {
              setScoreboard(true)
              setCompare(false)
            }}
          >
            Scoreboard
          </button>
          <button
            className={'btn' + (state.compare ? ' active' : '')}
            onClick={() => {
              setCompare(true)
              setScoreboard(false)
            }}
          >
            A/B compare
          </button>
          <button
            className={'btn' + (evaluation ? ' active' : '')}
            onClick={toggleEvaluation}
            aria-pressed={evaluation}
            title="Show how Ragas grades the pipeline's answers"
          >
            Evaluation
          </button>
          <button className={'btn' + (presenting ? ' active' : '')} onClick={() => setPresenting((p) => !p)} aria-pressed={presenting}>
            Step-by-Step
          </button>
          <button className="btn" onClick={theme.toggle} aria-label="Toggle dark mode">
            {theme.dark ? '☀︎' : '☾'}
          </button>
        </div>
      </header>

      <section className="card canvas-card">
        <div className="canvas-toolbar">
          <SetupPicker config={state.config} onApply={(c) => setConfig(c)} showDescription />
          <div className="toolbar-components">
            <span className="section-title">Components</span>
            <ComponentToggles enabled={state.config.enabled} onToggle={(id) => toggle(id)} />
          </div>
        </div>
        <PipelineCanvas
          config={state.config}
          trace={state.trace}
          step={playback.step}
          selected={state.selected}
          onSelect={openNode}
          onToggle={(id) => toggle(id)}
          evaluation={evaluation}
        />
        {presenting && (
          <PresenterBar
            trace={state.trace}
            step={playback.step}
            position={playback.position}
            count={playback.count}
            lastStep={lastStep}
            isFirst={playback.isFirst}
            next={playback.next}
            prev={playback.prev}
            replay={playback.replay}
            skip={playback.skip}
          />
        )}
        {!presenting && state.trace && !playback.done && (
          <button className="btn skip" onClick={playback.skip}>
            Skip animation
          </button>
        )}
      </section>

      <main className="panels">
        {scoreboard ? (
          <section className="card wide">
            <Scoreboard
              config={state.config}
              onApply={(c, question) => {
                setConfig(c)
                if (question) {
                  ask(question)
                  setScoreboard(false)
                }
              }}
              onClose={() => setScoreboard(false)}
            />
          </section>
        ) : state.compare ? (
          <section className="card wide">
            <ComparePanel
              configA={state.config}
              configB={state.configB}
              traceA={state.trace}
              traceB={state.traceB}
              setConfig={setConfig}
              ask={ask}
              onClose={() => setCompare(false)}
            />
          </section>
        ) : (
          <section className="card wide">
            <Inspector
              node={state.selected}
              trace={state.trace}
              config={state.config}
              setConfig={(c) => setConfig(c)}
              ask={ask}
              onToggle={(id) => toggle(id)}
              chat={<ChatPanel history={state.history} trace={state.trace} ask={ask} clear={clearChat} pending={!!state.trace && !playback.done} />}
            />
          </section>
        )}
      </main>
    </div>
  )
}

function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved) return saved === 'dark'
    } catch {
      /* storage unavailable */
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      /* storage unavailable */
    }
  }, [dark])
  return { dark, toggle: () => setDark((d) => !d) }
}
