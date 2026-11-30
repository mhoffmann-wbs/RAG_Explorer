// The toy embedding space: a handful of human-readable "meaning" dimensions.
// Real models learn hundreds of anonymous dimensions; naming them makes the idea visible.

export interface Dimension {
  id: string
  label: string
  color: string // CSS colour used in bars and the map
  /** word stems (prefix-matched, lowercase) → weight */
  lexicon: Record<string, number>
}

export const DIMENSIONS: Dimension[] = [
  {
    id: 'vacation',
    label: 'Vacation',
    color: '#e0a526',
    lexicon: { vacation: 2, holiday: 1.5, leave: 1.2, 'day off': 1.5, 'days off': 1.5, pto: 2, absence: 1, expire: 0.5, 'carried over': 1 },
  },
  {
    id: 'health',
    label: 'Health',
    color: '#e0546b',
    lexicon: { sick: 2, ill: 1.5, illness: 2, doctor: 1.5, certificate: 0.8, fever: 2, temperature: 1.5, paediatrician: 1.5, pediatrician: 1.5, flu: 2 },
  },
  {
    id: 'family',
    label: 'Family',
    color: '#d36bd0',
    lexicon: { child: 2, children: 2, kid: 2, parent: 2, family: 2, daughter: 2, son: 2, baby: 2, care: 1 },
  },
  {
    id: 'money',
    label: 'Money',
    color: '#3fae6a',
    lexicon: { euro: 1.5, expense: 2, receipt: 1.5, reimburse: 2, salary: 1.2, cost: 1.2, budget: 1.5, allowance: 1.5, pay: 1, paid: 0.6, price: 1, invoice: 1, money: 1.5, rate: 0.8, tax: 0.8, claim: 1 },
  },
  {
    id: 'travel',
    label: 'Travel',
    color: '#2f9fd6',
    lexicon: { trip: 2, travel: 2, train: 1.5, flight: 1.5, hotel: 2, journey: 1.5, night: 1, booking: 1, book: 0.8, accommodation: 2, km: 1, dinner: 0.8 },
  },
  {
    id: 'tech',
    label: 'Tech',
    color: '#6a6ff0',
    lexicon: { laptop: 2, device: 1.5, software: 1.5, password: 2, vpn: 2, 'wi-fi': 1.5, wifi: 1.5, screen: 1.2, account: 1, helpdesk: 2, backup: 1.5, security: 1.5, notebook: 1.5, macos: 1.5, linux: 1.5, computer: 2, keyboard: 1.5, monitor: 0.8, 'two-factor': 1.5, ticket: 1, repair: 1 },
  },
  {
    id: 'place',
    label: 'Workplace',
    color: '#21a3a3',
    lexicon: { office: 1.5, home: 1.5, remote: 2, hybrid: 2, country: 1.5, abroad: 2, café: 1, cafés: 1, building: 1, desk: 1, reception: 1, eu: 1.2, location: 1, chair: 0.8 },
  },
  {
    id: 'time',
    label: 'Working time',
    color: '#8c8c8c',
    lexicon: { hour: 2, week: 1, 'part-time': 2, 'part-timer': 2, 'full-time': 1.5, overtime: 2, 'working days': 1.5, 'core hours': 1, break: 1.2, 'time tracking': 2, schedule: 1 },
  },
  {
    id: 'newcomer',
    label: 'Onboarding',
    color: '#f07a3a',
    lexicon: { 'first day': 2, onboarding: 2, welcome: 1.5, new: 1, buddy: 2, probation: 1.5, document: 1.5, contract: 1.2, bring: 1, passport: 1.5, 'id card': 1.5, 'start': 1, 'starting': 1, badge: 1 },
  },
  {
    id: 'perks',
    label: 'Perks',
    color: '#a07a4f',
    lexicon: { gym: 2, sport: 2, bike: 2, 'e-bike': 2, learning: 1.5, course: 1.2, conference: 1.2, pension: 2, lunch: 1.5, canteen: 1.5, meal: 1, benefit: 1.5, perk: 1.5, subsid: 1.2, coffee: 1, leasing: 1 },
  },
]

export const DIM_COUNT = DIMENSIONS.length

/** Angle of each dimension's axis on the 2D meaning map (evenly spread around a circle). */
export const DIM_ANGLES = DIMENSIONS.map((_, i) => (i / DIM_COUNT) * Math.PI * 2 - Math.PI / 2)
