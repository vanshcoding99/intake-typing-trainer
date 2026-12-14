/** Pure helpers for Canadian formats. Shared by the generator, scoring and lessons. */

export const AREA_CODES = ['250', '778', '236', '672', '257'] as const
export const POSTAL_BANNED = ['D', 'F', 'I', 'O', 'Q', 'U'] as const
export const POSTAL_LETTERS = 'ABCEGHJKLMNPRSTVWXYZ'.split('')
export const POSTAL_FIRST_LETTERS = POSTAL_LETTERS.filter((c) => c !== 'W' && c !== 'Z')
export const MEMBERSHIP_PREFIXES = ['1', '3', '8'] as const

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export const POSTAL_RE = /^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ] \d[ABCEGHJKLMNPRSTVWXYZ]\d$/

export function isValidPostal(code: string): boolean {
  return POSTAL_RE.test(code)
}

export function normalizePostal(input: string): string {
  const s = input.replace(/\s+/g, '').toUpperCase()
  return s.length === 6 ? `${s.slice(0, 3)} ${s.slice(3)}` : input.trim().toUpperCase()
}

export function isValidMembership(n: string): boolean {
  return /^[138]\d{11}$/.test(n)
}

export function digitsOnly(s: string): string {
  return s.replace(/\D/g, '')
}

/** Valid practice phone: local area code and the fictional 555-0100 to 555-0199 range. */
export function isValidPracticePhone(digits: string): boolean {
  const d = digitsOnly(digits)
  return (
    d.length === 10 &&
    (AREA_CODES as readonly string[]).includes(d.slice(0, 3)) &&
    /^55501\d\d$/.test(d.slice(3))
  )
}

export type PhoneFormat = 'dash' | 'paren' | 'dot' | 'plain' | 'space'

export const PHONE_FORMATS: Record<PhoneFormat, string> = {
  dash: '250-555-0143',
  paren: '(250) 555-0143',
  dot: '250.555.0143',
  plain: '2505550143',
  space: '250 555 0143',
}

export function formatPhone(input: string, format: PhoneFormat = 'dash'): string {
  const d = digitsOnly(input)
  if (d.length !== 10) return input
  const a = d.slice(0, 3)
  const b = d.slice(3, 6)
  const c = d.slice(6)
  switch (format) {
    case 'dash':
      return `${a}-${b}-${c}`
    case 'paren':
      return `(${a}) ${b}-${c}`
    case 'dot':
      return `${a}.${b}.${c}`
    case 'plain':
      return d
    case 'space':
      return `${a} ${b} ${c}`
  }
}

export interface YMD {
  y: number
  m: number
  d: number
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function isValidYMD({ y, m, d }: YMD): boolean {
  return y >= 1000 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export function toISO({ y, m, d }: YMD): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`
}

export type DateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY'

export function formatDate(iso: string, format: DateFormat): string {
  const p = parseISO(iso)
  if (!p) return iso
  switch (format) {
    case 'YYYY-MM-DD':
      return toISO(p)
    case 'DD/MM/YYYY':
      return `${pad(p.d)}/${pad(p.m)}/${p.y}`
    case 'MM/DD/YYYY':
      return `${pad(p.m)}/${pad(p.d)}/${p.y}`
  }
}

export function parseISO(s: string): YMD | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim())
  if (!m) return null
  const v = { y: +m[1], m: +m[2], d: +m[3] }
  return isValidYMD(v) ? v : null
}

function monthFromWord(w: string): number | null {
  const lw = w.toLowerCase().replace(/\.$/, '')
  if (lw.length < 3) return null
  const word = lw === 'sept' ? 'sep' : lw
  const i = MONTHS.findIndex((m) => m.toLowerCase().startsWith(word))
  return i >= 0 ? i + 1 : null
}

function expandYear(y: string): number {
  const n = Number(y)
  if (y.length === 4) return n
  // Two digit years on these forms are birth years in the 1900s.
  return 1900 + n
}

/**
 * Parse a typed date in any common format. Numeric dates use `numericOrder`
 * to decide day and month; a part above 12 always wins as the day.
 * Returns null when the text is not a valid date.
 */
export function parseFlexibleDate(input: string, numericOrder: 'DMY' | 'MDY' = 'DMY'): YMD | null {
  const s = input.trim().replace(/,/g, ' ').replace(/\s+/g, ' ')
  if (!s) return null
  let m = /^(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})$/.exec(s)
  if (m) return check({ y: +m[1], m: +m[2], d: +m[3] })
  m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2}|\d{4})$/.exec(s)
  if (m) {
    const a = +m[1]
    const b = +m[2]
    const y = expandYear(m[3])
    if (a > 12 && b <= 12) return check({ y, m: b, d: a })
    if (b > 12 && a <= 12) return check({ y, m: a, d: b })
    return numericOrder === 'DMY' ? check({ y, m: b, d: a }) : check({ y, m: a, d: b })
  }
  // Word months: "March 12 1948", "12 Mar 48", "Mar. 12, 1948", "1948 March 12"
  const parts = s.split(' ')
  if (parts.length === 3) {
    const idx = parts.findIndex((p) => /[a-z]/i.test(p))
    if (idx >= 0) {
      const mon = monthFromWord(parts[idx])
      if (!mon) return null
      const nums = parts.filter((_, i) => i !== idx)
      if (!nums.every((n) => /^\d+$/.test(n))) return null
      if (idx === 0) return check({ y: expandYear(nums[1]), m: mon, d: +nums[0] })
      if (idx === 1) {
        if (nums[0].length === 4) return check({ y: +nums[0], m: mon, d: +nums[1] })
        return check({ y: expandYear(nums[1]), m: mon, d: +nums[0] })
      }
      return null
    }
  }
  return null

  function check(v: YMD): YMD | null {
    return isValidYMD(v) ? v : null
  }
}

/** Strip accents: Hélène to Helene. */
export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function collapseSpaces(s: string): string {
  return s.trim().replace(/\s+/g, ' ')
}
