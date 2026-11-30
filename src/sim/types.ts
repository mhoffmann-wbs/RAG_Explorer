// Shared contract between the simulation engine and the UI.

export interface Doc {
  id: string
  title: string
  text: string
}

export interface Chunk {
  id: string // e.g. "leave#2"
  docId: string
  docTitle: string
  index: number // position within its doc
  text: string
  start: number // char offset within doc.text
  end: number
}

/** One weight per named dimension (see dimensions.ts), L2-normalised. */
export type Vector = number[]

export interface Point2D {
  x: number
  y: number
}

export type ChunkStrategy = 'fixed' | 'sentence' | 'paragraph' | 'recursive' | 'semantic'

export interface ChunkingConfig {
  strategy: ChunkStrategy
  size: number // max chars (fixed / sentence / recursive)
  overlap: number // chars, fixed only
  semanticThreshold: number // 0..1, semantic only
}

export type ComponentId =
  | 'memory'
  | 'rewrite'
  | 'hyde'
  | 'chunking'
  | 'embedding'
  | 'retriever'
  | 'reranker'
  | 'prompt'
  | 'llm'

/** Components the user can switch off. Chunking/embedding/prompt/llm are always on. */
export type ToggleableId = 'memory' | 'rewrite' | 'hyde' | 'retriever' | 'reranker'

export interface PipelineConfig {
  enabled: Record<ToggleableId, boolean>
  chunking: ChunkingConfig
  topK: number // chunks that end up in the prompt context
  rerankCandidates: number // how many the retriever fetches when the reranker is on
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface ScoredChunk {
  chunk: Chunk
  score: number
  rank: number // 1-based
}

export interface RerankedChunk extends ScoredChunk {
  previousRank: number
  retrieverScore: number
}

export interface PromptSection {
  kind: 'system' | 'memory' | 'context' | 'message'
  label: string
  text: string
}

export interface Citation {
  chunkId: string
  docTitle: string
}

export interface AnswerSentence {
  text: string
  citations: Citation[]
  /** 'supported' = backed by a context chunk; 'wrong' = based on an irrelevant chunk;
   *  'unsupported' = made up (no grounding). */
  grounding: 'supported' | 'wrong' | 'unsupported' | 'meta'
}

export interface Answer {
  sentences: AnswerSentence[]
  text: string
  verdict: 'correct' | 'partial' | 'wrong' | 'refused' | 'hallucinated' | 'unknown'
}

export interface EmbeddedText {
  source: 'query' | 'rewrite' | 'hyde'
  text: string
  vector: Vector
  point: Point2D
}

/** One record per stage, in execution order. `skipped` stages are kept so the UI can grey them out. */
export type StageRecord =
  | { id: 'memory'; skipped: boolean; history: ChatTurn[] }
  | { id: 'rewrite'; skipped: boolean; input: string; output: string; usedHistory: boolean; note: string }
  | { id: 'hyde'; skipped: boolean; input: string; output: string }
  | {
      id: 'embedding'
      skipped: boolean
      /** The text actually embedded for retrieval (`source` says which variant). */
      text: string
      vector: Vector
      point: Point2D
      source: EmbeddedText['source']
      /** Every text variant of this run (question, rewrite, HyDE) for plotting on the map. */
      variants: EmbeddedText[]
    }
  | { id: 'retriever'; skipped: boolean; results: ScoredChunk[]; fetched: number }
  | { id: 'reranker'; skipped: boolean; results: RerankedChunk[]; kept: number }
  | { id: 'prompt'; skipped: boolean; sections: PromptSection[]; contextChunks: Chunk[] }
  | { id: 'llm'; skipped: boolean; answer: Answer }

export type StageId = StageRecord['id']

export interface Trace {
  question: string
  presetId?: string
  config: PipelineConfig
  stages: StageRecord[]
  answer: Answer
}

export type StageOf<K extends StageId> = Extract<StageRecord, { id: K }>
