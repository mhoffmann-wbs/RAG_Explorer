// Named pipeline configurations ("setups") users can apply with one click and compare on the scoreboard.
import { DEFAULT_CHUNKING } from './chunking'
import type { PipelineConfig } from './types'

export interface Setup {
  id: string
  name: string
  /** One line: what is special about this setup and what to expect. */
  description: string
  config: PipelineConfig
}

const base: PipelineConfig = {
  enabled: { memory: true, rewrite: false, hyde: false, retriever: true, reranker: false },
  chunking: DEFAULT_CHUNKING,
  topK: 3,
  rerankCandidates: 10,
}

const on = (patch: Partial<PipelineConfig['enabled']>): PipelineConfig['enabled'] => ({ ...base.enabled, ...patch })

export const SETUPS: Setup[] = [
  {
    id: 'llm-only',
    name: 'LLM only',
    description: 'No retrieval at all. The model answers from general knowledge and makes things up.',
    config: { ...base, enabled: on({ retriever: false }) },
  },
  {
    id: 'naive',
    name: 'Naive RAG',
    description: 'Recursive chunks of 400 chars, top-3 by vector similarity. The textbook starting point.',
    config: base,
  },
  {
    id: 'tiny-chunks',
    name: 'Tiny chunks',
    description: 'Fixed 120-char windows without overlap. Precise vectors, but answers get cut into pieces.',
    config: { ...base, chunking: { ...DEFAULT_CHUNKING, strategy: 'fixed', size: 120, overlap: 0 } },
  },
  {
    id: 'tiny-overlap',
    name: 'Tiny chunks + overlap',
    description: 'Same 120-char windows, but each repeats 60 chars of the previous one.',
    config: { ...base, chunking: { ...DEFAULT_CHUNKING, strategy: 'fixed', size: 120, overlap: 60 } },
  },
  {
    id: 'whole-docs',
    name: 'Whole documents',
    description: 'One chunk per document (no real chunking). Retrieval is coarse and the prompt gets huge.',
    config: { ...base, chunking: { ...DEFAULT_CHUNKING, strategy: 'fixed', size: 2000, overlap: 0 } },
  },
  {
    id: 'big-k',
    name: 'Naive, top-8',
    description: 'Naive RAG, but stuffs the 8 best chunks into the prompt. More hits, much more context.',
    config: { ...base, topK: 8 },
  },
  {
    id: 'semantic',
    name: 'Semantic chunking',
    description: 'Splits where the topic changes instead of at a fixed length.',
    config: { ...base, chunking: { ...DEFAULT_CHUNKING, strategy: 'semantic' } },
  },
  {
    id: 'rewrite-rerank',
    name: 'Rewrite + rerank',
    description: 'Naive RAG plus query rewriting (for follow-ups) and a cross-encoder reranker.',
    config: { ...base, enabled: on({ rewrite: true, reranker: true }) },
  },
  {
    id: 'advanced',
    name: 'Advanced RAG',
    description: 'Rewriting, HyDE and reranking on top of good chunking, still with a small top-3 context.',
    config: { ...base, enabled: on({ rewrite: true, hyde: true, reranker: true }) },
  },
]

export function sameConfig(a: PipelineConfig, b: PipelineConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function findSetup(config: PipelineConfig): Setup | undefined {
  return SETUPS.find((s) => sameConfig(s.config, config))
}
