// Narration for each playback step, filled with data from the current trace.
import { stage, verdictLabel } from '../canvas/summary'
import { MESSAGE_STEP } from '../canvas/layout'
import { getKnowledgeBase } from '../../sim/pipeline'
import { METRIC_IDS, ragasForTrace } from '../../sim/ragas'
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
    case 8:
      return on.memory
        ? { title: 'Memory', text: 'Question and answer are stored in memory, so a follow-up question can refer to them.', focus: 'memory' }
        : { title: 'Done', text: 'Memory is off, so this exchange is forgotten for the next question.', focus: 'memory' }
    case 9: {
      const { sample } = ragasForTrace(t)
      return {
        title: 'Evaluation: Q&A dataset',
        text: sample.groundTruth
          ? `Ragas collects one row: the question and its ground truth from the test set, plus the answer and the ${sample.contexts.length} context chunks from this run.`
          : 'Ragas collects the question, the answer and the contexts. This free-text question has no ground truth, so only faithfulness can be graded.',
        focus: 'dataset',
      }
    }
    case 10: {
      const c = ragasForTrace(t).correctness
      return {
        title: 'Evaluation: judge LLM and embeddings',
        text: `A second LLM reads the row and answers small yes/no questions about claims and chunks. ${
          c ? `An embedding model compares answer and ground truth in meaning (similarity ${fmt(c.similarity)}), for answer correctness only.` : 'Without a ground truth, the embedding model has nothing to compare.'
        }`,
        focus: 'judge',
      }
    }
    case 11: {
      const m = ragasForTrace(t).metrics
      return {
        title: 'Evaluation: metrics',
        text: `Faithfulness ${fmt(m.faithfulness.score)}, answer correctness ${fmt(m.answerCorrectness.score)}, context precision ${fmt(m.contextPrecision.score)}, context recall ${fmt(m.contextRecall.score)}.`,
        focus: 'faithfulness',
      }
    }
    default: {
      const m = ragasForTrace(t).metrics
      const scores = METRIC_IDS.flatMap((id) => (m[id].score === null ? [] : [m[id].score!]))
      const weakest = METRIC_IDS.filter((id) => m[id].score !== null).sort((a, b) => m[a].score! - m[b].score!)[0]
      return {
        title: 'Evaluation: scorecard',
        text: scores.length
          ? `Mean score ${fmt(scores.reduce((a, b) => a + b, 0) / scores.length)}. ${
              m[weakest].score! < 1 ? `Weakest: ${WEAKEST[weakest]}.` : 'Every metric is perfect for this question.'
            } Run the whole test set in the Scorecard to compare setups.`
          : 'Nothing could be graded for this question.',
        focus: 'scorecard',
      }
    }
  }
}

const fmt = (x: number | null) => (x === null ? 'n/a' : x.toFixed(2))

const WEAKEST: Record<(typeof METRIC_IDS)[number], string> = {
  faithfulness: 'faithfulness (the answer says things the context does not)',
  answerCorrectness: 'answer correctness (the answer does not match the ground truth)',
  contextPrecision: 'context precision (useful chunks are not at the top)',
  contextRecall: 'context recall (retrieval missed part of the answer)',
}
