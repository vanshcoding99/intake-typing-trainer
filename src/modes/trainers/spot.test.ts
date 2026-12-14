import { describe, expect, it } from 'vitest'
import { generateRecords } from '../../data/generator'
import { PRESETS, genOptionsFor } from '../../data/difficulty'
import { Rng } from '../../data/rng'
import { SPOT_FIELDS, makeSpotItem } from './spot'

describe('spot the difference', () => {
  it('only marks fields that really differ', () => {
    const recs = generateRecords(genOptionsFor({ ...PRESETS.hard, fileCount: 100 }, 'spot'))
    const rng = new Rng(4)
    let late = 0
    let total = 0
    for (const r of recs) {
      const item = makeSpotItem(r, rng)
      const changed = SPOT_FIELDS.filter((f) => item.original[f] !== item.copy[f])
      expect(changed.sort()).toEqual(item.diffs.map((d) => d.field).sort())
      total += item.diffs.length
      late += item.diffs.filter((d) => d.nearEnd).length
    }
    // Most changes are near the end, as in real typing slips.
    expect(late / total).toBeGreaterThan(0.5)
  })
})
