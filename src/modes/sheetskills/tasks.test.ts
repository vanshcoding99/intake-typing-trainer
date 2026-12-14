import { describe, expect, it } from 'vitest'
import { computeDisplay } from '../../grid/formula'
import { TASKS } from './tasks'

const task = (id: string) => TASKS.find((t) => t.id === id)!

describe('sheet skill tasks', () => {
  it('none start solved', () => {
    for (const t of TASKS) {
      const ctx = {
        raw: t.data,
        display: computeDisplay(t.headers, t.data),
        active: t.start,
        keys: new Set<string>(),
        clicked: false,
      }
      expect(t.check(ctx), t.id).toBe(false)
    }
  })
  it('the cleanup formulas solve their tasks', () => {
    const cases: [string, (r: number) => string][] = [
      ['clean-proper', (r) => `=PROPER(A${r})`],
      ['clean-trim', (r) => `=TRIM(A${r})`],
      ['clean-digits', (r) => `=REGEXREPLACE(A${r}, "[^0-9]", "")`],
    ]
    for (const [id, f] of cases) {
      const t = task(id)
      const raw = t.data.map((row, i) => [row[0], f(i + 2)])
      expect(
        t.check({
          raw,
          display: computeDisplay(t.headers, raw),
          active: t.start,
          keys: new Set(),
          clicked: false,
        }),
        id,
      ).toBe(true)
    }
  })
})
