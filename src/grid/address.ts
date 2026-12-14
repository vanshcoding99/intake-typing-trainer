/** Column index 0 to A, 25 to Z, 26 to AA. */
export function colLetter(c: number): string {
  let s = ''
  let n = c + 1
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export function colIndex(letters: string): number {
  let n = 0
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

/** Sheet row number (1-based, row 1 is the header row) and column index. */
export interface SheetRef {
  row: number
  col: number
}

export function parseRef(ref: string): SheetRef | null {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(ref.trim())
  if (!m) return null
  return { col: colIndex(m[1]), row: Number(m[2]) }
}

/** Name box text for a data cell. Data row 0 is sheet row 2. */
export function cellName(r: number, c: number): string {
  return `${colLetter(c)}${r + 2}`
}

export function key(r: number, c: number): string {
  return `${r}:${c}`
}
