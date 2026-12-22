import { ambiguateDigits, ambiguateName, ambiguatePostal, nameKey } from './ambiguity'
import { FIELD_KEYS, type FieldKey } from './fields'
import {
  AREA_CODES,
  MEMBERSHIP_PREFIXES,
  MONTHS,
  POSTAL_LETTERS,
  daysInMonth,
  formatPhone,
  toISO,
  type PhoneFormat,
} from './formats'
import {
  ACCENTED_FIRST,
  ACCENTED_LAST,
  APPT_TIMES,
  EITHER_FIRST,
  EMAIL_DOMAINS,
  FIRST_NAMES,
  HARD_LAST_NAMES,
  HOW_HEARD,
  MALE_FIRST,
  NICKNAMES,
  RELATIONSHIPS,
  LAST_NAMES,
  LOOKALIKE_FIRST,
  OCCUPATIONS_FREE,
  PLACES,
  REASONS,
  STREETS,
} from './names'
import { Rng } from './rng'
import type { DateStyle, GenOptions, MemberRecord, WrittenField } from './types'

/** Ages are computed against a fixed year so a seed gives the same forms in any year. */
export const REFERENCE_YEAR = 2026

const DIGITS = '0123456789'

function digit(rng: Rng, focusDigits: string[]): string {
  if (focusDigits.length && rng.chance(0.45)) return rng.pick(focusDigits)
  return rng.pick([...DIGITS])
}

export function makeMembership(rng: Rng, focusDigits: string[] = []): string {
  let s = rng.pick(MEMBERSHIP_PREFIXES)
  for (let i = 0; i < 11; i++) s += digit(rng, focusDigits)
  return s
}

export function makePhone(rng: Rng, focusDigits: string[] = []): string {
  const area = rng.weighted<string>([
    [AREA_CODES[0], 50],
    [AREA_CODES[1], 25],
    [AREA_CODES[2], 12],
    [AREA_CODES[3], 8],
    [AREA_CODES[4], 5],
  ])
  return `${area}-555-01${digit(rng, focusDigits)}${digit(rng, focusDigits)}`
}

export function makePostal(rng: Rng, fsa: string, focus: string[] = []): string {
  const focusLetters = focus.filter((c) => POSTAL_LETTERS.includes(c))
  const focusDigits = focus.filter((c) => DIGITS.includes(c))
  const letter = () =>
    focusLetters.length && rng.chance(0.45) ? rng.pick(focusLetters) : rng.pick(POSTAL_LETTERS)
  return `${fsa} ${digit(rng, focusDigits)}${letter()}${digit(rng, focusDigits)}`
}

export function makeDob(rng: Rng): { y: number; m: number; d: number } {
  // sqrt weighting pushes ages toward the older end of 45 to 92.
  const age = 45 + Math.floor(Math.sqrt(rng.next()) * 48)
  const y = REFERENCE_YEAR - age
  const m = rng.int(1, 12)
  const d = rng.int(1, daysInMonth(y, m))
  return { y, m, d }
}

export function writeDate(
  p: { y: number; m: number; d: number },
  style: DateStyle,
  rng: Rng,
): string {
  const mon = MONTHS[p.m - 1]
  const dd = String(p.d).padStart(2, '0')
  const mm = String(p.m).padStart(2, '0')
  switch (style) {
    case 'dmy-slash':
      return `${rng.chance(0.5) ? dd : p.d}/${mm}/${p.y}`
    case 'long':
      return `${mon} ${p.d} ${p.y}`
    case 'long-comma':
      return `${mon.slice(0, 3)}. ${p.d}, ${p.y}`
    case 'iso':
      return `${p.y}-${mm}-${dd}`
    case 'short':
      return `${p.d} ${mon.slice(0, 3)} ${String(p.y).slice(2)}`
  }
}

function pickFirst(rng: Rng, o: GenOptions): string {
  if (o.accents && rng.chance(0.12)) return rng.pick(ACCENTED_FIRST)
  if (o.hardNames && rng.chance(0.25)) return rng.pick(rng.pick(LOOKALIKE_FIRST))
  return rng.pick(FIRST_NAMES)
}

function pickLast(rng: Rng, o: GenOptions): string {
  if (o.accents && rng.chance(0.12)) return rng.pick(ACCENTED_LAST)
  if (o.hardNames && rng.chance(0.3)) return rng.pick(HARD_LAST_NAMES)
  return rng.pick(LAST_NAMES)
}

