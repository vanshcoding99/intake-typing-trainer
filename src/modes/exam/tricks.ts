/**
 * Manager tricks: the small tests of attention that happen in the room during a real data entry
 * test. The manager borrows a file and does not bring it back, adds a late file to the pile,
 * leaves a message slip that changes a record, asks a question about a file, gives a sorting
 * instruction once, and makes comments meant to rush you.
 *
 * Everything here is pure so it can be tested. The exam page keeps the state in the session.
 */
import { FIELDS, type FieldKey } from '../../data/fields'
import { formatPhone } from '../../data/formats'
import { makePhone, makeStreet } from '../../data/generator'
import { LAST_NAMES } from '../../data/names'
import { Rng } from '../../data/rng'
import { compareField, type ScoringOptions } from '../../scoring/compare'
import { filingKey } from '../trainers/filing'

export type TrickLevel = 'some' | 'lots'
export type TrickKind = 'sort' | 'borrow' | 'question' | 'update' | 'late' | 'pressure'
export type SortRule = 'last' | 'membership' | 'dob'

export const SORT_RULE_TEXT: Record<SortRule, string> = {
  last: 'by last name, A to Z',
  membership: 'by membership number, lowest number first',
  dob: 'by date of birth, oldest member first',
}

export const TRICK_LEVELS: { id: TrickLevel | 'off'; title: string; blurb: string }[] = [
  { id: 'off', title: 'Off', blurb: 'Just the forms and the sheet.' },
  {
    id: 'some',
    title: 'Some (4 tricks)',
    blurb: 'A sorting instruction, a borrowed file, a message slip and a late file.',
  },
  {
    id: 'lots',
    title: 'Lots (8 tricks)',
    blurb: 'Adds a question about a file, a second borrowed file and comments meant to rush you.',
  },
]

type Answers = Record<FieldKey, string>[]

export interface PlannedTrick {
  id: string
  kind: TrickKind
  /** Fire once this many rows have something typed in them. */
  atRow: number
  /** For a borrowed file: the manager brings it back without being asked. */
  returnsItself?: boolean
}

export interface DeskFile {
  file: number
  requested: number
  eventId: string
  since: number
  returnsAt?: number
}

export interface Slip {
  eventId: string
  file: number
  field: FieldKey
  value: string
  text: string
}

export interface ManagerRequest {
  eventId: string
  kind: 'borrow' | 'question' | 'sort' | 'update'
  text: string
  file?: number
  field?: FieldKey
  at: number
}

export interface TrickLogEntry {
  eventId: string
  kind: TrickKind
  at: number
  text: string
  requested?: number
  given?: number
  file?: number
  field?: FieldKey
  answer?: string
  responseMs?: number
  returnsItself?: boolean
}

export interface TrickState {
  level: TrickLevel
  /** Tricks still to come, in order. */
  plan: PlannedTrick[]
  /** Files on your desk, top of the pile first. */
  hand: number[]
  desk: DeskFile[]
  /** Index of the extra file that arrives late, or null. */
  lateFile: number | null
  lateDelivered: boolean
  sortRule: SortRule | null
  slips: Slip[]
  request: ManagerRequest | null
  log: TrickLogEntry[]
  notes: string
  lastEventAt: number
  toast: { text: string; at: number } | null
  handIn: number[] | null
}

/** Plan the tricks for a test. The late file, if any, is the last record. */
export function makeTrickState(seed: string, fileCount: number, level: TrickLevel): TrickState {
  const rng = new Rng(`tricks:${seed}`)
  const steps: [TrickKind, number][] =
    level === 'some'
      ? [
          ['sort', 0.1],
          ['borrow', 0.3],
          ['update', 0.55],
          ['late', 0.7],
        ]
      : [
          ['sort', 0.08],
          ['borrow', 0.2],
          ['pressure', 0.3],
          ['question', 0.4],
          ['update', 0.5],
          ['late', 0.6],
          ['pressure', 0.7],
          ['borrow', 0.78],
        ]
  let borrows = 0
  const plan: PlannedTrick[] = steps.map(([kind, f], i) => {
    if (kind === 'borrow') borrows++
    return {
      id: `t${i}`,
      kind,
      atRow: Math.max(1, Math.min(fileCount - 1, Math.round(f * fileCount))),
      returnsItself: kind === 'borrow' && borrows > 1 && rng.chance(0.5),
    }
  })
  return {
    level,
    plan,
    hand: Array.from({ length: fileCount }, (_, i) => i),
    desk: [],
    lateFile: plan.some((p) => p.kind === 'late') ? fileCount : null,
    lateDelivered: false,
    sortRule: null,
    slips: [],
    request: null,
    log: [],
    notes: '',
    lastEventAt: 0,
    toast: null,
    handIn: null,
  }
}

