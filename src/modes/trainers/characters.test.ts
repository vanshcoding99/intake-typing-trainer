import { describe, expect, it } from 'vitest'
import { charWeight, checkAnswer, makeItem, pickAdaptive } from './characters'
import { Rng } from '../../data/rng'
import { isValidPostal } from '../../data/formats'

describe('character trainer', () => {
  it('weights missed characters more', () => {
    expect(charWeight({ seen: 10, wrong: 5 })).toBeGreaterThan(charWeight({ seen: 10, wrong: 0 }))
  })
  it('picks weak characters more often', () => {
    const rng = new Rng(1)
    const stats = { '1': { seen: 20, wrong: 10 }, '7': { seen: 20, wrong: 0 } }
    let ones = 0
    for (let i = 0; i < 1000; i++) if (pickAdaptive(['1', '7'], stats, rng) === '1') ones++
    expect(ones).toBeGreaterThan(650)
  })
  it('makes valid postal prompts', () => {
    const rng = new Rng(2)
    for (let i = 0; i < 200; i++)
      expect(isValidPostal(makeItem('postal', ['5S', '0Oo'], {}, rng).text)).toBe(true)
  })
  it('checks answers', () => {
    expect(checkAnswer('chars', 'l', 'I')).toBe(false)
    expect(checkAnswer('chars', 'l', 'l')).toBe(true)
    expect(checkAnswer('postal', 'V2C 1A1', 'v2c1a1')).toBe(true)
    expect(checkAnswer('surnames', 'Smith', 'smith')).toBe(true)
  })
})