export function makeEmail(first: string, last: string, rng: Rng): string {
  const f = nameKey(first)
  const l = nameKey(last)
  const nn = String(rng.int(1, 99))
  const local = rng.weighted<string>([
    [`${f}.${l}`, 30],
    [`${f[0]}${l}`, 20],
    [`${f}${l}${nn}`, 15],
    [`${l}.${f}`, 10],
    [`${f}_${l}`, 10],
    [`${f}${l}`, 15],
  ])
  return `${local}@${rng.pick(EMAIL_DOMAINS)}`
}

export function makeStreet(rng: Rng): string {
  const num = rng.chance(0.7) ? rng.int(100, 2999) : rng.int(3000, 9800)
  const street = rng.pick(STREETS)
  if (!rng.chance(0.2)) return `${num} ${street}`
  const unit = rng.int(1, 40)
  return rng.weighted<string>([
    [`${unit}-${num} ${street}`, 50],
    [`#${unit} ${num} ${street}`, 30],
    [`${num} ${street} Unit ${unit}`, 20],
  ])
}

function makeReason(rng: Rng): string {
  const cat = rng.weighted<string>([
    ['test', 28],
    ['fitting', 10],
    ['followup', 16],
    ['clean', 12],
    ['repair', 14],
    ['pickup', 10],
    ['remote', 5],
    ['return', 5],
  ])
  return rng.pick(REASONS[cat])
}

/** Introduce a believable slip: change one character or swap two neighbours. */
export function mutate(text: string, rng: Rng): string {
  const chars = [...text]
  const idx = chars.map((c, i) => (/[a-z0-9]/i.test(c) ? i : -1)).filter((i) => i >= 0)
  if (idx.length < 2) return `${text}x`
  for (let attempt = 0; attempt < 10; attempt++) {
    const out = [...chars]
    const i = rng.pick(idx.slice(Math.floor(idx.length / 3)))
    if (rng.chance(0.5)) {
      const j = idx[idx.indexOf(i) - 1] ?? idx[idx.indexOf(i) + 1]
      ;[out[i], out[j]] = [out[j], out[i]]
    } else if (/\d/.test(out[i])) {
      out[i] = String((Number(out[i]) + rng.int(1, 9)) % 10)
    } else {
      const lower = 'aeinorstl'
      const c = rng.pick([...lower])
      out[i] = out[i] === out[i].toUpperCase() ? c.toUpperCase() : c
    }
    const s = out.join('')
    if (s !== text) return s
  }
  return `${text.slice(0, -1)}`
}

function written(text: string): WrittenField {
  return { text, plain: text }
}

const NA_FIELDS: FieldKey[] = [
  'phone2',
  'email',
  'apptTime',
  'occupation',
  'preferredName',
  'contactName',
  'physicianPhone',
]

/** Gender written on the form, read from the first name. */
export function genderFor(first: string, rng: Rng): string {
  if (rng.chance(0.03)) return 'X'
  if (EITHER_FIRST.has(first)) return rng.chance(0.5) ? 'M' : 'F'
  return MALE_FIRST.has(first) ? 'M' : 'F'
}

/** Values for the fields that only appear on the clinic paper styles. Uses its own random stream. */
function clinicExtras(
  first: string,
  last: string,
  homeCity: string,
  o: GenOptions,
  rng: Rng,
  focusDigits: string[],
): Pick<
  Record<FieldKey, string>,
  | 'preferredName'
  | 'gender'
  | 'howHeard'
  | 'contactName'
  | 'contactRelation'
  | 'contactPhone'
  | 'physician'
  | 'physicianCity'
  | 'physicianPhone'