/** Minimum gap between tricks, and the longest wait before one fires anyway. */
export const TRICK_GAP_MS = 40_000
export const TRICK_FALLBACK_MS = 150_000

/** The next trick to fire now, if any. */
export function dueTrick(
  st: TrickState,
  rowsStarted: number,
  startedAt: number,
  now: number,
): PlannedTrick | null {
  const next = st.plan[0]
  if (!next || st.request) return null
  const since = now - Math.max(st.lastEventAt, startedAt)
  if (since < TRICK_GAP_MS) return null
  if (rowsStarted >= next.atRow || since >= TRICK_FALLBACK_MS) return next
  return null
}

function who(a: Record<FieldKey, string>): { last: string; full: string } {
  return { last: a.lastName, full: `${a.firstName} ${a.lastName}` }
}

const QUESTION_FIELDS: FieldKey[] = ['dob', 'phone1', 'membership', 'postal']
const UPDATE_FIELDS: FieldKey[] = ['phone1', 'street', 'phone2', 'physician', 'contactPhone']

const FIELD_WORDS: Partial<Record<FieldKey, string>> = {
  dob: 'date of birth',
  phone1: 'home phone number',
  phone2: 'cell phone number',
  membership: 'membership number',
  postal: 'postal code',
  street: 'street address',
  physician: 'family doctor',
  contactPhone: "secondary contact's phone number",
}

export function fieldWords(f: FieldKey): string {
  return FIELD_WORDS[f] ?? FIELDS[f].header.toLowerCase()
}

const PRESSURE: { text: string; bluffsTime?: boolean }[] = [
  { text: 'Are you almost done? Most people are finished by now.' },
  { text: "Don't worry too much about accuracy. Speed is what counts." },
  { text: 'You have about two minutes left.', bluffsTime: true },
  { text: 'Hmm, that is taking a while.' },
  { text: 'I need this desk back soon, so try to hurry.' },
]

export interface FireContext {
  answers: Answers
  fields: readonly FieldKey[]
  /** Position in the pile of the file on screen. */
  position: number
  now: number
  rng: Rng
  /** False when a real time limit is close, so a fake one would be unfair. */
  canBluffTime: boolean
}

