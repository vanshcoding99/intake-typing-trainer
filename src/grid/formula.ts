import { parseRef } from './address'

/**
 * Small formula engine for the Sheet Skills activity.
 * Supports strings, numbers, cell references, & joining, parentheses and
 * PROPER, UPPER, LOWER, TRIM, LEN, REGEXREPLACE, REGEXMATCH, CONCATENATE,
 * LEFT, RIGHT, MID and SUBSTITUTE.
 */

export type Value = string | number | boolean

export class FormulaError extends Error {
  constructor(public code: '#ERROR!' | '#NAME?' | '#REF!' | '#VALUE!' | '#N/A') {
    super(code)
  }
}

type Token =
  | { t: 'str'; v: string }
  | { t: 'num'; v: number }
  | { t: 'ref'; v: string }
  | { t: 'name'; v: string }
  | { t: 'op'; v: string }

function tokenize(src: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) {
      i++
    } else if (c === '"') {
      let s = ''
      i++
      while (i < src.length) {
        if (src[i] === '"') {
          if (src[i + 1] === '"') {
            s += '"'
            i += 2
            continue
          }
          break
        }
        s += src[i++]
      }
      if (src[i] !== '"') throw new FormulaError('#ERROR!')
      i++
      out.push({ t: 'str', v: s })
    } else if (/[0-9.]/.test(c)) {
      const m = /^\d*\.?\d+/.exec(src.slice(i))
      if (!m) throw new FormulaError('#ERROR!')
      out.push({ t: 'num', v: Number(m[0]) })
      i += m[0].length
    } else if (/[A-Za-z$_]/.test(c)) {
      const m = /^[A-Za-z_$][A-Za-z0-9_$.]*/.exec(src.slice(i))!
      const word = m[0]
      i += word.length
      if (parseRef(word) && src[i] !== '(') out.push({ t: 'ref', v: word })
      else out.push({ t: 'name', v: word.toUpperCase() })
    } else if ('&(),+-*/'.includes(c)) {
      out.push({ t: 'op', v: c })
      i++
    } else {
      throw new FormulaError('#ERROR!')
    }
  }
  return out
}

export type CellGetter = (row: number, col: number) => Value

const toStr = (v: Value): string => (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v))
const toNum = (v: Value): number => {
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v.trim() === '') return 0
  const n = Number(v)
  if (Number.isNaN(n)) throw new FormulaError('#VALUE!')
  return n
}

function sheetsRegex(pattern: string): RegExp {
  try {
    return new RegExp(pattern, 'g')
  } catch {
    throw new FormulaError('#ERROR!')
  }
}

const FUNCS: Record<string, (args: Value[]) => Value> = {
  PROPER: ([s]) =>
    toStr(s)
      .toLowerCase()
      .replace(/(^|[^\p{L}])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()),
  UPPER: ([s]) => toStr(s).toUpperCase(),
  LOWER: ([s]) => toStr(s).toLowerCase(),
  TRIM: ([s]) => toStr(s).trim().replace(/ +/g, ' '),
  LEN: ([s]) => [...toStr(s)].length,
  REGEXREPLACE: ([s, re, rep]) => toStr(s).replace(sheetsRegex(toStr(re)), toStr(rep)),
  REGEXMATCH: ([s, re]) => new RegExp(toStr(re)).test(toStr(s)),
  CONCATENATE: (args) => args.map(toStr).join(''),
  LEFT: ([s, n = 1]) => toStr(s).slice(0, toNum(n)),
  RIGHT: ([s, n = 1]) => {
    const k = toNum(n)
    return k <= 0 ? '' : toStr(s).slice(-k)
  },
  MID: ([s, start, len]) => toStr(s).substr(toNum(start) - 1, toNum(len)),
  SUBSTITUTE: ([s, a, b]) => toStr(s).split(toStr(a)).join(toStr(b)),
}

