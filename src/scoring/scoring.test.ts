import { describe, expect, it } from 'vitest'
import { compareField, DEFAULT_SCORING, type ScoringOptions } from './compare'
import { countConfusions, describeConfusion, findConfusions } from './confusion'
import { align, levenshtein, similarity } from './diff'
import { kph, scoreExam } from './results'
import type { FieldKey } from '../data/fields'

const F = DEFAULT_SCORING
const S: ScoringOptions = { ...DEFAULT_SCORING, strict: true }
const ok = (f: FieldKey, exp: string, typed: string, o = F) =>
  compareField(f, exp, typed, o).correct

describe('general rules', () => {
  it('trims and collapses spaces', () => {
    expect(ok('reason', 'Clean and check', '  clean   and check ')).toBe(true)
    expect(ok('lastName', 'Van der Berg', ' Van  der Berg ')).toBe(true)
  })
  it('blank key is correct only when blank or N/A', () => {
    expect(ok('phone2', '', '')).toBe(true)
    expect(ok('phone2', '', 'N/A')).toBe(true)
    expect(ok('phone2', '', 'n/a')).toBe(true)
    expect(ok('phone2', '', '250-555-0101')).toBe(false)
    expect(ok('phone2', '', 'none')).toBe(false)
  })
  it('a blank typed cell is wrong when the key has a value', () => {
    expect(ok('firstName', 'Mary', '')).toBe(false)
  })
})

describe('names', () => {
  it('are case-insensitive by default', () =>
    expect(ok('lastName', "O'Brien", "o'brien")).toBe(true))
  it('are case-sensitive in strict mode', () => {
    expect(ok('lastName', "O'Brien", "o'brien", S)).toBe(false)
    expect(ok('lastName', "O'Brien", "O'Brien", S)).toBe(true)
  })
  it('are accent-insensitive in forgiving mode only', () => {
    expect(ok('firstName', 'Hélène', 'Helene')).toBe(true)
    expect(ok('firstName', 'Hélène', 'Helene', S)).toBe(false)
  })
  it('still need the right letters', () => expect(ok('lastName', 'Smith', 'Srnith')).toBe(false))
})

describe('phones', () => {
  it('forgiving compares digits only', () => {
    expect(ok('phone1', '250-555-0143', '(250) 555-0143')).toBe(true)
    expect(ok('phone1', '250-555-0143', '2505550143')).toBe(true)
    expect(ok('phone1', '250-555-0143', '250-555-0134')).toBe(false)
    expect(ok('phone1', '250-555-0143', '250-555-O143')).toBe(false)
  })
  it('strict requires the chosen format', () => {
    expect(ok('phone1', '250-555-0143', '250-555-0143', S)).toBe(true)
    expect(ok('phone1', '250-555-0143', '(250) 555-0143', S)).toBe(false)
    expect(ok('phone1', '250-555-0143', '(250) 555-0143', { ...S, phoneFormat: 'paren' })).toBe(
      true,
    )
  })
})

describe('postal codes', () => {
  it('forgiving ignores case and spacing', () => {
    expect(ok('postal', 'V2C 1A1', 'v2c1a1')).toBe(true)
    expect(ok('postal', 'V2C 1A1', 'V2C  1A1')).toBe(true)
    expect(ok('postal', 'V2C 1A1', 'V2C 1A7')).toBe(false)
  })
  it('strict requires V2C 1A1 form', () => {
    expect(ok('postal', 'V2C 1A1', 'V2C 1A1', S)).toBe(true)
    expect(ok('postal', 'V2C 1A1', 'V2C1A1', S)).toBe(false)
  })
})

describe('dates', () => {
  it('forgiving accepts any valid format with the right day', () => {
    expect(ok('dob', '1948-03-12', '1948-03-12')).toBe(true)
    expect(ok('dob', '1948-03-12', '12/03/1948')).toBe(true)
    expect(ok('dob', '1948-03-12', 'March 12 1948')).toBe(true)
    expect(ok('dob', '1948-03-12', '12 Mar 48')).toBe(true)
    expect(ok('dob', '1948-03-12', '1948-12-03')).toBe(false)
  })
  it('strict requires the answer format', () => {
    expect(ok('dob', '1948-03-12', '1948-03-12', S)).toBe(true)
    expect(ok('dob', '1948-03-12', '12/03/1948', S)).toBe(false)
    expect(ok('dob', '1948-03-12', '12/03/1948', { ...S, dateFormat: 'DD/MM/YYYY' })).toBe(true)
  })
})

