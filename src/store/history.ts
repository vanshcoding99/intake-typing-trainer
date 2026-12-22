import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DifficultyConfig, Level } from '../data/difficulty'
import type { FieldKey } from '../data/fields'
import type { GenOptions } from '../data/types'
import type { ScoringOptions } from '../scoring/compare'
import type { ExamSummary, FieldStat } from '../scoring/results'
import type { TrickLevel, TrickResult } from '../modes/exam/tricks'

export type ActivityMode =
  | 'exam'
  | 'practice'
  | 'characters'
  | 'spot'
  | 'filing'
  | 'drill-10key'
  | 'drill-typing'
  | 'sheet-skills'
  | 'quiz'
  | 'multitask'

export const MODE_LABELS: Record<ActivityMode, string> = {
  exam: 'Exam',
  practice: 'Practice',
  characters: 'Character Trainer',
  spot: 'Spot the Difference',
  filing: 'Alphabetical Filing',
  'drill-10key': '10-key drill',
  'drill-typing': 'Typing warm-up',
  'sheet-skills': 'Sheet Skills',
  quiz: 'Quiz',
  multitask: 'Multitasking',
}

export interface InterruptionResult {
  kind: 'call' | 'counter'
  correct: boolean
  /** Time from the interruption appearing to the answer. */
  responseMs: number
  /** Time from closing the interruption to the next keystroke in the sheet. */
  resumeMs: number | null
  detail: string
}

export interface ExamDetail {
  seed: string
  config: DifficultyConfig
  fields: FieldKey[]
  genExtra?: Partial<GenOptions>
  answers: Record<FieldKey, string>[]
  typed: string[][]
  flags: string[]
  options: ScoringOptions
  grossKeystrokes: number
  summary: ExamSummary
  customSetId?: string
  customSetName?: string
  interruptions?: InterruptionResult[]
  /** Manager tricks and how each one went. */
  tricks?: { level: TrickLevel; results: TrickResult[] }
}

export interface HistoryEntry {
  id: string
  date: string
  mode: ActivityMode
  label: string
  level?: Level
  durationMs: number
  netKph?: number
  wpm?: number
  /** 0 to 100. */
  accuracy: number
  perField?: Partial<Record<FieldKey, FieldStat>>
  exam?: ExamDetail
}

interface HistoryStore {
  entries: HistoryEntry[]
  add(e: Omit<HistoryEntry, 'id' | 'date'> & { date?: string }): string
  remove(id: string): void
  clear(): void
  replaceAll(entries: HistoryEntry[]): void
}

const MAX_DETAILED = 80

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export const useHistory = create<HistoryStore>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) => {
        const id = newId()
        set((s) => {
          const entries = [{ ...e, id, date: e.date ?? new Date().toISOString() }, ...s.entries]
          // Keep storage small: older exams keep their summary but drop typed cells.
          let detailed = 0
          for (const x of entries) {
            if (x.exam) {
              detailed++
              if (detailed > MAX_DETAILED) x.exam = undefined
            }
          }
          return { entries: entries.slice(0, 1000) }
        })
        return id
      },
      remove: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
      clear: () => set({ entries: [] }),
      replaceAll: (entries) => set({ entries }),
    }),
    { name: 'itt-history', version: 1 },
  ),
)
