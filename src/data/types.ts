import type { FieldKey } from './fields'

export type DateStyle = 'dmy-slash' | 'long' | 'long-comma' | 'iso' | 'short'

export interface WrittenField {
  /** Exactly what is drawn on the form, including any look-alike glyphs. */
  text: string
  /** What the member meant to write, before look-alike glyphs. */
  plain: string
  /** A mistake the member wrote and crossed out. */
  crossedOut?: string
}

export interface MemberRecord {
  index: number
  /** Canonical answer key. Blank string means the cell should stay blank. */
  answers: Record<FieldKey, string>
  written: Record<FieldKey, WrittenField>
  dateStyle: DateStyle
  /** True when the form prints a DD/MM/YYYY hint under the date field. */
  dobHint: boolean
  phoneStyle: string
}

export interface GenOptions {
  seed: string
  count: number
  fields: FieldKey[]
  hardNames: boolean
  accents: boolean
  mixedDates: boolean
  /** Expected crossed-out corrections per form. */
  correctionRate: number
  /** Chance (0 to 1) that an eligible field uses look-alike glyphs. */
  ambiguity: number
  /** Multiplier for how often optional fields are left blank. */
  blankRate: number
  /** Characters to favour, from "Practice my weak spots". */
  focusChars?: string[]
  /** Fields to make harder, from "Practice my weak spots". */
  focusFields?: FieldKey[]
}
