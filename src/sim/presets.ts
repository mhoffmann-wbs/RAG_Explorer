import type { ChatTurn, ComponentId } from './types'

/** A fact the answer can state if (and only if) a context chunk contains `evidence`. */
export interface Fact {
  text: string
  evidence: string // case-insensitive substring that must appear in one context chunk
  /** Distractors only: the LLM only falls for it when it has lost the topic (no memory for a follow-up). */
  onlyWhenTopicLost?: boolean
}

export interface Preset {
  id: string
  question: string
  /** The component this question is designed to showcase. */
  showcases: ComponentId
  lesson: string
  /** Earlier conversation the question depends on (seeded into memory if the chat is empty). */
  history?: ChatTurn[]
  /** What a condensing LLM would turn the question into, given the history. */
  rewrite?: string
  /** What a small LLM would "hallucinate" as a hypothetical answer (HyDE). */
  hyde: string
  intro: string
  facts: Fact[]
  /** Plausible-but-wrong answers the LLM gives if it only sees an irrelevant chunk. */
  distractors?: Fact[]
  /** What the LLM says with no retrieval at all. */
  noContextAnswer: string
  /** Reference answer for evaluation, when it isn't just intro + facts (e.g. "not in the documents"). */
  groundTruth?: string
}

export const PRESETS: Preset[] = [
  {
    id: 'vacation',
    question: 'How many vacation days do I get?',
    showcases: 'retriever',
    lesson:
      'The baseline. With retrieval the answer comes straight from the handbook. Switch the retriever off and the LLM falls back on general knowledge: it confidently answers with a typical number that is wrong for this company.',
    hyde: 'Full-time employees get a fixed number of paid vacation days per year, requested in the HR portal and approved by their manager. Unused vacation days may be carried over.',
    intro: 'At Lumora Labs:',
    facts: [
      { text: 'Full-time employees receive 28 vacation days per calendar year.', evidence: '28 vacation days' },
      { text: 'Requests go through the HR portal and are approved by your manager.', evidence: 'approved by your manager' },
      { text: 'Unused days can be carried over until March 31 of the following year.', evidence: 'March 31' },
    ],
    noContextAnswer:
      'Most companies in Germany offer between 25 and 30 vacation days per year, so you will most likely get 30 days.',
  },
  {
    id: 'part-time',
    question: 'And what about part-timers?',
    showcases: 'rewrite',
    lesson:
      'A follow-up question means nothing on its own. Embedded as-is, "part-timers" only matches working-time chunks. Memory lets the LLM understand the question; query rewriting also lets the retriever find the right chunk.',
    history: [
      { role: 'user', text: 'How many vacation days do I get?' },
      { role: 'assistant', text: 'Full-time employees at Lumora Labs receive 28 vacation days per calendar year. [leave#1]' },
    ],
    rewrite: 'How many vacation days do part-time employees get?',
    hyde: 'Part-time employees receive vacation days pro rata, depending on how many days per week they work. For example, a 3-day contract gives fewer vacation days than full-time.',
    intro: 'For part-time employees:',
    facts: [
      { text: 'Vacation days are calculated pro rata, based on your contractual days per week.', evidence: 'pro rata, based on their contractual days' },
      { text: 'For example, with a 3-day contract you receive 17 vacation days per year.', evidence: '17 vacation days' },
    ],
    distractors: [
      {
        text: 'Part-time positions range from 20 to 32 hours per week, spread over three to five working days.',
        evidence: 'Part-time positions range from 20 to 32',
        onlyWhenTopicLost: true,
      },
    ],
    noContextAnswer: 'Part-timers usually get the same number of vacation days as everyone else.',
  },
  {
    id: 'sick-child',
    question: 'Can I stay home tomorrow? My little one woke up with red spots all over.',
    showcases: 'hyde',
    lesson:
      'The question uses everyday words ("stay home", "little one") that sit far from the policy text, so retrieval lands on remote-work chunks. HyDE first writes a fake answer in "handbook language". Its embedding lands right next to the child-care chunk.',
    hyde: "Yes. Parents can take paid child care days when their child is ill and needs care. Inform your manager in the morning and upload a doctor's note.",
    intro: 'It sounds like your child is ill. You can take a child care day:',
    facts: [
      { text: 'Parents get up to 15 paid child care days per child per year when a child under 12 is ill.', evidence: '15 paid child care days' },
      { text: 'Inform your manager on the same morning.', evidence: 'Inform your manager on the same morning' },
      { text: "Upload the paediatrician's note within one week.", evidence: "paediatrician's note" },
      { text: 'These days do not count against your vacation or your own sick days.', evidence: 'separate from your own sick days' },
    ],
    distractors: [
      { text: 'Yes. Apart from the office days on Tuesdays and Thursdays, you can work from home.', evidence: 'Tuesdays and Thursdays' },
      { text: 'You can work from another EU country for up to 30 days per year.', evidence: 'another EU country' },
    ],
    noContextAnswer: 'Sure, just let your team know you will be working from home tomorrow.',
  },
  {
    id: 'hotel-wifi',
    question: 'Is it safe to use the hotel Wi-Fi for work?',
    showcases: 'reranker',
    lesson:
      'The bi-encoder sees "hotel" and pulls in travel chunks; the security rule about Wi-Fi only reaches rank 5, so it never makes it into a top-3 context. A cross-encoder reads question and chunk together, notices the exact match on "Wi-Fi" and moves that chunk to the top.',
    hyde: 'Public Wi-Fi networks such as in hotels are not secure. Always connect to the company VPN before working on public Wi-Fi.',
    intro: 'Only with the VPN:',
    facts: [
      { text: 'Always connect through the company VPN when working from a public place.', evidence: 'always connect through the company VPN' },
      { text: 'Public Wi-Fi without VPN is not allowed for work.', evidence: 'Public Wi-Fi without VPN is not allowed' },
    ],
    noContextAnswer: 'Hotel Wi-Fi is generally fine for everyday work, just avoid opening sensitive documents.',
  },
  {
    id: 'first-day',
    question: 'What do I need to bring on my first day?',
    showcases: 'chunking',
    lesson:
      'The answer is a list that has to stay in one piece. Try fixed-size chunks of about 150 characters: the list gets cut apart, some items end up in chunks that are not retrieved, and the answer comes out incomplete.',
    hyde: 'On your first day please bring your ID, your tax number, your bank details and a signed copy of your contract.',
    intro: 'Please bring the following on your first day:',
    facts: [
      { text: 'a valid passport or ID card', evidence: 'passport or ID card' },
      { text: 'your tax identification number', evidence: 'tax identification number' },
      { text: 'your bank details for the salary payment', evidence: 'bank details' },
      { text: 'your social security number', evidence: 'social security number' },
      { text: 'a signed copy of your employment contract', evidence: 'signed copy of your employment contract' },
    ],
    noContextAnswer: 'Usually you just need to bring yourself and maybe a notebook. Your manager will tell you everything else.',
  },
  {
    id: 'ceo',
    question: 'Who is the CEO of Lumora Labs?',
    showcases: 'llm',
    lesson:
      'The handbook does not say. A grounded RAG system should say "I don\'t know" instead of making something up. Compare with the retriever switched off.',
    hyde: 'The CEO of Lumora Labs is the founder of the company and leads the management team.',
    intro: '',
    facts: [],
    noContextAnswer: 'The CEO of Lumora Labs is Dr. Anna Berger, who founded the company in 2015.',
    groundTruth: 'The handbook does not say who the CEO of Lumora Labs is.',
  },
]

export function findPreset(question: string): Preset | undefined {
  const q = question.trim().toLowerCase()
  return PRESETS.find((p) => p.question.toLowerCase() === q)
}