describe('other fields', () => {
  it('email is case-insensitive', () =>
    expect(ok('email', 'mary.smith@example.com', 'Mary.Smith@Example.com')).toBe(true))
  it('Y / N accepts words', () => {
    expect(ok('hearingAids', 'Y', 'yes')).toBe(true)
    expect(ok('hearingAids', 'Y', 'Y')).toBe(true)
    expect(ok('tinnitus', 'N', 'No')).toBe(true)
    expect(ok('tinnitus', 'N', 'Y')).toBe(false)
  })
  it('ear accepts letters and words', () => {
    expect(ok('hearingAidsEar', 'L', 'Left')).toBe(true)
    expect(ok('hearingAidsEar', 'Both', 'both')).toBe(true)
    expect(ok('hearingAidsEar', 'R', 'L')).toBe(false)
  })
  it('membership compares digits in forgiving mode', () => {
    expect(ok('membership', '112233445566', '1122 3344 5566')).toBe(true)
    expect(ok('membership', '112233445566', '1122 3344 5566', S)).toBe(false)
  })
  it('free text ignores case and punctuation and allows 95% similarity', () => {
    expect(ok('reason', 'Right aid keeps whistling', 'right aid keeps whistling.')).toBe(true)
    expect(
      ok(
        'reason',
        'Follow up after fitting, volume too loud please',
        'follow up after fiting volume too loud please',
      ),
    ).toBe(true)
    expect(ok('reason', 'Clean and check', 'Hearing test')).toBe(false)
    expect(compareField('reason', 'Clean and check', 'Clean and chek').similarity).toBeGreaterThan(
      0.9,
    )
  })
})

describe('diff and confusion alignment', () => {
  it('computes levenshtein and similarity', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3)
    expect(similarity('abc', 'abc')).toBe(1)
  })
  it('aligns with gaps', () => {
    expect(align('Smith', 'Srnith').filter((p) => p.e !== p.t).length).toBe(2)
  })
  it('finds rn for m as one swap', () => {
    expect(findConfusions('Smith', 'Srnith')).toEqual([
      { expected: 'm', typed: 'rn', type: 'swap' },
    ])
  })
  it('finds digit swaps and transpositions', () => {
    expect(findConfusions('2505550173', '2505550113')).toEqual([
      { expected: '7', typed: '1', type: 'swap' },
    ])
    expect(findConfusions('2505550134', '2505550143')).toEqual([
      { expected: '34', typed: '43', type: 'transposed' },
    ])
  })
  it('finds missed and extra characters', () => {
    expect(findConfusions('Hammond', 'Hamond')[0].type).toBe('missed')
    expect(findConfusions('Ward', 'Waard')[0].type).toBe('extra')
  })
  it('counts and describes', () => {
    const list = countConfusions([
      ...findConfusions('17', '11'),
      ...findConfusions('71', '11'),
      ...findConfusions('7', '1'),
    ])
    expect(list[0]).toMatchObject({ expected: '7', typed: '1', count: 3 })
    expect(describeConfusion(list[0])).toBe('You read 7 as 1 3 times')
  })
})

describe('exam scoring', () => {
  const fields: FieldKey[] = ['firstName', 'phone1', 'phone2']
  const answers = [
    { firstName: 'Mary', phone1: '250-555-0143', phone2: '' },
    { firstName: 'John', phone1: '778-555-0177', phone2: '' },
  ] as unknown as Record<FieldKey, string>[]

  it('computes KPH', () => {
    expect(kph(10000, 3_600_000)).toBe(10000)
    expect(kph(100, 0)).toBe(0)
  })

  it('scores cells, net keystrokes and accuracy', () => {
    const r = scoreExam({
      fields,
      answers,
      typed: [
        ['mary', '2505550143', ''],
        ['John', '778-555-0111', ''],
      ],
      flags: new Set(),
      durationMs: 60_000,
      grossKeystrokes: 40,
      options: F,
    })
    expect(r.cells[0].every((c) => c.correct)).toBe(true)
    expect(r.cells[1][1].correct).toBe(false)
    expect(r.summary.filesPerfect).toBe(1)
    expect(r.summary.netKeystrokes).toBe(4 + 10 + 4)
    expect(r.summary.accuracy).toBeCloseTo((5 / 6) * 100, 1)
    expect(r.summary.netKph).toBe(18 * 60)
    expect(r.summary.wpm).toBe(Math.round((18 * 60) / 5 / 60))
    expect(r.summary.perField.phone1).toEqual({ correct: 1, total: 2 })
    expect(r.summary.confusions[0]).toMatchObject({ expected: '77', typed: '11' })
  })

  it('counts a flagged wrong cell as half a mistake', () => {
    const base = {
      fields,
      answers,
      typed: [
        ['Mary', '2505550143', ''],
        ['John', '7785550111', ''],
      ],
      durationMs: 60_000,
      grossKeystrokes: 40,
      options: F,
    }
    const unflagged = scoreExam({ ...base, flags: new Set() })
    const flagged = scoreExam({ ...base, flags: new Set(['1:1']) })
    expect(unflagged.summary.mistakes).toBe(1)
    expect(flagged.summary.mistakes).toBe(0.5)
    expect(flagged.summary.accuracy).toBeGreaterThan(unflagged.summary.accuracy)
    const full = scoreExam({
      ...base,
      flags: new Set(['1:1']),
      options: { ...F, flaggedPenalty: 1 },
    })
    expect(full.summary.mistakes).toBe(1)
  })

  it('writes tips from mistakes', () => {
    const r = scoreExam({
      fields: ['postal'],
      answers: [{ postal: 'V2C 1A0' }, { postal: 'V2E 0B1' }] as unknown as Record<
        FieldKey,
        string
      >[],
      typed: [['V2C 1AO'], ['V2E OB1']],
      flags: new Set(),
      durationMs: 1000,
      grossKeystrokes: 10,
      options: F,
    })
    expect(r.summary.tips.join(' ')).toContain('never contain the letter O')
  })
})
