import { describe, expect, it } from 'vitest'
import { compareFiles, compareMembership, explainOrder, filingKey, type MemberFile } from './filing'

const f = (last: string, first = 'A', membership = '100000000000'): MemberFile => ({
  id: last + first,
  last,
  first,
  membership,
})
const sort = (names: MemberFile[]) =>
  [...names].sort(compareFiles).map((x) => `${x.last}, ${x.first}`)

describe('filing rules', () => {
  it('ignores spaces, hyphens and apostrophes', () => {
    expect(filingKey("O'Brien")).toBe('obrien')
    expect(filingKey('Smith-Nakamura')).toBe('smithnakamura')
    expect(filingKey('Van der Berg')).toBe('vanderberg')
    expect(filingKey('St. Pierre')).toBe('stpierre')
  })
  it('files letter by letter as written', () => {
    expect(sort([f('Olsen'), f("O'Brien"), f('Oakes')])).toEqual([
      'Oakes, A',
      "O'Brien, A",
      'Olsen, A',
    ])
    expect(sort([f('Vanderberg'), f('Van der Berg', 'B'), f('Vance')])).toEqual([
      'Vance, A',
      'Vanderberg, A',
      'Van der Berg, B',
    ])
  })
  it('files Mc and Mac as spelled', () => {
    expect(sort([f('McDonald'), f('MacDonald'), f('Mackenzie'), f('Mayer')])).toEqual([
      'MacDonald, A',
      'Mackenzie, A',
      'Mayer, A',
      'McDonald, A',
    ])
  })
  it('breaks ties by first name', () => {
    expect(sort([f('Smith', 'Mary'), f('Smith', 'Anne'), f('Smith-Jones', 'Al')])).toEqual([
      'Smith, Anne',
      'Smith, Mary',
      'Smith-Jones, Al',
    ])
  })
  it('treats a shorter name as coming first', () => {
    expect(sort([f('Smithson'), f('Smith')])).toEqual(['Smith, A', 'Smithson, A'])
  })
  it('sorts by membership number', () => {
    const list = [
      f('a', 'a', '800000000000'),
      f('b', 'b', '133333333333'),
      f('c', 'c', '300000000000'),
    ]
    expect([...list].sort(compareMembership).map((x) => x.membership)).toEqual([
      '133333333333',
      '300000000000',
      '800000000000',
    ])
  })
  it('explains the rule', () => {
    expect(explainOrder(f("O'Brien"), f('Olsen'), false)).toContain('apostrophes are ignored')
    expect(explainOrder(f('MacDonald'), f('McDonald'), false)).toContain('Mc and Mac')
    expect(explainOrder(f('Smith', 'Anne'), f('Smith', 'Mary'), false)).toContain(
      'first name decides',
    )
  })
})
