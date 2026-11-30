import { describe, expect, test } from 'vitest'
import { evaluate } from './evaluate'
import { SETUPS } from './setups'

const score = (id: string) => evaluate(SETUPS.find((s) => s.id === id)!.config)

describe('setups tell a story on the scoreboard', () => {
  test('LLM only fails everything', () => {
    expect(score('llm-only').passed).toBe(0)
  })

  test('advanced RAG beats naive RAG', () => {
    expect(score('advanced').passed).toBe(6)
    expect(score('naive').passed).toBeLessThan(score('rewrite-rerank').passed)
    expect(score('rewrite-rerank').passed).toBeLessThan(score('advanced').passed)
  })

  test('tiny chunks lose answers compared to naive RAG', () => {
    expect(score('tiny-chunks').passed).toBeLessThan(score('naive').passed)
  })

  test('brute force (whole docs, big k) costs far more context and is less precise than advanced RAG', () => {
    const adv = score('advanced')
    for (const id of ['whole-docs', 'big-k']) {
      const e = score(id)
      expect(e.avgContextTokens).toBeGreaterThan(adv.avgContextTokens * 2)
      expect(e.precision!).toBeLessThan(adv.precision!)
    }
  })

  test('setup ids are unique', () => {
    expect(new Set(SETUPS.map((s) => s.id)).size).toBe(SETUPS.length)
  })
})
