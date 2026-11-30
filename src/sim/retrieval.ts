import { cosine, embed } from './embedding'
import { terms } from './text'
import type { Chunk, RerankedChunk, ScoredChunk, Vector } from './types'

export interface IndexedChunk {
  chunk: Chunk
  vector: Vector
}

export function buildIndex(chunks: Chunk[]): IndexedChunk[] {
  return chunks.map((chunk) => ({ chunk, vector: embed(chunk.text) }))
}

/** Bi-encoder retrieval: query and chunks were embedded separately; rank by cosine similarity. */
export function retrieve(index: IndexedChunk[], queryVector: Vector, k: number): ScoredChunk[] {
  return index
    .map(({ chunk, vector }) => ({ chunk, score: cosine(queryVector, vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}

/**
 * Simulated cross-encoder: it reads query and chunk *together*, so it can notice that
 * the chunk actually contains the specific things asked about — not just the same topic.
 * We approximate that with IDF-weighted term overlap plus a bonus for matching word pairs,
 * blended with the topic similarity.
 */
export function crossEncoderScore(query: string, chunkText: string, idf: Map<string, number>, topicSim: number): number {
  const q = [...new Set(terms(query))]
  if (q.length === 0) return topicSim * 0.3
  const c = terms(chunkText)
  const cSet = new Set(c)
  let matched = 0
  let total = 0
  for (const t of q) {
    const w = idf.get(t) ?? 2.5
    total += w
    if (cSet.has(t)) matched += w
  }
  const overlap = total === 0 ? 0 : matched / total
  const qPairs = new Set(q.slice(1).map((t, i) => q[i] + ' ' + t))
  let pairBonus = 0
  for (let i = 0; i < c.length - 1; i++) if (qPairs.has(c[i] + ' ' + c[i + 1])) pairBonus += 0.08
  const raw = 0.65 * overlap + 0.35 * topicSim + Math.min(pairBonus, 0.2)
  return Math.max(0, Math.min(1, raw))
}

export function buildIdf(chunks: Chunk[]): Map<string, number> {
  const df = new Map<string, number>()
  for (const ch of chunks) for (const t of new Set(terms(ch.text))) df.set(t, (df.get(t) ?? 0) + 1)
  const idf = new Map<string, number>()
  for (const [t, n] of df) idf.set(t, Math.log(1 + chunks.length / n))
  return idf
}

/** Returns all candidates re-sorted by cross-encoder score; the caller keeps the top ones. */
export function rerank(query: string, candidates: ScoredChunk[], idf: Map<string, number>): RerankedChunk[] {
  return candidates
    .map((c) => ({
      chunk: c.chunk,
      retrieverScore: c.score,
      previousRank: c.rank,
      score: crossEncoderScore(query, c.chunk.text, idf, c.score),
      rank: 0,
    }))
    .sort((a, b) => b.score - a.score)
    .map((r, i) => ({ ...r, rank: i + 1 }))
}