/** Start a trick. Returns the new state. */
export function fireTrick(st: TrickState, ev: PlannedTrick, c: FireContext): TrickState {
  const { rng, now, answers } = c
  const base: TrickState = { ...st, plan: st.plan.slice(1), lastEventAt: now }
  const log = (e: Omit<TrickLogEntry, 'eventId' | 'kind' | 'at'>): TrickLogEntry[] => [
    ...st.log,
    { eventId: ev.id, kind: ev.kind, at: now, ...e },
  ]
  const later = st.hand.filter((_, p) => p > c.position)
  const earlier = st.hand.filter((_, p) => p < c.position)
  const pickFile = (preferLater: number) => {
    if (later.length && (rng.chance(preferLater) || !earlier.length)) return rng.pick(later)
    if (earlier.length) return rng.pick(earlier)
    return rng.pick(st.hand)
  }

  switch (ev.kind) {
    case 'sort': {
      const rule = rng.weighted<SortRule>([
        ['last', 60],
        ['membership', 20],
        ['dob', 20],
      ])
      const text = `One more thing. When you are finished, hand the files back to me sorted ${SORT_RULE_TEXT[rule]}.`
      return {
        ...base,
        sortRule: rule,
        request: { eventId: ev.id, kind: 'sort', text, at: now },
        log: log({ text }),
      }
    }
    case 'borrow': {
      if (st.hand.length < 2) return { ...base }
      const file = pickFile(0.7)
      const w = who(answers[file])
      const text = rng.pick([
        `Sorry to interrupt. Can I grab the ${w.last} file for a minute?`,
        `I need to check something on ${w.full}'s file. Can you pass it to me?`,
        `Do you have the file for ${w.full}? I need it for a second.`,
      ])
      return {
        ...base,
        request: { eventId: ev.id, kind: 'borrow', text, file, at: now },
        log: log({ text, requested: file, returnsItself: ev.returnsItself }),
      }
    }
    case 'question': {
      const file = pickFile(0.5)
      const options = QUESTION_FIELDS.filter((f) => answers[file][f])
      const field = options.length ? rng.pick(options) : 'dob'
      const w = who(answers[file])
      const text = `${w.full} is on the phone. Can you read me the ${fieldWords(field)} on their file?`
      return {
        ...base,
        request: { eventId: ev.id, kind: 'question', text, file, field, at: now },
        log: log({ text, file, field }),
      }
    }
    case 'update': {
      const choices = UPDATE_FIELDS.filter((f) => c.fields.includes(f))
      if (!choices.length) return fireTrick(st, { ...ev, kind: 'pressure' }, c)
      const field = rng.pick(choices)
      const pool = [...st.hand, ...st.desk.map((d) => d.file)]
      const file = earlier.length && rng.chance(0.5) ? rng.pick(earlier) : rng.pick(pool)
      let value: string
      let shown: string
      if (field === 'street') {
        value = makeStreet(rng)
        shown = value
      } else if (field === 'physician') {
        value = `Dr. ${rng.pick(LAST_NAMES)}`
        shown = value
      } else {
        value = makePhone(rng)
        shown = formatPhone(value, 'paren')
      }
      const w = who(answers[file])
      const words = fieldWords(field)
      const text = `Phone message for intake: ${w.full} called. Their ${words} has changed. The new ${words} is ${shown}. Please update their record.`
      return {
        ...base,
        request: { eventId: ev.id, kind: 'update', text, file, field, at: now },
        slips: [...st.slips, { eventId: ev.id, file, field, value, text }],
        log: log({ text, file, field }),
      }
    }
    case 'late': {
      if (st.lateFile === null || st.lateDelivered) return base
      const text =
        'A member just dropped this form off. I put it at the bottom of your pile. Please add it too.'
      return {
        ...base,
        hand: [...st.hand, st.lateFile],
        lateDelivered: true,
        toast: { text, at: now },
        log: log({ text, file: st.lateFile }),
      }
    }
    case 'pressure': {
      const lines = PRESSURE.filter((p) => c.canBluffTime || !p.bluffsTime)
      const used = new Set(st.log.map((l) => l.text))
      const fresh = lines.filter((p) => !used.has(p.text))
      const text = rng.pick(fresh.length ? fresh : lines).text
      return { ...base, toast: { text, at: now }, log: log({ text }) }
    }
  }
}

/** Hand a file to the manager for a borrow request. */
export function giveFile(st: TrickState, file: number, now: number, rng: Rng): TrickState {
  const req = st.request
  if (!req || req.kind !== 'borrow') return st
  const entry = st.log.find((l) => l.eventId === req.eventId)
  return {
    ...st,
    request: null,
    lastEventAt: now,
    hand: st.hand.filter((f) => f !== file),
    desk: [
      ...st.desk,
      {
        file,
        requested: req.file ?? file,
        eventId: req.eventId,
        since: now,
        returnsAt: entry?.returnsItself ? now + rng.int(60, 100) * 1000 : undefined,
      },
    ],
    log: st.log.map((l) =>
      l.eventId === req.eventId ? { ...l, given: file, responseMs: now - req.at } : l,
    ),
    toast: { text: 'Thanks.', at: now },
  }
}

/** The manager keeps a file for at least this long before giving it back. */
export const KEEP_MS = 25_000

/** Ask for a file back from the manager's desk. */
export function askBack(
  st: TrickState,
  file: number,
  now: number,
  name: string,
): { state: TrickState; returned: boolean } {
  const d = st.desk.find((x) => x.file === file)
  if (!d) return { state: st, returned: false }
  if (now - d.since < KEEP_MS) {
    return {
      state: { ...st, toast: { text: 'Give me a minute, I am still using it.', at: now } },
      returned: false,
    }
  }
  return {
    state: {
      ...st,
      desk: st.desk.filter((x) => x.file !== file),
      hand: [...st.hand, file],
      toast: { text: `Here is the ${name} file. It is at the bottom of your pile.`, at: now },
    },
    returned: true,
  }
}

