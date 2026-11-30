import { chunkCorpus, DEFAULT_CHUNKING } from './chunking'
import { CORPUS } from './corpus'
import { embed, project } from './embedding'
import { generateAnswer, hypotheticalAnswer, rewriteQuery, SYSTEM_PROMPT } from './llm'
import { findPreset, PRESETS } from './presets'
import { buildIdf, buildIndex, rerank, retrieve, type IndexedChunk } from './retrieval'
import type {
  ChatTurn,
  Chunk,
  ChunkingConfig,
  EmbeddedText,
  PipelineConfig,
  PromptSection,
  ScoredChunk,
  StageRecord,
  Trace,
} from './types'

export const DEFAULT_CONFIG: PipelineConfig = {
  enabled: { memory: true, rewrite: false, hyde: false, retriever: true, reranker: false },
  chunking: DEFAULT_CHUNKING,
  topK: 3,
  rerankCandidates: 10,
}

export interface KnowledgeBase {
  chunks: Chunk[]
  index: IndexedChunk[]
  idf: Map<string, number>
}

const kbCache = new Map<string, KnowledgeBase>()

/** Chunk + embed the corpus for a chunking config (memoised: the "indexing" phase). */
export function getKnowledgeBase(cfg: ChunkingConfig): KnowledgeBase {
  const key = JSON.stringify(cfg)
  let kb = kbCache.get(key)
  if (!kb) {
    const chunks = chunkCorpus(CORPUS, cfg)
    kb = { chunks, index: buildIndex(chunks), idf: buildIdf(chunks) }
    kbCache.set(key, kb)
  }
  return kb
}

function embedText(source: EmbeddedText['source'], text: string): EmbeddedText {
  const vector = embed(text)
  return { source, text, vector, point: project(vector, source + text) }
}

export interface RunInput {
  question: string
  history: ChatTurn[]
  config: PipelineConfig
}

/** Seed history for presets that are follow-ups, when the chat doesn't provide any. */
export function historyFor(question: string, history: ChatTurn[]): ChatTurn[] {
  const preset = findPreset(question)
  return history.length === 0 && preset?.history ? preset.history : history
}

export function runPipeline({ question, history: chatHistory, config }: RunInput): Trace {
  const preset = findPreset(question)
  const history = historyFor(question, chatHistory)
  const on = config.enabled
  const kb = getKnowledgeBase(config.chunking)
  const stages: StageRecord[] = []

  // 1. Memory
  const memory = on.memory ? history : []
  stages.push({ id: 'memory', skipped: !on.memory, history })

  // 2. Query rewriting (needs memory to be useful)
  let query = question
  const variants: EmbeddedText[] = [embedText('query', question)]
  if (on.rewrite && on.retriever) {
    const { output, note } = rewriteQuery(question, memory, preset)
    stages.push({ id: 'rewrite', skipped: false, input: question, output, usedHistory: memory.length > 0, note })
    query = output
    if (output !== question) variants.push(embedText('rewrite', output))
  } else {
    stages.push({ id: 'rewrite', skipped: true, input: question, output: question, usedHistory: false, note: '' })
  }

  // 3. HyDE
  let toEmbed: EmbeddedText = variants[variants.length - 1]
  if (on.hyde && on.retriever) {
    const output = hypotheticalAnswer(query, preset)
    stages.push({ id: 'hyde', skipped: false, input: query, output })
    toEmbed = embedText('hyde', output)
    variants.push(toEmbed)
  } else {
    stages.push({ id: 'hyde', skipped: true, input: query, output: '' })
  }

  // 4. Embedding of the search text
  stages.push({ id: 'embedding', skipped: !on.retriever, ...toEmbed, variants })

  // 5. Retrieval (+ 6. reranking)
  let context: Chunk[] | null = null
  if (on.retriever) {
    const fetch = on.reranker ? Math.max(config.rerankCandidates, config.topK) : config.topK
    const results: ScoredChunk[] = retrieve(kb.index, toEmbed.vector, fetch)
    stages.push({ id: 'retriever', skipped: false, results, fetched: fetch })
    if (on.reranker) {
      // The cross-encoder compares chunks with the (rewritten) question, not the HyDE text.
      const reranked = rerank(query, results, kb.idf)
      stages.push({ id: 'reranker', skipped: false, results: reranked, kept: config.topK })
      context = reranked.slice(0, config.topK).map((r) => r.chunk)
    } else {
      stages.push({ id: 'reranker', skipped: true, results: [], kept: 0 })
      context = results.map((r) => r.chunk)
    }
  } else {
    stages.push({ id: 'retriever', skipped: true, results: [], fetched: 0 })
    stages.push({ id: 'reranker', skipped: true, results: [], kept: 0 })
  }

  // 7. Prompt assembly
  const sections: PromptSection[] = [{ kind: 'system', label: 'System message', text: SYSTEM_PROMPT }]
  if (memory.length) {
    sections.push({
      kind: 'memory',
      label: 'Memory',
      text: memory.map((t) => `${t.role === 'user' ? 'Human' : 'Assistant'}: ${t.text}`).join('\n'),
    })
  }
  if (context) {
    sections.push({
      kind: 'context',
      label: 'Context',
      text: context.length ? context.map((c) => `[${c.id}] ${c.text}`).join('\n\n') : '(no chunks retrieved)',
    })
  }
  sections.push({ kind: 'message', label: 'Message', text: question })
  stages.push({ id: 'prompt', skipped: false, sections, contextChunks: context ?? [] })

  // 8. LLM
  const answer = generateAnswer({ question, context, memoryOn: on.memory, preset })
  stages.push({ id: 'llm', skipped: false, answer })

  return { question, presetId: preset?.id, config, stages, answer }
}

export { PRESETS }
