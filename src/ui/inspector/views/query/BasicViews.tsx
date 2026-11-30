import { findPreset } from '../../../../sim/presets'
import type { ViewProps } from '..'
import { stage } from '../../../canvas/summary'
import { CitationChip, EmptyState, IoCard, OffNote } from './shared'

export function MessageView({ trace, ask }: ViewProps) {
  if (!trace) return <EmptyState component="message" ask={ask} text="The message is the raw question the user types. Everything else in the pipeline starts from it." />
  const preset = findPreset(trace.question)
  return (
    <div className="q-view">
      <IoCard label="Raw question (pipeline input)">{trace.question}</IoCard>
      {preset ? (
        <>
          <p className="muted q-note">
            This is the preset <span className="chip">{preset.id}</span> which showcases <b>{preset.showcases}</b>.
          </p>
          <div className="q-callout">
            <p>
              <b>Lesson.</b> {preset.lesson}
            </p>
          </div>
        </>
      ) : (
        <p className="muted q-note">A free-text question, not one of the presets. The simulated LLM steps use simple templates for it.</p>
      )}
    </div>
  )
}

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
      {mem.history.length === 0 ? (
        <p className="muted">The chat is empty so far, so there is nothing to remember.</p>
      ) : (
        <div className={'q-chat' + (off ? ' dim' : '')}>
          <p className="section-title">{off ? 'History (not used)' : 'History (transcript)'}</p>
          {mem.history.map((t, i) => (
            <div key={i} className={'q-bubble ' + t.role}>
              <small>{t.role === 'user' ? 'Human' : 'Assistant'}</small>
              {t.text}
            </div>
          ))}
        </div>
      )}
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
