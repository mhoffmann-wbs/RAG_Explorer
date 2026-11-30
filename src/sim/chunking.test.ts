import { describe, expect, test } from 'vitest'
import { chunkDoc, fixedSpans, paragraphSpans, recursiveSpans, semanticSplit } from './chunking'
import { CORPUS } from './corpus'
import { cosine, embed } from './embedding'
import { sentenceSpans } from './text'
import type { ChunkStrategy } from './types'

const doc = CORPUS[0]

describe('chunking', () => {
  test('fixed windows respect size and overlap', () => {
    const spans = fixedSpans('abcdefghij', 4, 1)
    expect(spans.map((s) => 'abcdefghij'.slice(s.start, s.end))).toEqual(['abcd', 'defg', 'ghij'])
  })

  test('paragraph splitting follows blank lines', () => {
    expect(paragraphSpans('one\ntwo\n\nthree')).toHaveLength(2)
  })

  test('recursive splitting keeps every piece under size when words allow it', () => {
    const spans = recursiveSpans(doc.text, 200)
    for (const s of spans) expect(s.end - s.start).toBeLessThanOrEqual(200)
  })

  test('recursive splitting does not cut words', () => {
    for (const s of recursiveSpans(doc.text, 120)) {
      expect(doc.text[s.start - 1] ?? ' ').toMatch(/\s|\n|\./)
    }
  })

  test.each<ChunkStrategy>(['fixed', 'sentence', 'paragraph', 'recursive', 'semantic'])('%s chunks map back onto the doc text', (strategy) => {
    const chunks = chunkDoc(doc, { strategy, size: 200, overlap: 20, semanticThreshold: 0.5 })
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) expect(doc.text.slice(c.start, c.end)).toBe(c.text)
  })

  test('semantic split reports one similarity per sentence gap', () => {
    const r = semanticSplit(doc.text, 0.5)
    expect(r.similarities).toHaveLength(r.sentences.length - 1)
    expect(r.breaks.length).toBe(r.spans.length - 1)
  })

  test('sentence splitting keeps decimals together', () => {
    expect(sentenceSpans('A meal costs 3.50 euros. Next.')).toHaveLength(2)
  })
})

describe('embedding', () => {
  test('similar topics are closer than unrelated ones', () => {
    const vacation = embed('How many vacation days do I get?')
    expect(cosine(vacation, embed('holiday and days off'))).toBeGreaterThan(cosine(vacation, embed('VPN password laptop')))
  })

  test('"eu" does not match "euro"', () => {
    expect(embed('500 euros')).toEqual(embed('500 euro'))
    const placeIdx = 6
    expect(embed('500 euros')[placeIdx]).toBe(0)
  })
})
