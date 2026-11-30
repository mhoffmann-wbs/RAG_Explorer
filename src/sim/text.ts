// Small text helpers shared by chunkers, embedding and the reranker.

const STOPWORDS = new Set(
  `a an the and or but if of to in on at for from by with without about as is are was were be been being
  do does did done can could should would will shall may might must i me my we our you your he she it its they them their
  this that these those there here what which who whom whose when where why how all any each every some no not only own
  so than too very just also into over under after before then once again up down out off more most other such same
  have has had having get got am per one two three let what's i'm i'd don't can't`.split(/\s+/),
)

export function words(text: string): string[] {
  return text.toLowerCase().match(/[a-zäöüéß0-9]+(?:[-'][a-zäöüéß0-9]+)*/g) ?? []
}

/** Very small stemmer: enough to make "receipts"/"receipt" and "booking"/"book" meet. */
export function stem(word: string): string {
  let w = word
  for (const suffix of ['ments', 'ment', 'ings', 'ing', 'ies', 'es', 's', 'ed']) {
    if (w.length > suffix.length + 3 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length) + (suffix === 'ies' ? 'y' : '')
      break
    }
  }
  return w
}

/** Content terms (stopwords removed, stemmed). */
export function terms(text: string): string[] {
  return words(text)
    .filter((w) => !STOPWORDS.has(w) && w.length > 1)
    .map(stem)
}

/** Split into sentences; list lines ("- foo") count as sentences too. Offsets are kept. */
export function sentenceSpans(text: string): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = []
  const re = /[^.!?\n]+(?:[.!?]+|\n|$)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const raw = m[0]
    if (!raw.trim()) continue
    const lead = raw.length - raw.trimStart().length
    const start = m.index + lead
    const end = m.index + raw.trimEnd().length
    // Don't split inside numbers like "3.50" or abbreviations glued to the next sentence.
    const prev = spans[spans.length - 1]
    if (prev && /\d\.$/.test(text.slice(prev.start, prev.end)) && start === prev.end && /^\d/.test(text.slice(start))) {
      prev.end = end
      continue
    }
    spans.push({ start, end })
  }
  return spans
}

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
