/** Levenshtein distance, similarity and character alignment. */

export function levenshtein(a: string, b: string): number {
  const A = [...a]
  const B = [...b]
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]
    for (let j = 1; j <= B.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[B.length]
}

export function similarity(a: string, b: string): number {
  const len = Math.max([...a].length, [...b].length)
  return len === 0 ? 1 : 1 - levenshtein(a, b) / len
}

export interface AlignPair {
  /** Expected character, or null for an extra typed character. */
  e: string | null
  /** Typed character, or null for a missed character. */
  t: string | null
}

/** Align two strings with a minimal edit script. Ties prefer substitutions. */
export function align(expected: string, typed: string): AlignPair[] {
  const A = [...expected]
  const B = [...typed]
  const n = A.length
  const m = B.length
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = 0; i <= n; i++) d[i][0] = i
  for (let j = 0; j <= m; j++) d[0][j] = j
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1),
      )
  const out: AlignPair[] = []
  let i = n
  let j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)) {
      out.push({ e: A[i - 1], t: B[j - 1] })
      i--
      j--
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      out.push({ e: A[i - 1], t: null })
      i--
    } else {
      out.push({ e: null, t: B[j - 1] })
      j--
    }
  }
  return out.reverse()
}

export type DiffKind = 'same' | 'wrong' | 'missing' | 'extra'

export interface DiffChunk {
  kind: DiffKind
  expected: string
  typed: string
}

/** Group an alignment into chunks for display. */
export function diffChunks(expected: string, typed: string): DiffChunk[] {
  const out: DiffChunk[] = []
  for (const p of align(expected, typed)) {
    const kind: DiffKind =
      p.e === p.t ? 'same' : p.e === null ? 'extra' : p.t === null ? 'missing' : 'wrong'
    const last = out[out.length - 1]
    if (last && last.kind === kind) {
      last.expected += p.e ?? ''
      last.typed += p.t ?? ''
    } else out.push({ kind, expected: p.e ?? '', typed: p.t ?? '' })
  }
  return out
}