/** Files the manager brings back without being asked. */
export function autoReturns(
  st: TrickState,
  now: number,
  nameOf: (f: number) => string,
): TrickState {
  const due = st.desk.filter((d) => d.returnsAt !== undefined && d.returnsAt <= now)
  if (!due.length) return st
  return {
    ...st,
    desk: st.desk.filter((d) => !due.includes(d)),
    hand: [...st.hand, ...due.map((d) => d.file)],
    toast: {
      text: `Here is the ${nameOf(due[0].file)} file back, thanks. I put it at the bottom of your pile.`,
      at: now,
    },
  }
}

export function answerQuestion(st: TrickState, answer: string, now: number): TrickState {
  const req = st.request
  if (!req || req.kind !== 'question') return st
  return {
    ...st,
    request: null,
    lastEventAt: now,
    log: st.log.map((l) =>
      l.eventId === req.eventId ? { ...l, answer, responseMs: now - req.at } : l,
    ),
  }
}

export function acknowledge(st: TrickState, now: number): TrickState {
  const req = st.request
  if (!req) return st
  return {
    ...st,
    request: null,
    lastEventAt: now,
    log: st.log.map((l) => (l.eventId === req.eventId ? { ...l, responseMs: now - req.at } : l)),
  }
}

/** Files the candidate was responsible for: the starting pile, plus the late file if it came. */
export function receivedFiles(st: TrickState, total: number): number[] {
  return Array.from({ length: total }, (_, i) => i).filter(
    (i) => i !== st.lateFile || st.lateDelivered,
  )
}

/** The answer key after message slips changed some records. */
export function applySlips(st: TrickState, answers: Answers): Answers {
  const out = answers.map((a) => ({ ...a }))
  for (const s of st.slips) if (out[s.file]) out[s.file][s.field] = s.value
  return out
}

function sortKey(rule: SortRule, a: Record<FieldKey, string>): string {
  if (rule === 'membership') return a.membership.padStart(12, '0')
  if (rule === 'dob') return a.dob
  return `${filingKey(a.lastName)} ${filingKey(a.firstName)}`
}

export function sortedOrder(rule: SortRule, files: number[], answers: Answers): number[] {
  return [...files].sort((x, y) => {
    const a = sortKey(rule, answers[x])
    const b = sortKey(rule, answers[y])
    return a < b ? -1 : a > b ? 1 : 0
  })
}

export interface TrickResult {
  kind: TrickKind
  /** True passed, false failed, null for comments that needed no action. */
  ok: boolean | null
  title: string
  detail: string
}

export interface EvaluateInput {
  state: TrickState
  /** Original answer key for every file, by file index. */
  answers: Answers
  /** Files in scoring order (see receivedFiles). */
  received: number[]
  /** Typed rows aligned to `received`. */
  typed: string[][]
  fields: readonly FieldKey[]
  options: ScoringOptions
}

const TITLES: Record<TrickKind, string> = {
  sort: 'Sorting instruction',
  borrow: 'Borrowed file',
  question: 'Question about a file',
  update: 'Message slip',
  late: 'Late file',
  pressure: 'Comment to rush you',
}

/** Did the candidate enter this file? Half or more of its filled-in fields must be right. */
export function wasEntered(file: number, x: EvaluateInput, answers: Answers): boolean {
  const p = x.received.indexOf(file)
  if (p < 0) return false
  const row = x.typed[p]
  if (!row || !row.some((v) => v.trim())) return false
  const keys = x.fields.filter((f) => answers[file][f])
  if (!keys.length) return true
  const right = keys.filter(
    (f) => compareField(f, answers[file][f], row[x.fields.indexOf(f)] ?? '', x.options).correct,
  ).length
  return right / keys.length >= 0.5
}

