import { useState } from 'react'
import { terms } from '../../../../sim/text'
import type { Chunk } from '../../../../sim/types'
import type { ViewProps } from '..'
import { findPreset } from '../../../../sim/presets'
import { stage } from '../../../canvas/summary'
import { Callout, CitationChip, EmptyState } from './shared'
import { tokens } from './util'

const KIND_COLOR = { system: 'var(--cat-llm)', memory: 'var(--cat-data)', context: 'var(--cat-pipe)', message: 'var(--cat-io)' }

export function PromptView({ trace, config, ask }: ViewProps) {
  const p = stage(trace, 'prompt')
  if (!trace || !p) return <EmptyState component="prompt" ask={ask} text="Prompt assembly glues system message, memory, context and question into one text for the LLM." />
  const total = p.sections.reduce((s, x) => s + tokens(x.text), 0)
  const hasMemory = p.sections.some((s) => s.kind === 'memory')
  return (
    <div className="q-view">
      <div className="q-prompt">
        {p.sections.map((s) => (
          <section key={s.kind} className="q-psec" style={{ ['--c' as string]: KIND_COLOR[s.kind] }}>
            <header>
              <span>{s.label}</span>
              <span>~{tokens(s.text)} tokens</span>
            </header>
            <pre>{s.kind === 'context' ? <ContextText text={s.text} /> : s.text}</pre>
          </section>
        ))}
      </div>
      <p className="q-ptotal">Total: ~{total} tokens (characters / 4, a rough rule of thumb)</p>
      {!hasMemory && <p className="muted q-note">{config.enabled.memory ? 'No chat history yet, so there is no memory section.' : 'Memory is off, so there is no memory section.'}</p>}
      {!p.sections.some((s) => s.kind === 'context') && <p className="muted q-note">The retriever is off, so there is no context section: the LLM only has its own general knowledge.</p>}
    </div>
  )
}

function ContextText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[a-z0-9-]+#\d+\])/gi).map((part, i) => (/^\[.+\]$/.test(part) ? <span key={i} className="q-pid">{part}</span> : part))}
    </>
  )
}

const VERDICTS: Record<string, { label: string; color: string }> = {
  correct: { label: 'Correct', color: 'var(--ok)' },
  partial: { label: 'Incomplete', color: 'var(--warn)' },
  wrong: { label: 'Wrong', color: 'var(--bad)' },
  refused: { label: 'Said “I don’t know”', color: 'var(--text-2)' },
  hallucinated: { label: 'Made up (hallucinated)', color: 'var(--warn)' },
  unknown: { label: 'Answered', color: 'var(--accent)' },
}

export function LlmView({ trace, config, ask }: ViewProps) {
  const llm = stage(trace, 'llm')
  const prompt = stage(trace, 'prompt')
  const [active, setActive] = useState<{ s: number; id: string } | null>(null)
  if (!trace || !llm || !prompt) return <EmptyState component="llm" ask={ask} text="The LLM reads the prompt and writes the answer. Here it is simulated." />
  const { answer } = llm
  const v = VERDICTS[answer.verdict]
  const preset = findPreset(trace.question)
  const lostTopic = !!preset?.history && !config.enabled.memory
  const why: Record<string, string> = {
    correct: 'Every fact needed was in the chunks that reached the prompt, so the answer is complete and grounded.',
    partial: 'Only some of the needed facts reached the prompt (maybe the chunk was split, or top-k was too small), so the answer covers just part of the question.',
    wrong: 'The context only contained an irrelevant chunk, and the LLM answered from it anyway. Retrieval missed, and the model could not tell.',
    refused: lostTopic
      ? 'Without memory the follow-up question has no topic, so the model does not know what is meant.'
      : 'The context did not contain the answer, so a grounded model says it doesn’t know. That is the desired behaviour.',
    hallucinated: 'No retrieval, so the model answered from general knowledge. It sounds confident but nothing here is checked against the handbook.',
    unknown: 'A free-text question: the simulated LLM quotes the context sentences that share the most words with the question.',
  }
  const chunk: Chunk | undefined = active ? prompt.contextChunks.find((c) => c.id === active.id) : undefined
  return (
    <div className="q-view">
      <div className="q-verdict" style={{ ['--c' as string]: v.color }}>
        <b>{v.label}</b>
        <p>{why[answer.verdict]}</p>
      </div>
      <div className="q-answer card">
        {answer.sentences.map((s, i) => (
          <span key={i}>
            <span className={'q-sent ' + s.grounding}>{s.text}</span>
            {s.grounding === 'unsupported' && <span className="q-badge unsupported">made up</span>}
            {s.grounding === 'wrong' && <span className="q-badge wrong">wrong chunk</span>}
            {s.citations.map((c) => (
              <CitationChip
                key={c.chunkId}
                id={c.chunkId}
                title={c.docTitle}
                active={active?.s === i && active.id === c.chunkId}
                onClick={() => setActive(active?.s === i && active.id === c.chunkId ? null : { s: i, id: c.chunkId })}
              />
            ))}{' '}
          </span>
        ))}
      </div>
      <div className="q-legend">
        <span><span className="q-sent supported">supported</span> by a context chunk</span>
        <span><span className="q-sent wrong">wrong</span> from an irrelevant chunk</span>
        <span><span className="q-sent unsupported">made up</span> no grounding</span>
        <span><span className="q-sent meta">meta</span> framing</span>
      </div>
      {active && chunk && (
        <div className="q-evidence card">
          <p className="section-title">{chunk.id} · {chunk.docTitle}</p>
          <Evidence chunk={chunk} sentence={answer.sentences[active.s].text} />
        </div>
      )}
      {!active && answer.sentences.some((s) => s.citations.length > 0) && <p className="muted q-note">Click a citation to see the chunk and the words that support the sentence.</p>}
      <Callout tone="warn">
        <p><b>This LLM is simulated.</b> Its answer is built only from the {prompt.contextChunks.length} chunk(s) that reached the prompt, so changing retrieval changes the answer. A real model works differently but depends on its context just as much.</p>
      </Callout>
    </div>
  )
}

function Evidence({ chunk, sentence }: { chunk: Chunk; sentence: string }) {
  const wanted = new Set(terms(sentence))
  return (
    <>
      {chunk.text.split(/([\p{L}\p{N}]+)/gu).map((tok, i) => (i % 2 === 1 && terms(tok).some((t) => wanted.has(t)) ? <mark key={i}>{tok}</mark> : tok))}
    </>
  )
}