const ARITY: Record<string, [number, number]> = {
  PROPER: [1, 1],
  UPPER: [1, 1],
  LOWER: [1, 1],
  TRIM: [1, 1],
  LEN: [1, 1],
  REGEXREPLACE: [3, 3],
  REGEXMATCH: [2, 2],
  CONCATENATE: [1, 30],
  LEFT: [1, 2],
  RIGHT: [1, 2],
  MID: [3, 3],
  SUBSTITUTE: [3, 3],
}

export function evaluateFormula(src: string, get: CellGetter): Value {
  const tokens = tokenize(src.replace(/^=/, ''))
  let p = 0
  const peek = () => tokens[p]
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v
  const expect = (v: string) => {
    if (!isOp(v)) throw new FormulaError('#ERROR!')
    p++
  }

  function concat(): Value {
    let left = additive()
    while (isOp('&')) {
      p++
      left = toStr(left) + toStr(additive())
    }
    return left
  }
  function additive(): Value {
    let left = multiplicative()
    while (isOp('+') || isOp('-')) {
      const op = tokens[p++].v
      const r = multiplicative()
      left = op === '+' ? toNum(left) + toNum(r) : toNum(left) - toNum(r)
    }
    return left
  }
  function multiplicative(): Value {
    let left = unary()
    while (isOp('*') || isOp('/')) {
      const op = tokens[p++].v
      const r = unary()
      if (op === '/' && toNum(r) === 0) throw new FormulaError('#VALUE!')
      left = op === '*' ? toNum(left) * toNum(r) : toNum(left) / toNum(r)
    }
    return left
  }
  function unary(): Value {
    if (isOp('-')) {
      p++
      return -toNum(unary())
    }
    return primary()
  }
  function primary(): Value {
    const tk = tokens[p++]
    if (!tk) throw new FormulaError('#ERROR!')
    if (tk.t === 'str' || tk.t === 'num') return tk.v
    if (tk.t === 'ref') {
      const r = parseRef(tk.v)
      if (!r) throw new FormulaError('#REF!')
      return get(r.row, r.col)
    }
    if (tk.t === 'op' && tk.v === '(') {
      const v = concat()
      expect(')')
      return v
    }
    if (tk.t === 'name') {
      if (tk.v === 'TRUE') return true
      if (tk.v === 'FALSE') return false
      const fn = FUNCS[tk.v]
      if (!fn) throw new FormulaError('#NAME?')
      expect('(')
      const args: Value[] = []
      if (!isOp(')')) {
        args.push(concat())
        while (isOp(',')) {
          p++
          args.push(concat())
        }
      }
      expect(')')
      const [min, max] = ARITY[tk.v]
      if (args.length < min || args.length > max) throw new FormulaError('#N/A')
      return fn(args)
    }
    throw new FormulaError('#ERROR!')
  }

  const v = concat()
  if (p !== tokens.length) throw new FormulaError('#ERROR!')
  return v
}

/**
 * Display value of every data cell. `header` is sheet row 1. Data row r is
 * sheet row r + 2. Cycles show #REF!.
 */
export function computeDisplay(header: string[], data: string[][]): string[][] {
  const cache = new Map<string, Value>()
  const visiting = new Set<string>()
  const get = (row: number, col: number): Value => {
    if (row === 1) return header[col] ?? ''
    const r = row - 2
    if (r < 0 || r >= data.length || col < 0 || col >= (data[r]?.length ?? 0)) return ''
    const raw = data[r][col] ?? ''
    if (!raw.startsWith('=') || raw.length < 2) return raw
    const k = `${r}:${col}`
    if (cache.has(k)) return cache.get(k)!
    if (visiting.has(k)) throw new FormulaError('#REF!')
    visiting.add(k)
    try {
      const v = evaluateFormula(raw, get)
      cache.set(k, v)
      return v
    } finally {
      visiting.delete(k)
    }
  }
  return data.map((row, r) =>
    row.map((raw, c) => {
      if (!raw.startsWith('=') || raw.length < 2) return raw
      try {
        return toStr(get(r + 2, c))
      } catch (e) {
        return e instanceof FormulaError ? e.code : '#ERROR!'
      }
    }),
  )
}
