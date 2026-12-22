import {
  BOXED_FIELDS,
  CLINIC_EASY,
  CLINIC_FIELDS,
  CLINIC_NORMAL,
  EASY_FIELDS,
  HARD_FIELDS,
  NORMAL_FIELDS,
  orderFields,
  type FieldKey,
} from './fields'
import type { GenOptions } from './types'

export type Level = 'easy' | 'normal' | 'hard' | 'custom'

/**
 * How the printed form looks. The clinic styles follow the layout of real hearing centre intake
 * forms (underlined fields, grey section bars) without any store name or logo.
 */
export type PaperStyle = 'clinic' | 'clinic-new' | 'clinic-old' | 'boxed'

export const PAPER_STYLES: { id: PaperStyle; title: string; blurb: string }[] = [
  {
    id: 'clinic',
    title: 'Clinic intake forms, mixed',
    blurb: 'A mix of the current and the older intake form layout, like a real stack.',
  },
  {
    id: 'clinic-new',
    title: 'Clinic intake form, current',
    blurb: 'Two columns, grey section bars, physician and office use sections.',
  },
  {
    id: 'clinic-old',
    title: 'Clinic intake form, older',
    blurb: 'Plain typed page with underlined fields and a privacy notice.',
  },
  {
    id: 'boxed',
    title: 'Practice form with boxes',
    blurb: 'The simple boxed form, with email, visit reason and hearing questions.',
  },
]

export function fieldsForPaper(paper: PaperStyle): FieldKey[] {
  return paper === 'boxed' ? BOXED_FIELDS : CLINIC_FIELDS
}

/** The columns for a level on a paper style. Custom keeps the chosen fields that the paper has. */
export function paperFields(level: Level, paper: PaperStyle, custom: FieldKey[]): FieldKey[] {
  if (paper === 'boxed') {
    const base = level === 'custom' ? custom : PRESETS[level].fields
    const ok = orderFields(base.filter((k) => BOXED_FIELDS.includes(k)))
    return ok.length ? ok : orderFields(NORMAL_FIELDS)
  }
  if (level === 'easy') return orderFields(CLINIC_EASY)
  if (level === 'normal') return orderFields(CLINIC_NORMAL)
  if (level === 'hard') return orderFields(CLINIC_FIELDS)
  const ok = orderFields(custom.filter((k) => CLINIC_FIELDS.includes(k)))
  return ok.length ? ok : orderFields(CLINIC_NORMAL)
}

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
  /** Missing in configs saved before paper styles existed, which means boxed. */
  paper?: PaperStyle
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
