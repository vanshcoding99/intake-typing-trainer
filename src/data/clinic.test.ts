import { describe, expect, it } from 'vitest'
import { paperFields, PRESETS } from './difficulty'
import { BOXED_FIELDS, CLINIC_FIELDS } from './fields'
import { generateRecords, genderFor } from './generator'
import { Rng } from './rng'
import { compareField } from '../scoring/compare'

const records = generateRecords({
  ...PRESETS.hard,
  seed: 'clinic-test',
  count: 200,
  fields: CLINIC_FIELDS,
})

describe('clinic fields', () => {
  it('keeps secondary contact and physician values consistent', () => {
    for (const r of records) {
      const a = r.answers
      expect(!!a.contactName).toBe(!!a.contactRelation)
      expect(!!a.contactName).toBe(!!a.contactPhone)
      expect(!!a.physician).toBe(!!a.physicianCity)
      if (a.physicianPhone) expect(a.physician).not.toBe('')
      if (a.physician) expect(a.physician).toMatch(/^Dr\. /)
    }
  })

  it('uses only fictional 555-01XX phone numbers', () => {
    for (const r of records) {
      for (const k of ['contactPhone', 'physicianPhone'] as const) {
        if (r.answers[k]) expect(r.answers[k]).toMatch(/^\d{3}-555-01\d\d$/)
      }
    }
  })

  it('gives every member a gender and some a preferred name', () => {
    expect(records.every((r) => ['M', 'F', 'X'].includes(r.answers.gender))).toBe(true)
    expect(records.some((r) => r.answers.preferredName)).toBe(true)
    expect(genderFor('Robert', new Rng('g1'))).toMatch(/^[MX]$/)
  })

  it('scores gender as a letter or a word', () => {
    expect(compareField('gender', 'F', 'female').correct).toBe(true)
    expect(compareField('gender', 'F', 'f').correct).toBe(true)
    expect(compareField('gender', 'M', 'F').correct).toBe(false)
  })
})

describe('paperFields', () => {
  it('only gives columns that the paper style draws', () => {
    for (const level of ['easy', 'normal', 'hard'] as const) {
      expect(paperFields(level, 'clinic', []).every((k) => CLINIC_FIELDS.includes(k))).toBe(true)
      expect(paperFields(level, 'boxed', []).every((k) => BOXED_FIELDS.includes(k))).toBe(true)
    }
    expect(paperFields('custom', 'clinic', ['email', 'reason'])).toEqual(
      paperFields('normal', 'clinic', []),
    )
  })
})