> {
  const blank = (p: number) => rng.chance(Math.min(0.95, p * o.blankRate))
  const gender = genderFor(first, rng)
  const nick = NICKNAMES[first]
  const preferredName = nick && rng.chance(0.45) ? rng.pick(nick) : ''
  const hasContact = !blank(0.15)
  const relation = hasContact ? rng.weighted(RELATIONSHIPS) : ''
  const family = ['Spouse', 'Wife', 'Husband', 'Daughter', 'Son', 'Sister', 'Brother']
  const contactLast =
    family.includes(relation) &&
    rng.chance(relation === 'Daughter' || relation === 'Sister' ? 0.6 : 0.85)
      ? last
      : pickLast(rng, o)
  const hasDoctor = !blank(0.08)
  return {
    preferredName,
    gender,
    howHeard: blank(0.1) ? '' : rng.pick(HOW_HEARD),
    contactName: hasContact ? `${rng.pick(FIRST_NAMES)} ${contactLast}` : '',
    contactRelation: relation,
    contactPhone: hasContact ? makePhone(rng, focusDigits) : '',
    physician: hasDoctor ? `Dr. ${pickLast(rng, { ...o, hardNames: false, accents: false })}` : '',
    physicianCity: hasDoctor ? (rng.chance(0.8) ? 'Kamloops' : homeCity) : '',
    physicianPhone: hasDoctor && !blank(0.35) ? makePhone(rng, focusDigits) : '',
  }
}

