import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatPhone,
  isValidPostal,
  normalizePostal,
  parseFlexibleDate,
  toISO,
} from './formats'

const iso = (s: string, o?: 'DMY' | 'MDY') => {
  const p = parseFlexibleDate(s, o)
  return p ? toISO(p) : null
}

describe('date parsing and normalisation', () => {
  it('parses ISO', () => expect(iso('1948-03-12')).toBe('1948-03-12'))
  it('parses day first numeric by default', () => expect(iso('12/03/1948')).toBe('1948-03-12'))
  it('parses month first when asked', () => expect(iso('03/12/1948', 'MDY')).toBe('1948-03-12'))
  it('uses a day above 12 regardless of order', () => {
    expect(iso('25/03/1948', 'MDY')).toBe('1948-03-25')
    expect(iso('03/25/1948', 'DMY')).toBe('1948-03-25')
  })
  it('parses word months', () => {
    expect(iso('March 12 1948')).toBe('1948-03-12')
    expect(iso('Mar. 12, 1948')).toBe('1948-03-12')
    expect(iso('12 Mar 48')).toBe('1948-03-12')
    expect(iso('12 march 1948')).toBe('1948-03-12')
    expect(iso('Sept 3 1950')).toBe('1950-09-03')
  })
  it('rejects invalid dates', () => {
    expect(iso('1948-02-30')).toBeNull()
    expect(iso('31/04/1960')).toBeNull()
    expect(iso('hello')).toBeNull()
    expect(iso('')).toBeNull()
  })
  it('formats dates', () => {
    expect(formatDate('1948-03-12', 'DD/MM/YYYY')).toBe('12/03/1948')
    expect(formatDate('1948-03-12', 'MM/DD/YYYY')).toBe('03/12/1948')
  })
})

describe('phones and postal codes', () => {
  it('formats phones', () => {
    expect(formatPhone('2505550143', 'dash')).toBe('250-555-0143')
    expect(formatPhone('250.555.0143', 'paren')).toBe('(250) 555-0143')
  })
  it('validates postal codes', () => {
    expect(isValidPostal('V2C 1A1')).toBe(true)
    expect(isValidPostal('V2C 1O1')).toBe(false)
    expect(isValidPostal('W2C 1A1')).toBe(false)
    expect(isValidPostal('V2D 1A1')).toBe(false)
    expect(normalizePostal('v2c1a1')).toBe('V2C 1A1')
  })
})
