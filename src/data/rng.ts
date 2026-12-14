/** Seeded pseudo random number generator (mulberry32) plus helpers. */

export function hashString(input: string): number {
  // cyrb53 style hash folded to 32 bits so typed seeds like "kamloops" work.
  let h1 = 0xdeadbeef ^ 0
  let h2 = 0x41c6ce57 ^ 0
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h1 ^ h2) >>> 0
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class Rng {
  private readonly nextFn: () => number

  constructor(seed: number | string) {
    this.nextFn = mulberry32(typeof seed === 'string' ? hashString(seed) : seed)
  }

  /** Float in [0, 1). */
  next(): number {
    return this.nextFn()
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min)
  }

  /** Roughly normal value centered at 0 with the given spread. */
  gauss(spread = 1): number {
    return ((this.next() + this.next() + this.next()) / 1.5 - 1) * spread
  }

  chance(p: number): boolean {
    return this.next() < p
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('pick from empty list')
    return items[Math.floor(this.next() * items.length)]
  }

  weighted<T>(items: readonly (readonly [T, number])[]): T {
    const total = items.reduce((sum, [, w]) => sum + w, 0)
    let r = this.next() * total
    for (const [item, w] of items) {
      r -= w
      if (r < 0) return item
    }
    return items[items.length - 1][0]
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  /** Derive an independent generator, so adding draws in one place does not shift another. */
  fork(label: string): Rng {
    return new Rng(hashString(`${label}:${Math.floor(this.next() * 2 ** 32)}`))
  }
}

export function randomSeed(): string {
  const words = [
    'maple',
    'river',
    'sage',
    'cedar',
    'pine',
    'aspen',
    'birch',
    'lake',
    'ridge',
    'canyon',
  ]
  const w = words[Math.floor(Math.random() * words.length)]
  return `${w}-${Math.floor(Math.random() * 9000 + 1000)}`
}
