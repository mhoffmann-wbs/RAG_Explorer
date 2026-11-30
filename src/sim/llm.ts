// Simulated LLM steps. Nothing here "understands" text: preset questions use scripted
// outputs, free-text questions use simple templates. What matters for teaching is that
// the final answer is built ONLY from the chunks that reached the prompt.
import { COMPANY } from './corpus'
import type { Preset } from './presets'
import { sentenceSpans, terms } from './text'
import type { Answer, AnswerSentence, ChatTurn, Chunk } from './types'

export const SYSTEM_PROMPT = `You are the internal HR & IT assistant of ${COMPANY}. Answer the employee's question using only the context below. Cite the chunk ids you used. If the context does not contain the answer, say that you don't know.`

const FOLLOW_UP = /^(and|but|what about|how about|and what|also|same for|what if)\b|\b(it|that|this|they|them|those)\b/i

export function looksLikeFollowUp(question: string): boolean {
  return FOLLOW_UP.test(question.trim()) || question.trim().split(/\s+/).length <= 4
}

export function rewriteQuery(question: string, history: ChatTurn[], preset?: Preset): { output: string; note: string } {
  const lastUser = [...history].reverse().find((t) => t.role === 'user')
  if (!lastUser) return { output: question, note: 'No chat history available, so the question is passed on unchanged.' }
  if (preset?.rewrite) return { output: preset.rewrite, note: 'The question was combined with the chat history into a standalone question.' }
  if (!looksLikeFollowUp(question)) return { output: question, note: 'The question already stands on its own, so nothing was changed.' }
  const cleaned = question.replace(/^(and|but|also)\s+/i, '').replace(/\?+$/, '')
  return {
    output: `${lastUser.text.replace(/\?+$/, '')}: ${cleaned}?`,
    note: 'Follow-up detected: the previous question was merged in, so the retriever knows the topic.',
  }
}

export function hypotheticalAnswer(question: string, preset?: Preset): string {
  if (preset) return preset.hyde
  return `According to the ${COMPANY} handbook, regarding "${question.replace(/\?+$/, '')}": employees should follow the official policy, inform their manager and use the HR portal.`
}

function chunkWith(context: Chunk[], evidence: string): Chunk | undefined {
  const e = evidence.toLowerCase()
  return context.find((c) => c.text.toLowerCase().includes(e))
}

const cite = (c: Chunk) => ({ chunkId: c.id, docTitle: c.docTitle })

function finalize(sentences: AnswerSentence[], verdict: Answer['verdict']): Answer {
  const text = sentences
    .map((s) => s.text + (s.citations.length ? ' ' + s.citations.map((c) => `[${c.chunkId}]`).join('') : ''))
    .join(' ')
  return { sentences, text, verdict }
}

export interface AnswerInput {
  question: string
  context: Chunk[] | null // null = no retrieval at all
  memoryOn: boolean
  preset?: Preset
}

export function generateAnswer({ question, context, memoryOn, preset }: AnswerInput): Answer {
  if (preset) return presetAnswer(preset, context, memoryOn)
  return freeAnswer(question, context)
}

function presetAnswer(p: Preset, context: Chunk[] | null, memoryOn: boolean): Answer {
  if (context === null) {
    return finalize([{ text: p.noContextAnswer, citations: [], grounding: 'unsupported' }], 'hallucinated')
  }
  const lostTopic = !!p.history && !memoryOn
  const found = lostTopic ? [] : p.facts.flatMap((f) => {
    const c = chunkWith(context, f.evidence)
    return c ? [{ f, c }] : []
  })

  if (found.length > 0) {
    const sentences: AnswerSentence[] = []
    if (p.intro) sentences.push({ text: p.intro, citations: [], grounding: 'meta' })
    const isList = p.facts.every((f) => !/[.!?]$/.test(f.text))
    for (const { f, c } of found) {
      sentences.push({ text: isList ? `• ${f.text}` : f.text, citations: [cite(c)], grounding: 'supported' })
    }
    const complete = found.length === p.facts.length
    if (!complete) {
      sentences.push({
        text: 'The context I was given may not cover everything, so this list could be incomplete.',
        citations: [],
        grounding: 'meta',
      })
    }
    return finalize(sentences, complete ? 'correct' : 'partial')
  }

  const distractor = p.distractors
    ?.filter((d) => lostTopic || !d.onlyWhenTopicLost)
    .map((d) => ({ d, c: chunkWith(context, d.evidence) }))
    .find((x) => x.c)
  if (distractor?.c) {
    return finalize([{ text: distractor.d.text, citations: [cite(distractor.c)], grounding: 'wrong' }], 'wrong')
  }
  if (lostTopic) {
    return finalize(
      [{ text: 'Sorry, I am not sure what you are referring to. Could you ask the full question?', citations: [], grounding: 'meta' }],
      'refused',
    )
  }
  return finalize(
    [{ text: "I couldn't find this in the documents I was given, so I don't know.", citations: [], grounding: 'meta' }],
    'refused',
  )
}

/** Free-text questions: quote the context sentences that share the most words with the question. */
function freeAnswer(question: string, context: Chunk[] | null): Answer {
  if (context === null) {
    return finalize(
      [
        {
          text: `I don't have access to ${COMPANY}'s internal documents, but at most companies the answer would depend on your contract and your manager.`,
          citations: [],
          grounding: 'unsupported',
        },
      ],
      'hallucinated',
    )
  }
  const q = new Set(terms(question))
  const scored = context.flatMap((c) =>
    sentenceSpans(c.text).map((s) => {
      const text = c.text.slice(s.start, s.end)
      const score = terms(text).filter((t) => q.has(t)).length
      return { text, score, c }
    }),
  )
  const best = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 2)
  if (best.length === 0) {
    return finalize([{ text: "I couldn't find this in the documents I was given, so I don't know.", citations: [], grounding: 'meta' }], 'refused')
  }
  return finalize(
    best.map((b) => ({ text: b.text.replace(/^-\s*/, ''), citations: [cite(b.c)], grounding: 'supported' as const })),
    'unknown',
  )
}
