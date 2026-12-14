import { describe, expect, it } from 'vitest'
import { shiftFormula } from './address'

describe('shiftFormula', () => {
  it('shifts relative references', () => {
    expect(shiftFormula('=PROPER(A2)', 3, 0)).toBe('=PROPER(A5)')
    expect(shiftFormula('=A2&" "&B2', 1, 1)).toBe('=B3&" "&C3')
  })
  it('keeps absolute parts and quoted text', () => {
    expect(shiftFormula('=$A$1+A$1+$A1', 2, 2)).toBe('=$A$1+C$1+$A3')
    expect(shiftFormula('=REGEXREPLACE(A2, "[^0-9]", "")', 1, 0)).toBe(
      '=REGEXREPLACE(A3, "[^0-9]", "")',
    )
    expect(shiftFormula('=CONCATENATE("A1", B2)', 1, 0)).toBe('=CONCATENATE("A1", B3)')
  })
  it('leaves plain values alone and marks refs off the sheet', () => {
    expect(shiftFormula('A2', 1, 0)).toBe('A2')
    expect(shiftFormula('=A2', -5, 0)).toBe('=#REF!')
  })
  it('does not treat function names as references', () => {
    expect(shiftFormula('=LEN(A2)', 1, 0)).toBe('=LEN(A3)')
  })
})
