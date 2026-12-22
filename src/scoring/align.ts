import type { FieldKey } from '../data/fields'
import { looseText } from './compare'
import { similarity } from './diff'

const KEY_FIELDS: FieldKey[] = ['lastName', 'firstName', 'membership', 'phone1', 'dob', 'email']

function norm(s: string): string {
  return looseText(s).replace(/\s/g, '')
}

/** How much a typed row looks like a record, 0 to 1. Names and numbers count most. */
export function rowMatch(
  answer: Record<FieldKey, string>,
  row: string[],
  fields: readonly FieldKey[],
): number {
  const keys = fields.filter((f) => KEY_FIELDS.includes(f) && answer[f])
  const use = keys.length >= 2 ? keys : fields.filter((f) => answer[f])
  if (!use.length) return 0
  let total = 0
  for (const f of use) {
    const t = row[fields.indexOf(f)] ?? ''
    total += t.trim() ? similarity(norm(answer[f]), norm(t)) : 0
  }
  return total / use.length
}

export interface Alignment {
  /** One row per answer, in answer order. Missing rows are blank. */
  typed: string[][]
  /** For each answer, the original sheet row, or -1. */
  rowOf: number[]
}

/**
 * Match typed rows to records by content, so rows can be in any order. Used when files leave and
 * come back during a test and are typed out of order.
 */
export function alignRows(
  answers: Record<FieldKey, string>[],
  typed: string[][],
  fields: readonly FieldKey[],
): Alignment {
  const rows = typed.map((r, i) => ({ r, i })).filter(({ r }) => r.some((v) => v.trim()))
  const pairs: { a: number; i: number; s: number }[] = []
  answers.forEach((ans, a) => {
    for (const { r, i } of rows) {
      const s = rowMatch(ans, r, fields)
      // A small bonus for the row in the same position breaks ties toward the usual order.
      if (s >= 0.35) pairs.push({ a, i, s: s + (i === a ? 0.01 : 0) })
    }
  })
  pairs.sort((x, y) => y.s - x.s)
  const rowOf = answers.map(() => -1)
  const used = new Set<number>()
  for (const p of pairs) {
    if (rowOf[p.a] !== -1 || used.has(p.i)) continue
    rowOf[p.a] = p.i
    used.add(p.i)
  }
  return {
    typed: rowOf.map((i) => (i >= 0 ? [...typed[i]] : fields.map(() => ''))),
    rowOf,
  }
}

/** Move flags ("row:col") to the aligned row numbers. Flags on unmatched rows are dropped. */
export function alignFlags(flags: Iterable<string>, rowOf: number[]): string[] {
  const back = new Map(rowOf.map((i, a) => [i, a]))
  const out: string[] = []
  for (const f of flags) {
    const [r, c] = f.split(':').map(Number)
    const a = back.get(r)
    if (a !== undefined) out.push(`${a}:${c}`)
  }
  return out
}
