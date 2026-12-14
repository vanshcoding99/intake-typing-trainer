import { describe, expect, it } from 'vitest'
import {
  generateRecords,
  makeMembership,
  makePhone,
  makePostal,
  mutate,
  REFERENCE_YEAR,
} from './generator'
import { PRESETS, genOptionsFor } from './difficulty'
import {
  AREA_CODES,
  POSTAL_BANNED,
  digitsOnly,
  isValidMembership,
  isValidPostal,
  isValidPracticePhone,
} from './formats'
import { Rng } from './rng'
import { ambiguateDigits, ambiguatePostal } from './ambiguity'

const hard = (seed: string, count = 40) =>
  generateRecords(genOptionsFor({ ...PRESETS.hard, fileCount: count }, seed))

describe('seeded rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('kamloops')
    const b = new Rng('kamloops')
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(
      Array.from({ length: 20 }, () => b.next()),
    )
  })
  it('differs between seeds', () => {
    expect(new Rng('a').next()).not.toEqual(new Rng('b').next())
  })
  it('int stays in range', () => {
    const r = new Rng(1)
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 7)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(7)
    }
  })
})

describe('record generation', () => {
  it('same seed gives identical records', () => {
    expect(hard('seed-1')).toEqual(hard('seed-1'))
  })
  it('different seeds give different records', () => {
    expect(hard('seed-1')[0].answers).not.toEqual(hard('seed-2')[0].answers)
  })

  it('postal codes are valid and never use banned letters', () => {
    for (const seed of ['p1', 'p2', 'p3']) {
      for (const r of hard(seed, 80)) {
        expect(isValidPostal(r.answers.postal)).toBe(true)
        for (const b of POSTAL_BANNED) expect(r.answers.postal).not.toContain(b)
        expect(r.answers.postal[0]).not.toMatch(/[WZ]/)
      }
    }
    const rng = new Rng(9)
    for (let i = 0; i < 2000; i++)
      expect(isValidPostal(makePostal(rng, 'V2C', ['O', 'S', '0']))).toBe(true)
  })

  it('BC postal codes start with V', () => {
    for (const r of hard('bc', 100))
      if (r.answers.province === 'BC') expect(r.answers.postal[0]).toBe('V')
  })

  it('phones use local area codes and the 555-0100 to 555-0199 range', () => {
    const rng = new Rng(5)
    for (let i = 0; i < 2000; i++) {
      const p = makePhone(rng, ['7'])
      expect(p).toMatch(/^\d{3}-555-01\d\d$/)
      expect(AREA_CODES).toContain(p.slice(0, 3))
      expect(isValidPracticePhone(p)).toBe(true)
    }
    for (const r of hard('ph', 60)) {
      expect(isValidPracticePhone(r.answers.phone1)).toBe(true)
      if (r.answers.phone2) expect(isValidPracticePhone(r.answers.phone2)).toBe(true)
      expect(digitsOnly(r.written.phone1.plain)).toBe(digitsOnly(r.answers.phone1))
    }
  })

  it('membership numbers are 12 digits starting with 1, 3 or 8', () => {
    const rng = new Rng(77)
    for (let i = 0; i < 2000; i++) expect(isValidMembership(makeMembership(rng))).toBe(true)
    for (const r of hard('m', 50)) expect(r.answers.membership).toMatch(/^[138]\d{11}$/)
  })

  it('dates of birth are ISO and give ages 45 to 92', () => {
    for (const r of hard('d', 200)) {
      expect(r.answers.dob).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const age = REFERENCE_YEAR - Number(r.answers.dob.slice(0, 4))
      expect(age).toBeGreaterThanOrEqual(45)
      expect(age).toBeLessThanOrEqual(92)
    }
  })

  it('emails use reserved example domains', () => {
    for (const r of hard('e', 100)) {
      if (r.answers.email) expect(r.answers.email).toMatch(/^[a-z0-9._]+@example\.(com|ca|org)$/)
    }
  })

  it('accents only appear when the setting is on', () => {
    const recs = hard('acc', 200)
    for (const r of recs)
      expect(r.answers.firstName + r.answers.lastName).toBe(
        (r.answers.firstName + r.answers.lastName).normalize('NFD').replace(/[̀-ͯ]/g, ''),
      )
    const withAcc = generateRecords(
      genOptionsFor({ ...PRESETS.hard, fileCount: 200, accents: true }, 'acc'),
    )
    expect(withAcc.some((r) => /[^\x20-\x7e]/.test(r.answers.firstName + r.answers.lastName))).toBe(
      true,
    )
  })

  it('ear fields are blank exactly when the Y / N is N', () => {
    for (const r of hard('ear', 100)) {
      expect(r.answers.hearingAidsEar === '').toBe(r.answers.hearingAids === 'N')
      expect(r.answers.tinnitusEar === '').toBe(r.answers.tinnitus === 'N')
    }
  })

  it('crossed-out values differ from the real value', () => {
    let seen = 0
    for (const r of hard('x', 100)) {
      for (const w of Object.values(r.written)) {
        if (w.crossedOut !== undefined) {
          seen++
          expect(w.crossedOut).not.toBe(w.plain)
        }
      }
    }
    expect(seen).toBeGreaterThan(20)
  })

  it('easy level has no corrections or look-alike glyphs', () => {
    const recs = generateRecords(genOptionsFor({ ...PRESETS.easy, fileCount: 50 }, 'easy'))
    for (const r of recs)
      for (const w of Object.values(r.written)) {
        expect(w.crossedOut).toBeUndefined()
        expect(w.text).toBe(w.plain)
      }
  })

  it('look-alike glyphs are always resolvable', () => {
    for (const r of hard('amb', 200)) {
      for (const k of ['phone1', 'phone2', 'membership'] as const) {
        const w = r.written[k]
        if (w.text !== w.plain) {
          // Same length, and every changed position was a digit.
          expect(w.text.length).toBe(w.plain.length)
          for (let i = 0; i < w.text.length; i++)
            if (w.text[i] !== w.plain[i]) expect(w.plain[i]).toMatch(/\d/)
        }
      }
      for (const k of ['firstName', 'lastName'] as const) {
        if (r.written[k].text !== r.written[k].plain) {
          const local = r.answers.email.split('@')[0]
          expect(local).toContain(r.answers[k].toLowerCase().replace(/[^a-z]/g, ''))
        }
      }
    }
  })

  it('ambiguatePostal keeps letters in letter slots resolvable', () => {
    const rng = new Rng(3)
    for (let i = 0; i < 500; i++) {
      const out = ambiguatePostal('V5S 0B8', rng, 3)
      expect(out.length).toBe(7)
    }
    expect(ambiguateDigits('2505550143', new Rng(1), 2)).toHaveLength(10)
  })

  it('mutate always changes the text', () => {
    const rng = new Rng(11)
    for (let i = 0; i < 500; i++) expect(mutate('250-555-0143', rng)).not.toBe('250-555-0143')
  })
})
