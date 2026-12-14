import { EASY_FIELDS, HARD_FIELDS, NORMAL_FIELDS, orderFields, type FieldKey } from './fields'
import type { GenOptions } from './types'

export type Level = 'easy' | 'normal' | 'hard' | 'custom'

/** Everything that controls how a test looks. Custom mode edits these directly. */
export interface DifficultyConfig {
  level: Level
  fileCount: number
  /** Seconds, or 0 for no limit. */
  timeLimit: number
  fields: FieldKey[]
  fontPool: 'neat' | 'cursive' | 'messy' | 'all'
  jitter: number
  slant: number
  messiness: number
  blur: number
  pageEffects: number
  correctionRate: number
  ambiguity: number
  hardNames: boolean
  accents: boolean
  mixedDates: boolean
  blankRate: number
  strict: boolean
}

export const PRESETS: Record<Exclude<Level, 'custom'>, DifficultyConfig> = {
  easy: {
    level: 'easy',
    fileCount: 12,
    timeLimit: 0,
    fields: EASY_FIELDS,
    fontPool: 'neat',
    jitter: 0.2,
    slant: 0.1,
    messiness: 0.1,
    blur: 0,
    pageEffects: 0.15,
    correctionRate: 0,
    ambiguity: 0,
    hardNames: false,
    accents: false,
    mixedDates: false,
    blankRate: 0.5,
    strict: false,
  },
  normal: {
    level: 'normal',
    fileCount: 12,
    timeLimit: 0,
    fields: NORMAL_FIELDS,
    fontPool: 'cursive',
    jitter: 0.5,
    slant: 0.4,
    messiness: 0.4,
    blur: 0.6,
    pageEffects: 0.45,
    correctionRate: 0.15,
    ambiguity: 0,
    hardNames: false,
    accents: false,
    mixedDates: false,
    blankRate: 1,
    strict: false,
  },
  hard: {
    level: 'hard',
    fileCount: 12,
    timeLimit: 0,
    fields: HARD_FIELDS,
    fontPool: 'messy',
    jitter: 0.85,
    slant: 0.7,
    messiness: 0.8,
    blur: 1.3,
    pageEffects: 0.9,
    correctionRate: 0.9,
    ambiguity: 0.45,
    hardNames: true,
    accents: false,
    mixedDates: true,
    blankRate: 1,
    strict: false,
  },
}

export function genOptionsFor(
  cfg: DifficultyConfig,
  seed: string,
  extra?: Partial<GenOptions>,
): GenOptions {
  return {
    seed,
    count: cfg.fileCount,
    fields: orderFields(cfg.fields),
    hardNames: cfg.hardNames,
    accents: cfg.accents,
    mixedDates: cfg.mixedDates,
    correctionRate: cfg.correctionRate,
    ambiguity: cfg.ambiguity,
    blankRate: cfg.blankRate,
    ...extra,
  }
}
