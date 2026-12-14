import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CharStat {
  seen: number
  wrong: number
}

interface ProgressStore {
  /** Per character results from the Character Trainer. */
  charStats: Record<string, CharStat>
  /** "expected|typed" to count, from every activity. */
  confusion: Record<string, number>
  quizScores: Record<string, { score: number; total: number; date: string }>
  sheetSkills: Record<string, boolean>
  /** Days (YYYY-MM-DD, local) with any activity. */
  activeDays: string[]
  recordChar(target: string, correct: boolean, typed: string): void
  recordConfusions(list: { expected: string; typed: string; count?: number }[]): void
  recordQuiz(id: string, score: number, total: number): void
  completeSkill(id: string): void
  markActive(): void
  reset(): void
  replaceAll(p: Partial<ProgressData>): void
}

export type ProgressData = Pick<
  ProgressStore,
  'charStats' | 'confusion' | 'quizScores' | 'sheetSkills' | 'activeDays'
>

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const EMPTY: ProgressData = {
  charStats: {},
  confusion: {},
  quizScores: {},
  sheetSkills: {},
  activeDays: [],
}

export const useProgress = create<ProgressStore>()(
  persist(
    (set) => ({
      ...EMPTY,
      recordChar: (target, correct, typed) =>
        set((s) => {
          const cur = s.charStats[target] ?? { seen: 0, wrong: 0 }
          const confusion = { ...s.confusion }
          if (!correct && typed)
            confusion[`${target}|${typed}`] = (confusion[`${target}|${typed}`] ?? 0) + 1
          return {
            charStats: {
              ...s.charStats,
              [target]: { seen: cur.seen + 1, wrong: cur.wrong + (correct ? 0 : 1) },
            },
            confusion,
            activeDays: s.activeDays.includes(today()) ? s.activeDays : [...s.activeDays, today()],
          }
        }),
      recordConfusions: (list) =>
        set((s) => {
          const confusion = { ...s.confusion }
          for (const c of list) {
            if (!c.expected || !c.typed) continue
            const k = `${c.expected}|${c.typed}`
            confusion[k] = (confusion[k] ?? 0) + (c.count ?? 1)
          }
          return { confusion }
        }),
      recordQuiz: (id, score, total) =>
        set((s) => ({
          quizScores: { ...s.quizScores, [id]: { score, total, date: new Date().toISOString() } },
        })),
      completeSkill: (id) => set((s) => ({ sheetSkills: { ...s.sheetSkills, [id]: true } })),
      markActive: () =>
        set((s) =>
          s.activeDays.includes(today()) ? s : { activeDays: [...s.activeDays, today()] },
        ),
      reset: () => set(EMPTY),
      replaceAll: (p) => set({ ...EMPTY, ...p }),
    }),
    { name: 'itt-progress', version: 1 },
  ),
)

/** Consecutive days up to today (or yesterday) with activity. */
export function currentStreak(days: string[]): number {
  const set = new Set(days)
  const d = new Date()
  const key = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  if (!set.has(key(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(key(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}
