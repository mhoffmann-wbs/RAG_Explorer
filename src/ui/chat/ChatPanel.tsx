import { useState } from 'react'
import { PRESETS } from '../../sim/presets'
import type { ChatTurn, Trace } from '../../sim/types'
import { verdictLabel } from '../canvas/summary'
import './chat.css'

interface Props {
  history: ChatTurn[]
  trace: Trace | null
  ask: (q: string) => void
  clear: () => void
  /** Hide the newest assistant message until playback reaches the response. */
  pending: boolean
}

const SHOWCASE_LABEL: Record<string, string> = {
  retriever: 'Retriever',
  rewrite: 'Rewrite + memory',
  hyde: 'HyDE',
  reranker: 'Reranker',
  chunking: 'Chunking',
  llm: 'Grounding',
}

export function ChatPanel({ history, trace, ask, clear, pending }: Props) {
  const [draft, setDraft] = useState('')
  const visible = pending ? history.slice(0, -1) : history
  const lastPreset = trace?.presetId ? PRESETS.find((p) => p.id === trace.presetId) : undefined

  const submit = () => {
    const q = draft.trim()
    if (!q) return
    ask(q)
    setDraft('')
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <p className="section-title">Chat</p>
        {history.length > 0 && (
          <button className="btn small" onClick={clear}>
            Clear
          </button>
        )}
      </div>

      <div className="chat-log">
        {visible.length === 0 && <p className="muted">Pick an example question below or type your own. Each one shows off a different component.</p>}
        {visible.map((t, i) => (
          <div key={i} className={`msg ${t.role}`}>
            {t.role === 'assistant' && i === visible.length - 1 && trace && (
              <span className={`verdict v-${trace.answer.verdict}`}>{verdictLabel(trace.answer.verdict)}</span>
            )}
            <MessageText text={t.text} />
          </div>
        ))}
        {pending && <div className="msg assistant typing">…</div>}
        {lastPreset && !pending && (
          <div className="lesson">
            <b>What to notice ({SHOWCASE_LABEL[lastPreset.showcases]}):</b> {lastPreset.lesson}
          </div>
        )}
      </div>

      <div className="presets">
        {PRESETS.map((p) => (
          <button key={p.id} className="preset" onClick={() => ask(p.question)} title={p.lesson}>
            <span className="preset-tag">{SHOWCASE_LABEL[p.showcases]}</span>
            <span className="preset-q">{p.question}</span>
          </button>
        ))}
      </div>

      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask about vacation, travel, IT, benefits…" />
        <button className="btn primary" type="submit" disabled={!draft.trim()}>
          Send
        </button>
      </form>
    </div>
  )
}

/** Renders [chunk#id] citations as small badges. */
function MessageText({ text }: { text: string }) {
  const parts = text.split(/(\[[a-z]+#\d+\])/g)
  return (
    <p>
      {parts.map((p, i) =>
        /^\[[a-z]+#\d+\]$/.test(p) ? (
          <span key={i} className="cite">
            {p.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  )
}
