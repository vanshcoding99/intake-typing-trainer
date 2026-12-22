import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  paperFields,
  PRESETS,
  type DifficultyConfig,
  type Level,
  type PaperStyle,
} from '../data/difficulty'
import type { DateFormat, PhoneFormat } from '../data/formats'

export type ThemeMode = 'light' | 'dark' | 'system'
export type GridTheme = 'sheets' | 'excel'

export interface Settings {
  defaultLevel: Level
  strict: boolean
  dateFormat: DateFormat
  phoneFormat: PhoneFormat
  theme: ThemeMode
  gridTheme: GridTheme
  sound: boolean
  voiceURI: string
  speechRate: number
  targetAccuracy: number
  targetKph: number
  /** How much a flagged wrong cell counts as a mistake, 0 to 1. */
  flaggedPenalty: number
  autoAdvance: boolean
  accents: boolean
  /** Look of the generated forms. */
  paper: PaperStyle
  custom: DifficultyConfig
}

interface SettingsStore extends Settings {
  set(patch: Partial<Settings>): void
  reset(): void
}

export const DEFAULT_SETTINGS: Settings = {
  defaultLevel: 'normal',
  strict: false,
  dateFormat: 'YYYY-MM-DD',
  phoneFormat: 'dash',
  theme: 'system',
  gridTheme: 'sheets',
  sound: true,
  voiceURI: '',
  speechRate: 1,
  targetAccuracy: 95,
  targetKph: 6000,
  flaggedPenalty: 0.5,
  autoAdvance: false,
  accents: false,
  paper: 'clinic',
  custom: { ...PRESETS.normal, level: 'custom' },
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: 'itt-settings', version: 1 },
  ),
)

/** Difficulty for a level, with the global accents and strict settings applied. */
export function configFor(level: Level, s: Settings = useSettings.getState()): DifficultyConfig {
  const base = level === 'custom' ? s.custom : PRESETS[level]
  const paper = s.paper ?? 'clinic'
  return {
    ...base,
    paper,
    fields: paperFields(level, paper, base.fields),
    accents: level === 'custom' ? base.accents : s.accents,
    strict: level === 'custom' ? base.strict : s.strict,
  }
}
