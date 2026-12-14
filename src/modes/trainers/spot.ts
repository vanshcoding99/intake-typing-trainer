import { AREA_CODES } from '../../data/formats'
import type { Rng } from '../../data/rng'
import type { MemberRecord } from '../../data/types'

export const SPOT_FIELDS = ['name', 'membership', 'phone', 'dob', 'postal'] as const
export type SpotField = (typeof SPOT_FIELDS)[number]
export const SPOT_LABELS: Record<SpotField, string> = {
  name: 'Name',
  membership: 'Membership #',
  phone: 'Phone',
  dob: 'Date of birth',
  postal: 'Postal code',
}

export interface SpotDiff {
  field: SpotField
  explain: string
  /** True when the change is in the last four characters. */
  nearEnd: boolean
}

export interface SpotItem {
  original: Record<SpotField, string>
  copy: Record<SpotField, string>
  diffs: SpotDiff[]
}

export function spotValues(r: MemberRecord): Record<SpotField, string> {
  return {
    name: `${r.answers.firstName} ${r.answers.lastName}`,
    membership: r.answers.membership,
    phone: r.answers.phone1,
    dob: r.answers.dob,
    postal: r.answers.postal,
  }
}

function transposeNearEnd(s: string, rng: Rng, endBias = 0.8): { s: string; at: number } | null {
  const idx = [...s].map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0)
  const pairs: [number, number][] = []
  for (let k = 0; k < idx.length - 1; k++)
    if (s[idx[k]] !== s[idx[k + 1]]) pairs.push([idx[k], idx[k + 1]])
  if (!pairs.length) return null
  const late = pairs.filter(([a]) => a >= s.length - 5)
  const [a, b] = late.length && rng.chance(endBias) ? rng.pick(late) : rng.pick(pairs)
  const arr = [...s]
  ;[arr[a], arr[b]] = [arr[b], arr[a]]
  return { s: arr.join(''), at: a }
}

/** Change one field in a believable way. Returns null if this field cannot be changed. */
export function mutateSpot(
  field: SpotField,
  value: string,
  rng: Rng,
): { value: string; diff: SpotDiff } | null {
  const end = (at: number) => at >= value.length - 4
  switch (field) {
    case 'membership': {
      const t = transposeNearEnd(value, rng)
      return (
        t && {
          value: t.s,
          diff: {
            field,
            explain: `Two digits swapped (${value.slice(t.at, t.at + 2)} became ${t.s.slice(t.at, t.at + 2)})`,
            nearEnd: end(t.at),
          },
        }
      )
    }
    case 'phone': {
      if (rng.chance(0.35)) {
        const other = rng.pick(AREA_CODES.filter((a) => a !== value.slice(0, 3)))
        return {
          value: other + value.slice(3),
          diff: {
            field,
            explain: `Wrong area code (${value.slice(0, 3)} became ${other})`,
            nearEnd: false,
          },
        }
      }
      const t = transposeNearEnd(value, rng)
      return (
        t && {
          value: t.s,
          diff: {
            field,
            explain: `Two digits swapped (${value.slice(t.at, t.at + 3)} became ${t.s.slice(t.at, t.at + 3)})`,
            nearEnd: end(t.at),
          },
        }
      )
    }
    case 'dob': {
      const [y, m, d] = value.split('-')
      if (Number(d) <= 12 && d !== m && rng.chance(0.7)) {
        return {
          value: `${y}-${d}-${m}`,
          diff: { field, explain: 'Day and month swapped', nearEnd: true },
        }
      }
      const t = transposeNearEnd(value, rng, 0.5)
      return t && { value: t.s, diff: { field, explain: 'Two digits swapped', nearEnd: end(t.at) } }
    }
    case 'postal': {
      const zero = value.indexOf('0')
      if (zero >= 0 && rng.chance(0.6)) {
        const v = value.slice(0, zero) + 'O' + value.slice(zero + 1)
        return {
          value: v,
          diff: {
            field,
            explain: 'Zero typed as the letter O (postal codes never use O)',
            nearEnd: zero >= 3,
          },
        }
      }
      const t = transposeNearEnd(value.replace(' ', '~'), rng)
      if (!t) return null
      const v = t.s.replace('~', ' ')
      return { value: v, diff: { field, explain: 'Characters swapped', nearEnd: true } }
    }
    case 'name': {
      const letters = [...value].map((c, i) => (/[a-z]/.test(c) ? i : -1)).filter((i) => i > 0)
      const i = rng.pick(letters)
      if (rng.chance(0.5)) {
        return {
          value: value.slice(0, i) + value.slice(i + 1),
          diff: { field, explain: `Missing letter "${value[i]}"`, nearEnd: i >= value.length - 4 },
        }
      }
      return {
        value: value.slice(0, i) + value[i] + value.slice(i),
        diff: { field, explain: `Doubled letter "${value[i]}"`, nearEnd: i >= value.length - 4 },
      }
    }
  }
}

export function makeSpotItem(r: MemberRecord, rng: Rng): SpotItem {
  const original = spotValues(r)
  const copy = { ...original }
  const n = rng.weighted<number>([
    [0, 1],
    [1, 4],
    [2, 3],
    [3, 1],
  ])
  const diffs: SpotDiff[] = []
  for (const f of rng.shuffle([...SPOT_FIELDS])) {
    if (diffs.length >= n) break
    const m = mutateSpot(f, original[f], rng)
    if (m && m.value !== original[f]) {
      copy[f] = m.value
      diffs.push(m.diff)
    }
  }
  return { original, copy, diffs }
}
