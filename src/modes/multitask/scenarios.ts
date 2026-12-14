import { makePhone } from '../../data/generator'
import { FIRST_NAMES, LAST_NAMES } from '../../data/names'
import type { Rng } from '../../data/rng'
import { digitsOnly } from '../../data/formats'
import { SECTIONS, type QuizQuestion } from '../../learn/content'

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const
export type Day = (typeof DAYS)[number]
export const HOURS = [9, 10, 11, 13, 14, 15, 16] as const
export const VISIT_TYPES = [
  'Hearing test',
  'Clean and check',
  'Hearing aid fitting',
  'Follow-up adjustment',
  'Repair drop-off',
] as const
export type VisitType = (typeof VISIT_TYPES)[number]
export type Period = 'morning' | 'afternoon'

export const slotKey = (day: Day, hour: number) => `${day}-${hour}`
export const periodOf = (hour: number): Period => (hour < 12 ? 'morning' : 'afternoon')
export const hourLabel = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h < 12 ? 'am' : 'pm'}`

export interface Booking {
  name: string
  type: VisitType
}

export interface CallBase {
  first: string
  last: string
  phone: string
  script: string
}

export interface MessageCall extends CallBase {
  kind: 'message'
  topic: string
}

export interface BookingCall extends CallBase {
  kind: 'book'
  visit: VisitType
  day: Day
  period: Period
  /** Booked slots in the appointment book. Always leaves at least one matching slot open. */
  booked: Record<string, Booking>
}

export type Call = MessageCall | BookingCall

const TOPICS = [
  'my right hearing aid is whistling',
  'my rechargeable aids are not holding a charge',
  'I need to change my appointment next week',
  'I have a question about my test results',
  'one of my domes came off in my ear and I got it out, but I want it checked',
  'I would like to know if my aids are ready for pick up',
]

const VISIT_PHRASES: Record<VisitType, string> = {
  'Hearing test': 'book a hearing test',
  'Clean and check': 'bring my aids in for a clean and check',
  'Hearing aid fitting': 'book the fitting for my new hearing aids',
  'Follow-up adjustment': 'come in for a follow-up adjustment',
  'Repair drop-off': 'drop off my hearing aid for repair',
}

const spell = (s: string) => s.toUpperCase().split('').join(', ')
const sayPhone = (p: string) =>
  digitsOnly(p)
    .split('')
    .join(' ')
    .replace(/^(\S \S \S) (\S \S \S) /, '$1, $2, ')

export function makeCall(rng: Rng): Call {
  const first = rng.pick(FIRST_NAMES)
  const last = rng.pick(LAST_NAMES)
  const phone = makePhone(rng)
  const intro = `Hi, this is ${first} ${last}. That is ${last}, spelled ${spell(last)}.`
  const back = `You can reach me at ${sayPhone(phone)}. Again, that is ${sayPhone(phone)}.`
  if (rng.chance(0.5)) {
    const topic = rng.pick(TOPICS)
    return {
      kind: 'message',
      first,
      last,
      phone,
      topic,
      script: `${intro} Could someone call me back? ${capital(topic)}. ${back} Thank you.`,
    }
  }
  const visit = rng.pick(VISIT_TYPES)
  const day = rng.pick(DAYS)
  const period: Period = rng.chance(0.5) ? 'morning' : 'afternoon'
  const booked: Record<string, Booking> = {}
  for (const d of DAYS) {
    for (const h of HOURS) {
      if (rng.chance(0.55))
        booked[slotKey(d, h)] = {
          name: `${rng.pick(FIRST_NAMES)[0]}. ${rng.pick(LAST_NAMES)}`,
          type: rng.pick(VISIT_TYPES),
        }
    }
  }
  const matching = HOURS.filter((h) => periodOf(h) === period)
  const open = matching.filter((h) => !booked[slotKey(day, h)])
  if (!open.length) delete booked[slotKey(day, rng.pick(matching))]
  // Make sure the request is not trivial: fill most other matching slots.
  return {
    kind: 'book',
    first,
    last,
    phone,
    visit,
    day,
    period,
    booked,
    script: `${intro} I would like to ${VISIT_PHRASES[visit]}. Do you have anything on ${day} in the ${period}? ${back}`,
  }
}

function capital(s: string) {
  return s[0].toUpperCase() + s.slice(1)
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase().replace(/\s+/g, ' ') === b.toLowerCase()

export interface SlipAnswer {
  name: string
  phone: string
  message: string
}

/** A message slip is right when the name and callback number are right and there is a message. */
export function checkSlip(call: Call, a: SlipAnswer): { correct: boolean; problems: string[] } {
  const problems: string[] = []
  if (!sameName(a.name, `${call.first} ${call.last}`))
    problems.push(`Name should be ${call.first} ${call.last}`)
  if (digitsOnly(a.phone) !== digitsOnly(call.phone))
    problems.push(`Callback number should be ${call.phone}`)
  if (a.message.trim().length < 4) problems.push('Write what the call was about')
  return { correct: problems.length === 0, problems }
}

export interface BookingAnswer {
  slot: string | null
  name: string
  phone: string
  type: VisitType | ''
}

export function checkBooking(
  call: BookingCall,
  a: BookingAnswer,
): { correct: boolean; problems: string[] } {
  const problems: string[] = []
  if (!a.slot) problems.push('Pick a time slot')
  else {
    const [day, hour] = a.slot.split('-')
    if (call.booked[a.slot]) problems.push('That slot is already taken')
    if (day !== call.day) problems.push(`They asked for ${call.day}`)
    if (periodOf(Number(hour)) !== call.period) problems.push(`They asked for the ${call.period}`)
  }
  if (!sameName(a.name, `${call.first} ${call.last}`))
    problems.push(`Name should be ${call.first} ${call.last}`)
  if (digitsOnly(a.phone) !== digitsOnly(call.phone)) problems.push(`Phone should be ${call.phone}`)
  if (a.type !== call.visit) problems.push(`Visit type should be ${call.visit}`)
  return { correct: problems.length === 0, problems }
}

export interface CounterQuestion extends QuizQuestion {
  who: string
}

const EXTRA: QuizQuestion[] = [
  {
    q: 'I left my intake form at home. Can I still have my test today?',
    options: [
      'No, rebook',
      'Yes, they can fill in a blank form now before the test',
      'Only if they pay extra',
      'Send them to another store',
    ],
    answer: 1,
    explain: 'Hand them a blank intake form to fill in while they wait.',
  },
  {
    q: 'Can you tell me what the person ahead of me was buying?',
    options: [
      'Yes, it is on the screen',
      'No, other members’ details are private',
      'Only their name',
      'Ask the manager to tell them',
    ],
    answer: 1,
    explain: 'Never share another member’s information.',
  },
  {
    q: 'I have had dizziness and fluid draining from my ear since Monday. Can I book a hearing test?',
    options: [
      'Book the next test',
      'Sell them ear drops',
      'Suggest they see a doctor first, and let the hearing specialist know',
      'Tell them it is normal',
    ],
    answer: 2,
    explain: 'Drainage and dizziness are red flags for a doctor referral.',
  },
]

const WHO = [
  'An older member at the counter asks',
  'A member waiting for pick up asks',
  'A man holding a battery card asks',
  'A woman with her daughter asks',
]

export function counterBank(): QuizQuestion[] {
  const hearing = SECTIONS.find((s) => s.id === 'hearing')?.quiz ?? []
  return [...hearing, ...EXTRA]
}

export function makeCounter(rng: Rng): CounterQuestion {
  const q = rng.pick(counterBank())
  return { ...q, who: rng.pick(WHO) }
}
