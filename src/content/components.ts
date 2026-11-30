// Explanation texts for every selectable canvas node. Kept separate from the UI that renders them.
import type { NodeId } from '../ui/state'

export interface ComponentContent {
  title: string
  /** One sentence: what this component does. */
  tagline: string
  /** 1–3 short paragraphs: how it works. */
  what: string[]
  /** Why a RAG system needs it / what goes wrong without it. */
  why: string
  /** Trade-offs or knobs worth knowing. */
  tradeoffs: string[]
  /** Optional everyday analogy. */
  analogy?: string
  /** Concrete things to try in this app. */
  tryIt: string[]
}

export const CONTENT: Record<NodeId, ComponentContent> = {
  docs: stub('Documents', 'The knowledge the chatbot is allowed to use.'),
  chunking: stub('Splitter (chunking)', 'Cuts documents into small, searchable pieces.'),
  embedding: stub('Embedding model', 'Turns text into a vector: a point in "meaning space".'),
  index: stub('Vector index', 'Stores every chunk vector so it can be searched quickly.'),
  message: stub('Message', 'What the user typed.'),
  memory: stub('Memory', 'The chat history so far.'),
  rewrite: stub('Query rewriting', 'Turns a follow-up into a standalone question.'),
  hyde: stub('HyDE', 'Searches with a hypothetical answer instead of the question.'),
  retriever: stub('Retriever', 'Finds the chunks whose vectors are closest to the query vector.'),
  reranker: stub('Reranker', 'Re-scores the retrieved chunks by reading them together with the question.'),
  prompt: stub('Prompt assembly', 'Builds the final prompt: system message, memory, context and message.'),
  llm: stub('LLM', 'Writes the answer from the prompt.'),
  response: stub('Response', 'The answer the user sees, with citations.'),
}

function stub(title: string, tagline: string): ComponentContent {
  return { title, tagline, what: [], why: '', tradeoffs: [], tryIt: [] }
}
