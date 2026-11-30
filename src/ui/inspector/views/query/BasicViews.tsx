import type { ChatTurn } from '../../../../sim/types'
import type { ViewProps } from '..'
import { stage } from '../../../canvas/summary'
import { CitationChip, EmptyState, OffNote } from './shared'

export function MemoryView({ trace, config, ask }: ViewProps) {
  const mem = stage(trace, 'memory')
  if (!trace || !mem) return <EmptyState component="memory" ask={ask} text="Memory is the chat history. The follow-up question “And what about part-timers?” only makes sense with it." />
  const off = mem.skipped || !config.enabled.memory
  const rewriteOn = config.enabled.rewrite && config.enabled.retriever
  return (
    <div className="q-view">
      {off && (
        <OffNote title="Memory is off">
          The earlier conversation is not sent anywhere: the prompt only holds the system message, the context and the current question, and the rewriter (if on) sees no history. Follow-up questions lose their topic.
        </OffNote>
      )}
      <div className={'q-chat' + (off ? ' dim' : '')}>
        <p className="section-title">{off ? 'History before this question (not used)' : 'History before this question (read)'}</p>
        {mem.history.length === 0 ? (
          <p className="muted">The chat was empty, so there was nothing to remember.</p>
        ) : (
          mem.history.map((t, i) => <Bubble key={i} turn={t} />)
        )}
      </div>
      <div className="q-chat q-chat-new">
        <p className="section-title">Added after this answer (written)</p>
        <p className="muted q-note">The response flows back into memory. These two turns were not used for this answer; the next question will read them.</p>
        <Bubble turn={{ role: 'user', text: trace.question }} isNew />
        <Bubble turn={{ role: 'assistant', text: trace.answer.text }} isNew />
      </div>
      <p className="section-title">Where the history goes</p>
      <div className="q-uses">
        <div>
          <b>Into the prompt</b>
          <br />
          The transcript is pasted between the system message and the context, so the LLM can resolve “it”, “they” or “that”.
        </div>
        <div style={{ opacity: rewriteOn ? 1 : 0.55 }}>
          <b>Into the rewriter</b> {rewriteOn ? '' : '(rewrite is off)'}
          <br />
          The query rewriter uses it to turn a follow-up into a standalone question for the retriever.
        </div>
      </div>
    </div>
  )
}

function Bubble({ turn, isNew }: { turn: ChatTurn; isNew?: boolean }) {
  return (
    <div className={'q-bubble ' + turn.role + (isNew ? ' new' : '')}>
      <small>
        {turn.role === 'user' ? 'Human' : 'Assistant'}
        {isNew && <span className="q-new-tag">new</span>}
      </small>
      {turn.text}
    </div>
  )
}

export function ResponseView({ trace, ask }: ViewProps) {
  if (!trace) return <EmptyState component="response" ask={ask} text="The response is what the user finally sees: the answer with its citations." />
  const { answer } = trace
  const sources = new Map<string, { title: string; ids: Set<string> }>()
  for (const s of answer.sentences)
    for (const c of s.citations) {
      const e = sources.get(c.docTitle) ?? { title: c.docTitle, ids: new Set<string>() }
      e.ids.add(c.chunkId)
      sources.set(c.docTitle, e)
    }
  return (
    <div className="q-view">
      <p className="section-title">What the user sees</p>
      <div className="q-io card after">
        <div className="q-io-text">
          {answer.sentences.map((s, i) => (
            <span key={i}>
              {s.text}{' '}
              {s.citations.map((c) => (
                <CitationChip key={c.chunkId} id={c.chunkId} title={c.docTitle} />
              ))}{' '}
            </span>
          ))}
        </div>
      </div>
      <p className="section-title">Sources</p>
      {sources.size === 0 ? (
        <p className="muted">No sources: the answer does not cite any document. Be careful with such answers.</p>
      ) : (
        <ul className="q-sources">
          {[...sources.values()].map((s) => (
            <li key={s.title}>
              <b>{s.title}</b>
              {[...s.ids].map((id) => (
                <span key={id} className="chip">
                  {id}
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
      <p className="muted q-note">Citations let users check the answer against the handbook. The model (here: simulated) only cites chunks that were in its prompt.</p>
    </div>
  )
}
