import { cosine, embed } from './embedding'
import { sentenceSpans } from './text'
import type { Chunk, ChunkingConfig, Doc } from './types'

interface Span {
  start: number
  end: number
}

export const DEFAULT_CHUNKING: ChunkingConfig = {
  strategy: 'recursive',
  size: 400,
  overlap: 0,
  semanticThreshold: 0.5,
}

function toChunks(doc: Doc, spans: Span[]): Chunk[] {
  return spans
    .map((s) => trimSpan(doc.text, s))
    .filter((s) => s.end > s.start)
    .map((s, index) => ({
      id: `${doc.id}#${index + 1}`,
      docId: doc.id,
      docTitle: doc.title,
      index,
      text: doc.text.slice(s.start, s.end),
      start: s.start,
      end: s.end,
    }))
}

function trimSpan(text: string, s: Span): Span {
  let { start, end } = s
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  return { start, end }
}

/** Fixed windows of `size` chars, cutting wherever the window ends — even mid-word. */
export function fixedSpans(text: string, size: number, overlap: number): Span[] {
  const step = Math.max(1, size - Math.min(overlap, size - 1))
  const spans: Span[] = []
  for (let start = 0; start < text.length; start += step) {
    spans.push({ start, end: Math.min(text.length, start + size) })
    if (start + size >= text.length) break
  }
  return spans
}

/** Pack whole sentences into chunks of at most `size` chars (a single long sentence may exceed it). */
export function sentenceSpansPacked(text: string, size: number): Span[] {
  return pack(sentenceSpans(text), size)
}

export function paragraphSpans(text: string): Span[] {
  const spans: Span[] = []
  const re = /[^\n]+(?:\n(?!\n)[^\n]*)*/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) if (m[0].trim()) spans.push({ start: m.index, end: m.index + m[0].length })
  return spans
}

function pack(pieces: Span[], size: number): Span[] {
  const out: Span[] = []
  let cur: Span | null = null
  for (const p of pieces) {
    if (cur && p.end - cur.start <= size) cur.end = p.end
    else {
      if (cur) out.push(cur)
      cur = { ...p }
    }
  }
  if (cur) out.push(cur)
  return out
}

const RECURSIVE_SEPARATORS = ['\n\n', '\n', '. ', ' ']

/**
 * Recursive character splitting (the LangChain / LlamaIndex default): try to split on
 * paragraphs; any piece still too large is split on lines, then sentences, then words.
 * Small neighbouring pieces are merged back up to `size`.
 */
export function recursiveSpans(text: string, size: number, start = 0, end = text.length, level = 0): Span[] {
  if (end - start <= size || level >= RECURSIVE_SEPARATORS.length) return [{ start, end }]
  const sep = RECURSIVE_SEPARATORS[level]
  const pieces: Span[] = []
  let pos = start
  while (pos < end) {
    const idx = text.indexOf(sep, pos)
    const cut = idx === -1 || idx >= end ? end : idx + sep.length
    pieces.push({ start: pos, end: cut })
    pos = cut
  }
  const refined = pieces.flatMap((p) => (p.end - p.start > size ? recursiveSpans(text, size, p.start, p.end, level + 1) : [p]))
  return pack(refined, size)
}

export interface SemanticSplit {
  spans: Span[]
  sentences: Span[]
  /** similarity between sentence i and sentence i+1 */
  similarities: number[]
  breaks: number[] // indexes i where a split happens after sentence i
}

/** Split wherever the meaning of neighbouring sentences drifts apart (similarity below threshold). */
export function semanticSplit(text: string, threshold: number): SemanticSplit {
  const sentences = sentenceSpans(text)
  // Each sentence is embedded with a bit of its neighbour, which smooths the curve like real implementations' buffers.
  const vectors = sentences.map((s) => embed(text.slice(s.start, s.end)))
  const similarities: number[] = []
  for (let i = 0; i < sentences.length - 1; i++) similarities.push(cosine(vectors[i], vectors[i + 1]))
  const breaks: number[] = []
  const spans: Span[] = []
  let cur: Span | null = null
  sentences.forEach((s, i) => {
    cur = cur ? { start: cur.start, end: s.end } : { ...s }
    const sim = similarities[i]
    // Sentences with no topic words at all (sim 0 because a vector is empty) don't trigger a break.
    const emptyNeighbour = i < sentences.length - 1 && (vectors[i].every((x) => x === 0) || vectors[i + 1].every((x) => x === 0))
    if (i === sentences.length - 1 || (sim < threshold && !emptyNeighbour)) {
      spans.push(cur)
      cur = null
      if (i < sentences.length - 1) breaks.push(i)
    }
  })
  return { spans, sentences, similarities, breaks }
}

export function chunkDoc(doc: Doc, cfg: ChunkingConfig): Chunk[] {
  switch (cfg.strategy) {
    case 'fixed':
      return toChunks(doc, fixedSpans(doc.text, cfg.size, cfg.overlap))
    case 'sentence':
      return toChunks(doc, sentenceSpansPacked(doc.text, cfg.size))
    case 'paragraph':
      return toChunks(doc, paragraphSpans(doc.text))
    case 'recursive':
      return toChunks(doc, recursiveSpans(doc.text, cfg.size))
    case 'semantic':
      return toChunks(doc, semanticSplit(doc.text, cfg.semanticThreshold).spans)
  }
}

export function chunkCorpus(docs: Doc[], cfg: ChunkingConfig): Chunk[] {
  return docs.flatMap((d) => chunkDoc(d, cfg))
}
