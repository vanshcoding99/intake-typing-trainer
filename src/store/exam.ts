import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { DifficultyConfig } from '../data/difficulty'
import type { FieldKey } from '../data/fields'
import type { GenOptions } from '../data/types'
import type { GridThemeName } from '../grid/themes'
import type { TrickState } from '../modes/exam/tricks'
import type { InterruptionResult } from './history'

export interface ExamSession {
  id: string
  mode: 'exam' | 'practice'
  seed: string
  config: DifficultyConfig
  fields: FieldKey[]
  genExtra?: Partial<GenOptions>
  customSetId?: string
  interruptions: boolean
  theme: GridThemeName
  autoAdvance: boolean
  typed: string[][]
  flags: string[]
  startedAt: number | null
  keystrokes: number
  currentFile: number
  interruptionLog: InterruptionResult[]
  /** Manager tricks for this test, when turned on. */
  tricks?: TrickState
}

interface ExamStore {
  session: ExamSession | null
  start(
    s: Omit<
      ExamSession,
      'typed' | 'flags' | 'startedAt' | 'keystrokes' | 'currentFile' | 'interruptionLog' | 'id'
    >,
    rows: number,
  ): void
  update(patch: Partial<ExamSession>): void
  end(): void
}

/** The test in progress. Kept in session storage so a reload does not lose typing. */
export const useExam = create<ExamStore>()(
  persist(
    (set) => ({
      session: null,
      start: (s, rows) =>
        set({
          session: {
            ...s,
            id: `${Date.now().toString(36)}`,
            typed: Array.from({ length: rows }, () => s.fields.map(() => '')),
            flags: [],
            startedAt: null,
            keystrokes: 0,
            currentFile: 0,
            interruptionLog: [],
          },
        }),
      update: (patch) => set((st) => (st.session ? { session: { ...st.session, ...patch } } : st)),
      end: () => set({ session: null }),
    }),
    { name: 'itt-exam', storage: createJSONStorage(() => sessionStorage) },
  ),
)
