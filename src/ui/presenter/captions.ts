// Narration for each playback step, filled with data from the current trace.
import { stage, verdictLabel } from '../canvas/summary'
import { MESSAGE_STEP } from '../canvas/layout'
import { getKnowledgeBase } from '../../sim/pipeline'
import type { Trace } from '../../sim/types'
import type { NodeId } from '../state'

export interface Caption {
  title: string
  text: string
  /** Node the inspector should show for this step. */
  focus: NodeId
}

const short = (s: string, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export function stepCaption(step: number, t: Trace): Caption {
  const on = t.config.enabled
  switch (step) {
    case MESSAGE_STEP:
      return { title: 'Message', text: `The user asks: “${short(t.question, 110)}”. Press ▶ to send it through the pipeline.`, focus: 'message' }
    case 0: {
      const s = stage(t, 'rewrite')
      if (!on.retriever) return { title: 'Message', text: 'Retrieval is switched off: the message goes straight into the prompt.', focus: 'message' }
      if (!s || s.skipped) return { title: 'Query rewriting (off)', text: `The message “${short(t.question, 70)}” is passed on unchanged.`, focus: 'rewrite' }
      return { title: 'Query rewriting', text: `A small LLM uses the chat history to make the question standalone: “${short(s.output)}”`, focus: 'rewrite' }
    }
    case 1: {
      const s = stage(t, 'hyde')
      if (!s || s.skipped) return { title: 'HyDE (off)', text: 'We search with the question itself, not with a hypothetical answer.', focus: 'hyde' }
      return { title: 'HyDE', text: `A small LLM invents an answer to search with: “${short(s.output)}”`, focus: 'hyde' }
    }
    case 2: {
      const s = stage(t, 'embedding')
      if (!s || s.skipped) return { title: 'Embedding (skipped)', text: 'Nothing to embed without retrieval.', focus: 'embedding' }
      return { title: 'Embedding', text: `The embedding model turns the ${s.source === 'hyde' ? 'hypothetical answer' : s.source === 'rewrite' ? 'rewritten question' : 'question'} into a vector: a point in meaning space.`, focus: 'embedding' }
    }
    case 3: {
      const s = stage(t, 'retriever')
      if (!s || s.skipped) return { title: 'Retriever (off)', text: 'No search in the documents. The LLM will have to answer from what it already knows.', focus: 'retriever' }
      const n = getKnowledgeBase(t.config.chunking).chunks.length
      return { title: 'Retriever', text: `Compares the query vector with all ${n} chunk vectors and returns the ${s.results.length} closest: ${s.results.map((r) => r.chunk.id).join(', ')}.`, focus: 'retriever' }
    }
    case 4: {
      const s = stage(t, 'reranker')
      if (!s || s.skipped) return { title: 'Reranker (off)', text: 'The retriever’s order is used as is.', focus: 'reranker' }
      const top = s.results.slice(0, s.kept).map((r) => `${r.chunk.id} (was #${r.previousRank})`)
      return { title: 'Reranker', text: `A cross-encoder reads question and chunk together and re-sorts. Kept: ${top.join(', ')}.`, focus: 'reranker' }
    }
    case 5: {
      const s = stage(t, 'prompt')
      const parts = s?.sections.map((x) => x.label.toLowerCase()).join(' + ')
      return { title: 'Prompt assembly', text: `Everything is pasted into one prompt: ${parts}.`, focus: 'prompt' }
    }
    case 6:
      return { title: 'LLM', text: 'The LLM reads the whole prompt and writes an answer, ideally only from the context.', focus: 'llm' }
    case 7:
      return { title: 'Response', text: `The answer goes back to the user: ${verdictLabel(t.answer.verdict)}.`, focus: 'response' }
    default:
      return on.memory
        ? { title: 'Memory', text: 'Question and answer are stored in memory, so a follow-up question can refer to them.', focus: 'memory' }
        : { title: 'Done', text: 'Memory is off, so this exchange is forgotten for the next question.', focus: 'memory' }
  }
}
