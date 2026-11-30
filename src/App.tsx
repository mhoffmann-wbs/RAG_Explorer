import { useEffect, useState } from 'react'
import { PipelineCanvas } from './ui/canvas/PipelineCanvas'
import { ChatPanel } from './ui/chat/ChatPanel'
import { Inspector } from './ui/inspector/Inspector'
import { useAppState } from './ui/state'
import { usePlayback } from './ui/usePlayback'
import './App.css'

const LEGEND = [
  ['io', 'What the user sees'],
  ['llm', 'LLM call'],
  ['pipe', 'Pipeline step'],
  ['model', 'Embedding model'],
  ['data', 'Stored data'],
] as const

export default function App() {
  const { state, select, ask, clearChat, setConfig, toggle } = useAppState()
  const playback = usePlayback(state.trace, false)
  const theme = useTheme()

  return (
    <div className="app">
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
          <button className="btn" onClick={theme.toggle} aria-label="Toggle dark mode">
            {theme.dark ? '☀︎' : '☾'}
          </button>
        </div>
      </header>

      <section className="card canvas-card">
        <PipelineCanvas
          config={state.config}
          trace={state.trace}
          step={playback.step}
          selected={state.selected}
          onSelect={select}
          onToggle={(id) => toggle(id)}
        />
        {state.trace && !playback.done && (
          <button className="btn skip" onClick={playback.skip}>
            Skip animation
          </button>
        )}
      </section>

      <main className="panels">
        <section className="card">
          <ChatPanel history={state.history} trace={state.trace} ask={ask} clear={clearChat} pending={!!state.trace && !playback.done} />
        </section>
        <section className="card">
          <Inspector
            node={state.selected}
            trace={state.trace}
            config={state.config}
            setConfig={(c) => setConfig(c)}
            ask={ask}
            onToggle={(id) => toggle(id)}
            onClose={() => select(null)}
          />
        </section>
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