export function generateRecord(index: number, o: GenOptions, rng: Rng): MemberRecord {
  const focus = o.focusChars ?? []
  const focusDigits = focus.filter((c) => DIGITS.includes(c))
  const focusFields = new Set(o.focusFields ?? [])
  const blank = (p: number) => rng.chance(Math.min(0.95, p * o.blankRate))

  const first = pickFirst(rng, o)
  const last = pickLast(rng, o)
  const place = rng.weighted(PLACES.map((p) => [p, p.weight] as const))
  const dob = makeDob(rng)
  const mixedStyles: [DateStyle, number][] = [
    ['dmy-slash', 30],
    ['long', 25],
    ['long-comma', 15],
    ['iso', 15],
    ['short', 15],
  ]
  const dateStyle: DateStyle = o.mixedDates
    ? rng.weighted(mixedStyles)
    : rng.chance(0.6)
      ? 'dmy-slash'
      : 'long'
  const hasAids = rng.chance(0.55)
  const hasTinnitus = rng.chance(0.35)
  const ear = () =>
    rng.weighted<string>([
      ['Both', 55],
      ['L', 22],
      ['R', 23],
    ])
  const occ = rng.weighted<string>([
    ['Retired', 60],
    ['Working', 20],
    ['free', 15],
    ['', 5],
  ])

  const answers: Record<FieldKey, string> = {
    firstName: first,
    lastName: last,
    membership: makeMembership(rng, focusDigits),
    dob: toISO(dob),
    phone1: makePhone(rng, focusDigits),
    phone2: blank(0.6) ? '' : makePhone(rng, focusDigits),
    email: blank(0.06) ? '' : makeEmail(first, last, rng),
    street: makeStreet(rng),
    city: place.city,
    province: place.province,
    postal: makePostal(rng, rng.pick(place.fsa), focus),
    occupation: occ === 'free' ? rng.pick(OCCUPATIONS_FREE) : blank(0.06) ? '' : occ,
    reason: makeReason(rng),
    hearingAids: hasAids ? 'Y' : 'N',
    hearingAidsEar: hasAids ? ear() : '',
    tinnitus: hasTinnitus ? 'Y' : 'N',
    tinnitusEar: hasTinnitus ? ear() : '',
    apptTime: blank(0.15) ? '' : rng.pick(APPT_TIMES),
    preferredName: '',
    gender: '',
    howHeard: '',
    contactName: '',
    contactRelation: '',
    contactPhone: '',
    physician: '',
    physicianCity: '',
    physicianPhone: '',
  }
  Object.assign(answers, clinicExtras(first, last, place.city, o, rng.fork('clinic'), focusDigits))

  const phoneStyle = rng.weighted<PhoneFormat>([
    ['paren', 30],
    ['dot', 15],
    ['plain', 15],
    ['dash', 30],
    ['space', 10],
  ])
  const caps = rng.chance(0.2)
  const nameCase = (s: string) => (caps ? s.toUpperCase() : s)
  const postalStyle = rng.weighted<string>([
    ['std', 60],
    ['nospace', 25],
    ['lower', 15],
  ])
  const writePostal = (p: string) =>
    postalStyle === 'std' ? p : postalStyle === 'nospace' ? p.replace(' ', '') : p.toLowerCase()
  const memberStyle = rng.weighted<string>([
    ['plain', 50],
    ['groups', 35],
    ['dash', 15],
  ])
  const writeMember = (m: string) =>
    memberStyle === 'plain'
      ? m
      : `${m.slice(0, 4)}${memberStyle === 'dash' ? '-' : ' '}${m.slice(4, 8)}${memberStyle === 'dash' ? '-' : ' '}${m.slice(8)}`
  const cityCase = rng.chance(0.15) ? (s: string) => s.toUpperCase() : (s: string) => s

  const w = {} as Record<FieldKey, WrittenField>
  for (const key of FIELD_KEYS) w[key] = written(answers[key])
  w.firstName = written(nameCase(first))
  w.lastName = written(nameCase(last))
  w.membership = written(writeMember(answers.membership))
  w.dob = written(writeDate(dob, dateStyle, rng))
  w.phone1 = written(formatPhone(answers.phone1, phoneStyle))
  w.phone2 = written(answers.phone2 ? formatPhone(answers.phone2, phoneStyle) : '')
  w.contactPhone = written(
    answers.contactPhone ? formatPhone(answers.contactPhone, phoneStyle) : '',
  )
  w.physicianPhone = written(
    answers.physicianPhone ? formatPhone(answers.physicianPhone, phoneStyle) : '',
  )
  w.preferredName = written(nameCase(answers.preferredName))
  w.contactName = written(nameCase(answers.contactName))
  w.physicianCity = written(cityCase(answers.physicianCity))
  if (answers.physician && rng.fork('dr').chance(0.35))
    w.physician = written(answers.physician.replace('Dr. ', 'Dr '))
  w.city = written(cityCase(answers.city))
  w.postal = written(writePostal(answers.postal))

  // Members sometimes write N/A in a field they skip. The answer key stays blank.
  for (const key of NA_FIELDS) {
    if (!answers[key] && rng.chance(0.3)) w[key] = written('N/A')
  }

  const included = new Set(o.fields)

  // Crossed-out mistakes, followed by the right value.
  const correctable: FieldKey[] = (
    [
      'phone1',
      'membership',
      'postal',
      'dob',
      'lastName',
      'firstName',
      'street',
      'email',
      'contactPhone',
      'contactName',
      'physicianPhone',
    ] as FieldKey[]
  ).filter((k) => included.has(k) && answers[k])
  let nCorr = Math.floor(o.correctionRate) + (rng.chance(o.correctionRate % 1) ? 1 : 0)
  const corrPool = rng.shuffle([...correctable.filter((k) => focusFields.has(k)), ...correctable])
  const corrected = new Set<FieldKey>()
  for (const k of corrPool) {
    if (nCorr <= 0) break
    if (corrected.has(k)) continue
    corrected.add(k)
    w[k] = { ...w[k], crossedOut: mutate(w[k].plain, rng) }
    nCorr--
  }

  // Look-alike glyphs, only where context resolves them.
  if (o.ambiguity > 0) {
    const p = (k: FieldKey) => Math.min(1, o.ambiguity * (focusFields.has(k) ? 1.6 : 1))
    const subs = () => rng.int(1, 2)
    for (const k of [
      'phone1',
      'phone2',
      'membership',
      'contactPhone',
      'physicianPhone',
    ] as FieldKey[]) {
      if (answers[k] && rng.chance(p(k)))
        w[k] = { ...w[k], text: ambiguateDigits(w[k].plain, rng, subs(), focus) }
    }
    if (rng.chance(p('postal')))
      w.postal = { ...w.postal, text: ambiguatePostal(w.postal.plain, rng, subs()) }
    const emailShown = included.has('email') && answers.email
    if (emailShown) {
      const local = answers.email.split('@')[0]
      for (const k of ['lastName', 'firstName'] as FieldKey[]) {
        const key = nameKey(answers[k])
        if (key.length >= 3 && local.includes(key) && rng.chance(p(k) * 0.8)) {
          w[k] = { ...w[k], text: ambiguateName(w[k].plain, rng, 1) }
        }
      }
    }
  }

  return {
    index,
    answers,
    written: w,
    dateStyle,
    dobHint: dateStyle === 'dmy-slash',
    phoneStyle,
  }
}

export function generateRecords(o: GenOptions): MemberRecord[] {
  const root = new Rng(`records:${o.seed}`)
  const out: MemberRecord[] = []
  for (let i = 0; i < o.count; i++) out.push(generateRecord(i, o, root.fork(`r${i}`)))
  return out
}
