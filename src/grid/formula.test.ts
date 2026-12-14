import { describe, expect, it } from 'vitest'
import { computeDisplay, evaluateFormula } from './formula'
import { cellName, colIndex, colLetter, parseRef } from './address'

const none = () => ''

describe('addresses', () => {
  it('converts column letters both ways', () => {
    expect(colLetter(0)).toBe('A')
    expect(colLetter(25)).toBe('Z')
    expect(colLetter(26)).toBe('AA')
    expect(colIndex('AB')).toBe(27)
    expect(parseRef('C4')).toEqual({ col: 2, row: 4 })
    expect(parseRef('$B$2')).toEqual({ col: 1, row: 2 })
    expect(cellName(2, 2)).toBe('C4')
  })
})

describe('formula engine', () => {
  it('handles text functions', () => {
    expect(evaluateFormula('=PROPER("mARY o\'brien-smith")', none)).toBe("Mary O'Brien-Smith")
    expect(evaluateFormula('=UPPER("v2c 1a1")', none)).toBe('V2C 1A1')
    expect(evaluateFormula('=LOWER("JOHN@EXAMPLE.COM")', none)).toBe('john@example.com')
    expect(evaluateFormula('=TRIM("  too   many  spaces ")', none)).toBe('too many spaces')
    expect(evaluateFormula('=LEN("Kamloops")', none)).toBe(8)
  })
  it('joins with &', () => {
    expect(evaluateFormula('="a" & "b" & 1', none)).toBe('ab1')
  })
  it('runs REGEXREPLACE', () => {
    expect(evaluateFormula('=REGEXREPLACE("(250) 555-0143", "[^0-9]", "")', none)).toBe(
      '2505550143',
    )
    expect(evaluateFormula('=REGEXMATCH("V2C 1A1", "^[A-Z]\\d[A-Z] \\d[A-Z]\\d$")', none)).toBe(
      true,
    )
  })
  it('reads cells and nests', () => {
    const display = computeDisplay(
      ['Name', 'Clean'],
      [
        ['  sMITH  ', '=PROPER(TRIM(A2))'],
        ['=B2 & "!"', '=LEN(B2)'],
      ],
    )
    expect(display[0][1]).toBe('Smith')
    expect(display[1][0]).toBe('Smith!')
    expect(display[1][1]).toBe('5')
  })
  it('reports errors', () => {
    expect(computeDisplay(['a'], [['=NOPE(1)']])[0][0]).toBe('#NAME?')
    expect(computeDisplay(['a'], [['=A2']])[0][0]).toBe('#REF!')
    expect(computeDisplay(['a'], [['=PROPER("x"']])[0][0]).toBe('#ERROR!')
    expect(computeDisplay(['a'], [['=LEN()']])[0][0]).toBe('#N/A')
  })
})
