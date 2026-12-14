import { FIELDS, type FieldKey } from '../data/fields'
import { collapseSpaces, digitsOnly } from '../data/formats'
import { align } from './diff'

export type ConfusionType = 'swap' | 'missed' | 'extra' | 'transposed'

export interface Confusion {
  /** What the form said. */
  expected: string
  /** What was typed. */
  typed: string
  type: ConfusionType
}

/** Text used for confusion alignment, so separators and case do not add noise. */
export function confusionText(field: FieldKey, s: string): string {
  const kind = FIELDS[field].kind
  const t = collapseSpaces(s)
  if (kind === 'phone' || kind === 'membership')
    return /[a-z]/i.test(t) ? t.replace(/[\s().-]/g, '') : digitsOnly(t)
  if (kind === 'postal') return t.replace(/\s/g, '').toUpperCase()
  if (kind === 'email') return t.toLowerCase()
  if (kind === 'name') return t
  return t.toLowerCase()
}

/**
 * Find look-alike reading mistakes between expected and typed text.
 * Runs of differing characters become one confusion, so "rn" for "m"
 * is a single swap and "43" for "34" is a transposition.
 */
export function findConfusions(
  expected: string,
  typed: string,
  caseInsensitive = true,
): Confusion[] {
  const e0 = caseInsensitive ? expected.toLowerCase() : expected
  const t0 = caseInsensitive ? typed.toLowerCase() : typed
  if (e0 === t0) return []
  const pairs = align(expected, typed)
  const eq = (a: string | null, b: string | null) =>
    caseInsensitive ? a?.toLowerCase() === b?.toLowerCase() : a === b
  const out: Confusion[] = []
  let e = ''
  let t = ''
  const flush = () => {
    if (!e && !t) return
    if (e && t) {
      const isTransposed = e.length === 2 && t.length === 2 && e[0] === t[1] && e[1] === t[0]
      out.push({ expected: e, typed: t, type: isTransposed ? 'transposed' : 'swap' })
    } else if (e) out.push({ expected: e, typed: '', type: 'missed' })
    else out.push({ expected: '', typed: t, type: 'extra' })
    e = ''
    t = ''
  }
  for (const p of pairs) {
    if (p.e !== null && p.t !== null && eq(p.e, p.t)) {
      flush()
      continue
    }
    e += p.e ?? ''
    t += p.t ?? ''
  }
  flush()
  // Very long runs are not reading confusions, they are different words.
  return out.filter((c) => c.expected.length <= 3 && c.typed.length <= 3)
}

export interface ConfusionCount extends Confusion {
  count: number
}

export function countConfusions(list: Confusion[]): ConfusionCount[] {
  const map = new Map<string, ConfusionCount>()
  for (const c of list) {
    const k = `${c.type}|${c.expected}|${c.typed}`
    const cur = map.get(k)
    if (cur) cur.count++
    else map.set(k, { ...c, count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count)
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)

export function describeConfusion(c: ConfusionCount): string {
  switch (c.type) {
    case 'swap':
      return `You read ${c.expected} as ${c.typed} ${times(c.count)}`
    case 'transposed':
      return `You swapped ${c.expected} to ${c.typed} ${times(c.count)}`
    case 'missed':
      return `You left out ${c.expected} ${times(c.count)}`
    case 'extra':
      return `You added an extra ${c.typed} ${times(c.count)}`
  }
}
