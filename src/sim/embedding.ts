import { DIMENSIONS, DIM_ANGLES } from './dimensions'
import { hashString, words } from './text'
import type { Point2D, Vector } from './types'

export interface DimensionHit {
  dimId: string
  term: string
  weight: number
}

const SUFFIXES = new Set(['', 's', 'es', 'ed', 'd', 'ing', 'er', 'ers', 'ness', 'ies', 'y', 'ised', 'ized', 'ment', 'ments'])

/** Which lexicon entries fire for a text. Multi-word entries match on the lowercased text. */
export function dimensionHits(text: string): DimensionHit[] {
  const lower = ' ' + words(text).join(' ') + ' '
  const tokens = words(text)
  const rawTokens = text.match(/\b[A-Za-z]+\b/g) ?? []
  const hits: DimensionHit[] = []
  for (const dim of DIMENSIONS) {
    for (const [entry, weight] of Object.entries(dim.lexicon)) {
      if (entry.includes(' ')) {
        let idx = lower.indexOf(' ' + entry)
        while (idx !== -1) {
          hits.push({ dimId: dim.id, term: entry, weight })
          idx = lower.indexOf(' ' + entry, idx + 1)
        }
      } else {
        for (const t of tokens) {
          if (t.startsWith(entry) && SUFFIXES.has(t.slice(entry.length))) hits.push({ dimId: dim.id, term: t, weight })
        }
      }
    }
  }
  // "IT" (the department) is only recognisable by its capitalisation.
  for (const t of rawTokens) if (t === 'IT') hits.push({ dimId: 'tech', term: 'IT', weight: 1.5 })
  return hits
}

/** Raw (unnormalised) dimension weights. Repeated mentions saturate (sqrt) like real models do. */
export function rawVector(text: string): Vector {
  const sums = new Map<string, number>()
  for (const h of dimensionHits(text)) sums.set(h.dimId, (sums.get(h.dimId) ?? 0) + h.weight)
  return DIMENSIONS.map((d) => Math.sqrt(sums.get(d.id) ?? 0))
}

export function normalize(v: Vector): Vector {
  const n = Math.hypot(...v)
  return n === 0 ? v.map(() => 0) : v.map((x) => x / n)
}

export function embed(text: string): Vector {
  return normalize(rawVector(text))
}

export function cosine(a: Vector, b: Vector): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb)
}

/**
 * Deterministic 2D "meaning map": every dimension pulls the point towards its own
 * direction on a circle. Pure-topic texts sit near the rim, mixed texts in between.
 * A small hash-based jitter keeps identical vectors from overlapping exactly.
 * Coordinates are in [-1, 1].
 */
export function project(v: Vector, jitterKey = ''): Point2D {
  let x = 0
  let y = 0
  const total = v.reduce((s, w) => s + w, 0)
  if (total === 0) return { x: 0, y: 0 }
  v.forEach((w, i) => {
    x += (w / total) * Math.cos(DIM_ANGLES[i])
    y += (w / total) * Math.sin(DIM_ANGLES[i])
  })
  // Push outward a little so clusters are readable (mixed points still stay inside).
  const r = Math.hypot(x, y)
  const scale = r === 0 ? 0 : Math.pow(r, 0.6) / r
  x *= scale * 0.9
  y *= scale * 0.9
  if (jitterKey) {
    const h = hashString(jitterKey)
    x += (((h & 0xff) / 255) - 0.5) * 0.06
    y += ((((h >> 8) & 0xff) / 255) - 0.5) * 0.06
  }
  return { x, y }
}
