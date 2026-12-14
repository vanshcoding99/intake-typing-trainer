import { FOCUS_SETS } from '../../data/confusables'
import { makePostal } from '../../data/generator'
import { HARD_LAST_NAMES, LAST_NAMES } from '../../data/names'
import type { Rng } from '../../data/rng'
import type { CharStat } from '../../store/progress'

export type ItemKind = 'chars' | 'pairs' | 'postal' | 'surnames' | 'mixed'

/** Weight a character by how often it has been missed. Unseen characters get a small boost. */
export function charWeight(stat: CharStat | undefined): number {
  if (!stat || stat.seen === 0) return 2
  const wrongRate = stat.wrong / stat.seen
  return 1 + wrongRate * 6 + (stat.seen < 4 ? 0.5 : 0)
}

export function pickAdaptive(pool: string[], stats: Record<string, CharStat>, rng: Rng): string {
  return rng.weighted(pool.map((c) => [c, charWeight(stats[c])] as const))
}

export function poolFor(setIds: string[]): string[] {
  const sets = setIds.length ? FOCUS_SETS.filter((s) => setIds.includes(s.id)) : FOCUS_SETS
  return [...new Set(sets.flatMap((s) => s.chars))]
}

/** Make one prompt string. */
export function makeItem(
  kind: ItemKind,
  setIds: string[],
  stats: Record<string, CharStat>,
  rng: Rng,
): { text: string; kind: Exclude<ItemKind, 'mixed'> } {
  const k: Exclude<ItemKind, 'mixed'> =
    kind === 'mixed' ? rng.pick(['chars', 'pairs', 'postal', 'surnames'] as const) : kind
  const pool = poolFor(setIds)
  const digits = pool.filter((c) => /^\d$/.test(c))
  if (k === 'chars') return { kind: k, text: pickAdaptive(pool, stats, rng) }
  if (k === 'pairs') {
    const d = digits.length ? digits : ['1', '7', '4', '9']
    const one = () => (rng.chance(0.7) ? pickAdaptive(d, stats, rng) : String(rng.int(0, 9)))
    return { kind: k, text: one() + one() }
  }
  if (k === 'postal') {
    const letters = pool.filter((c) => /^[A-Z]$/.test(c))
    return {
      kind: k,
      text: makePostal(rng, rng.pick(['V2C', 'V1S', 'V2B', 'V2E', 'V2H']), [...digits, ...letters]),
    }
  }
  // Surnames that contain the look-alike letters in the chosen sets.
  const multi = pool.filter((c) => /^[a-z]+$/.test(c))
  const names = [...LAST_NAMES, ...HARD_LAST_NAMES]
  const matching = multi.length
    ? names.filter((n) => multi.some((m) => n.toLowerCase().includes(m)))
    : names
  return { kind: k, text: rng.pick(matching.length ? matching : names) }
}

/** Is the answer right? Single characters are case-sensitive (l and I differ). */
export function checkAnswer(
  kind: Exclude<ItemKind, 'mixed'>,
  target: string,
  typed: string,
): boolean {
  const t = typed.trim()
  if (kind === 'chars' || kind === 'pairs') return t === target
  if (kind === 'postal') return t.replace(/\s/g, '').toUpperCase() === target.replace(/\s/g, '')
  return t.toLowerCase() === target.toLowerCase()
}