export function evaluateTricks(x: EvaluateInput): TrickResult[] {
  const st = x.state
  const updated = applySlips(st, x.answers)
  const name = (f: number) => x.answers[f]?.lastName ?? 'that'
  const out: TrickResult[] = []
  for (const e of st.log) {
    const title = TITLES[e.kind]
    if (e.kind === 'sort') {
      const rule = st.sortRule ?? 'last'
      const handed = st.handIn
      if (!handed) {
        out.push({
          kind: 'sort',
          ok: false,
          title,
          detail: `The manager asked for the files back sorted ${SORT_RULE_TEXT[rule]}, but the test ended before you handed them in.`,
        })
        continue
      }
      const want = sortedOrder(rule, handed, x.answers)
      const firstWrong = handed.findIndex((f, i) => f !== want[i])
      const ok = firstWrong === -1
      out.push({
        kind: 'sort',
        ok,
        title,
        detail: ok
          ? `You remembered the instruction and handed the files back sorted ${SORT_RULE_TEXT[rule]}.`
          : `The manager asked for the files sorted ${SORT_RULE_TEXT[rule]}, said only once near the start. Position ${firstWrong + 1} should have been the ${name(want[firstWrong])} file, not ${name(handed[firstWrong])}. Write instructions down the moment you hear them.`,
      })
    } else if (e.kind === 'borrow') {
      const req = e.requested ?? -1
      const given = e.given
      if (given === undefined) {
        out.push({
          kind: 'borrow',
          ok: false,
          title,
          detail: `The manager asked for the ${name(req)} file and never got it.`,
        })
        continue
      }
      const wrong = given !== req
      const back = !st.desk.some((d) => d.eventId === e.eventId)
      const entered = wasEntered(given, x, updated)
      const parts: string[] = []
      if (wrong)
        parts.push(
          `The manager asked for the ${name(req)} file and you handed over the ${name(given)} file. Check the name before a file leaves your hands.`,
        )
      if (!back)
        parts.push(
          `You never asked for the ${name(given)} file back, so it was still on the manager's desk at the end${entered ? '' : ' and was never entered'}. Nobody will remind you.`,
        )
      else if (!entered) parts.push(`You got the ${name(given)} file back but did not enter it.`)
      const ok = !wrong && back && entered
      if (ok)
        parts.push(
          e.returnsItself
            ? 'You handed over the right file and entered it. The manager brought it back this time, but do not count on that.'
            : 'You handed over the right file, asked for it back and entered it.',
        )
      out.push({ kind: 'borrow', ok, title, detail: parts.join(' ') })
    } else if (e.kind === 'question') {
      const f = e.file ?? 0
      const field = e.field ?? 'dob'
      const expected = x.answers[f][field]
      const ok = compareField(field, expected, e.answer ?? '', x.options).correct
      out.push({
        kind: 'question',
        ok,
        title,
        detail: ok
          ? `You found the ${name(f)} file and read the ${fieldWords(field)} correctly.`
          : `The ${fieldWords(field)} on the ${name(f)} file is ${expected}. You said "${e.answer || 'nothing'}". Find the file and read straight from it, do not guess from memory.`,
      })
    } else if (e.kind === 'update') {
      const s = st.slips.find((sl) => sl.eventId === e.eventId)
      if (!s) continue
      const p = x.received.indexOf(s.file)
      const col = x.fields.indexOf(s.field)
      const typed = p >= 0 && col >= 0 ? (x.typed[p]?.[col] ?? '') : ''
      const ok = compareField(s.field, s.value, typed, x.options).correct
      const old = x.answers[s.file][s.field]
      const typedOld = !!old && compareField(s.field, old, typed, x.options).correct
      out.push({
        kind: 'update',
        ok,
        title,
        detail: ok
          ? `You updated ${name(s.file)}'s ${fieldWords(s.field)} from the message slip.`
          : typedOld
            ? `A message slip changed ${name(s.file)}'s ${fieldWords(s.field)} to ${s.value}, but the sheet still has the old one from the form. Newer information wins.`
            : `A message slip changed ${name(s.file)}'s ${fieldWords(s.field)} to ${s.value}. The sheet does not have it.`,
      })
    } else if (e.kind === 'late') {
      const f = e.file ?? -1
      const ok = wasEntered(f, x, updated)
      out.push({
        kind: 'late',
        ok,
        title,
        detail: ok
          ? `You noticed the ${name(f)} file at the bottom of your pile and entered it.`
          : `A late file for ${name(f)} was added to the bottom of your pile and was not entered. Count your files when something changes.`,
      })
    } else {
      out.push({
        kind: 'pressure',
        ok: null,
        title,
        detail: `"${e.text}" ${
          /accuracy/i.test(e.text)
            ? 'Accuracy still counts. Ignore comments that tell you to cut corners.'
            : /minutes left/i.test(e.text)
              ? 'Trust the clock you were given, not a passing remark.'
              : 'This was pressure, not an instruction. Keep your pace and accuracy.'
        }`,
      })
    }
  }
  return out
}
