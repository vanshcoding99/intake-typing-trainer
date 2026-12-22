import { FIELDS, type FieldKey, type FieldKind } from '../data/fields'
import {
  collapseSpaces,
  digitsOnly,
  formatDate,
  formatPhone,
  normalizePostal,
  parseFlexibleDate,
  parseISO,
  stripAccents,
  toISO,
  type DateFormat,
  type PhoneFormat,
} from '../data/formats'
import { similarity } from './diff'

export interface ScoringOptions {
  strict: boolean
  dateFormat: DateFormat
  phoneFormat: PhoneFormat
  /** How much a flagged wrong cell counts as a mistake. */
  flaggedPenalty: number
}

export const DEFAULT_SCORING: ScoringOptions = {
  strict: false,
  dateFormat: 'YYYY-MM-DD',
  phoneFormat: 'dash',
  flaggedPenalty: 0.5,
}

export interface CompareResult {
  correct: boolean
  /** 0 to 1, for free text. */
  similarity: number
}

/** Free text: ignore case and punctuation. */
export function looseText(s: string): string {
  return collapseSpaces(
    stripAccents(s)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' '),
  )
}

const BLANK_OK = /^(n\/?a)?$/i

/** How the expected value is shown to the user, in their chosen formats. */
export function displayExpected(kind: FieldKind, expected: string, o: ScoringOptions): string {
  if (!expected) return ''
  if (kind === 'date') return formatDate(expected, o.dateFormat)
  if (kind === 'phone') return formatPhone(expected, o.phoneFormat)
  return expected
}

export function compareValue(
  kind: FieldKind,
  expectedRaw: string,
  typedRaw: string,
  o: ScoringOptions,
): CompareResult {
  const expected = collapseSpaces(expectedRaw)
  const typed = collapseSpaces(typedRaw)
  const yes = (ok: boolean, sim?: number): CompareResult => ({
    correct: ok,
    similarity: sim ?? (ok ? 1 : similarity(expected, typed)),
  })

  if (expected === '') return yes(BLANK_OK.test(typed))
  if (typed === '') return { correct: false, similarity: 0 }

  switch (kind) {
    case 'name': {
      if (o.strict) return yes(typed === expected)
      const norm = (s: string) => stripAccents(s).toLowerCase()
      return yes(norm(typed) === norm(expected))
    }
    case 'membership':
      return o.strict
        ? yes(typed === expected)
        : yes(digitsOnly(typed) === digitsOnly(expected) && !/[a-z]/i.test(typed))
    case 'phone':
      return o.strict
        ? yes(typed === formatPhone(expected, o.phoneFormat))
        : yes(digitsOnly(typed) === digitsOnly(expected) && !/[a-z]/i.test(typed))
    case 'postal':
      return o.strict
        ? yes(typed === normalizePostal(expected))
        : yes(normalizePostal(typed) === normalizePostal(expected))
    case 'date': {
      if (o.strict) return yes(typed === formatDate(expected, o.dateFormat))
      const exp = parseISO(expected)
      const got = parseFlexibleDate(typed, o.dateFormat === 'MM/DD/YYYY' ? 'MDY' : 'DMY')
      return yes(!!exp && !!got && toISO(exp) === toISO(got))
    }
    case 'email':
      return yes(typed.toLowerCase() === expected.toLowerCase())
    case 'yn': {
      const v = typed.toLowerCase()
      const want = expected.toUpperCase().startsWith('Y') ? ['y', 'yes'] : ['n', 'no']
      return yes(want.includes(v))
    }
    case 'ear': {
      const map: Record<string, string> = {
        l: 'L',
        left: 'L',
        r: 'R',
        right: 'R',
        both: 'Both',
        b: 'Both',
      }
      return yes(map[typed.toLowerCase()] === expected)
    }
    case 'gender': {
      const g = typed.trim().toLowerCase()
      const map: Record<string, string> = { m: 'M', male: 'M', f: 'F', female: 'F', x: 'X' }
      return o.strict ? yes(typed === expected) : yes(map[g] === expected)
    }
    case 'province':
      return o.strict
        ? yes(typed === expected)
        : yes(typed.replace(/\./g, '').toUpperCase() === expected.toUpperCase())
    case 'text': {
      if (o.strict) return yes(typed === expected)
      return yes(looseText(typed) === looseText(expected))
    }
    case 'freetext': {
      const sim = similarity(looseText(expected), looseText(typed))
      return { correct: sim >= 0.95, similarity: sim }
    }
  }
}

export function compareField(
  field: FieldKey,
  expected: string,
  typed: string,
  o: ScoringOptions = DEFAULT_SCORING,
): CompareResult {
  return compareValue(FIELDS[field].kind, expected, typed, o)
}
