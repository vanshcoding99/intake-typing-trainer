import { describe, expect, it } from 'vitest'
import { examReady } from './examReady'
import type { HistoryEntry } from './history'

const e = (level: 'easy' | 'normal' | 'hard', accuracy: number, netKph: number): HistoryEntry => ({
  id: Math.random().toString(),
  date: '',
  mode: 'exam',
  label: '',
  level,
  durationMs: 1,
  accuracy,
  netKph,
})

describe('exam ready badge', () => {
  it('needs three qualifying Normal or Hard exams', () => {
    expect(examReady([e('hard', 96, 7000), e('normal', 97, 6500)], 95, 6000).ready).toBe(false)
    expect(
      examReady([e('hard', 96, 7000), e('normal', 97, 6500), e('normal', 95, 6000)], 95, 6000)
        .ready,
    ).toBe(true)
  })
  it('ignores Easy exams and checks only the last three', () => {
    const list = [
      e('easy', 100, 20000),
      e('hard', 96, 7000),
      e('normal', 90, 6500),
      e('normal', 99, 9000),
      e('hard', 99, 9000),
    ]
    const r = examReady(list, 95, 6000)
    expect(r.ready).toBe(false)
    expect(r.met).toBe(2)
  })
})
