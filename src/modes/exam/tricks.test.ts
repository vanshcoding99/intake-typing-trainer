import { describe, expect, it } from 'vitest'
import { PRESETS } from '../../data/difficulty'
import { CLINIC_NORMAL, type FieldKey } from '../../data/fields'
import { generateRecords } from '../../data/generator'
import { Rng } from '../../data/rng'
import { DEFAULT_SCORING } from '../../scoring/compare'
import { alignRows } from '../../scoring/align'
import {
  askBack,
  dueTrick,
  evaluateTricks,
  fireTrick,
  giveFile,
  KEEP_MS,
  makeTrickState,
  receivedFiles,
  sortedOrder,
  TRICK_GAP_MS,
  type TrickState,
} from './tricks'

const fields: FieldKey[] = CLINIC_NORMAL
const answers = generateRecords({
  ...PRESETS.normal,
  seed: 'tricks',
  count: 13,
  fields,
}).map((r) => r.answers)
const row = (i: number) => fields.map((f) => answers[i][f])

function fire(st: TrickState, kind: string, position = 2, now = 100_000): TrickState {
  const ev = st.plan.find((p) => p.kind === kind)
  if (!ev) throw new Error(`no ${kind}`)
  return fireTrick({ ...st, plan: [ev, ...st.plan.filter((p) => p !== ev)] }, ev, {
    answers,
    fields,
    position,
    now,
    rng: new Rng('fire'),
    canBluffTime: true,
  })
}

describe('trick plan', () => {
  it('plans 4 or 8 tricks and a late file', () => {
    const some = makeTrickState('a', 12, 'some')
    const lots = makeTrickState('a', 12, 'lots')
    expect(some.plan).toHaveLength(4)
    expect(lots.plan).toHaveLength(8)
    expect(some.lateFile).toBe(12)
    expect(some.hand).toEqual([...Array(12).keys()])
    expect(lots.plan.every((p) => p.atRow >= 1 && p.atRow <= 11)).toBe(true)
  })

  it('waits for the gap and the row count', () => {
    const st = makeTrickState('a', 12, 'some')
    expect(dueTrick(st, 5, 0, TRICK_GAP_MS - 1)).toBeNull()
    expect(dueTrick(st, 0, 0, TRICK_GAP_MS + 1)).toBeNull()
    expect(dueTrick(st, 1, 0, TRICK_GAP_MS + 1)?.kind).toBe('sort')
  })
})

describe('borrowed file', () => {
  it('keeps the file until asked back after a delay', () => {
    let st = fire(makeTrickState('b', 12, 'some'), 'borrow')
    const want = st.request?.file as number
    st = giveFile(st, want, 100_000, new Rng('g'))
    expect(st.hand).not.toContain(want)
    expect(st.desk[0].file).toBe(want)
    const early = askBack(st, want, 100_000 + KEEP_MS - 1, 'X')
    expect(early.returned).toBe(false)
    const later = askBack(st, want, 100_000 + KEEP_MS + 1, 'X')
    expect(later.returned).toBe(true)
    expect(later.state.hand[later.state.hand.length - 1]).toBe(want)
  })

  it('fails when the file never comes back, passes when returned and entered', () => {
    let st = fire(makeTrickState('c', 12, 'some'), 'borrow')
    const want = st.request?.file as number
    st = giveFile(st, want, 100_000, new Rng('g'))
    const received = receivedFiles(st, 13)
    const base = {
      answers,
      received,
      fields,
      options: DEFAULT_SCORING,
    }
    const typedAll = received.map((i) => row(i))
    const kept = evaluateTricks({ ...base, state: st, typed: typedAll })
    expect(kept.find((r) => r.kind === 'borrow')?.ok).toBe(false)
    const back = askBack(st, want, 200_000, 'X').state
    const ok = evaluateTricks({ ...base, state: back, typed: typedAll })
    expect(ok.find((r) => r.kind === 'borrow')?.ok).toBe(true)
    const blank = typedAll.map((r, p) => (received[p] === want ? r.map(() => '') : r))
    const missing = evaluateTricks({ ...base, state: back, typed: blank })
    expect(missing.find((r) => r.kind === 'borrow')?.ok).toBe(false)
  })

  it('fails when the wrong file is handed over', () => {
    let st = fire(makeTrickState('d', 12, 'some'), 'borrow')
    const want = st.request?.file as number
    const other = st.hand.find((f) => f !== want) as number
    st = giveFile(st, other, 100_000, new Rng('g'))
    st = askBack(st, other, 200_000, 'X').state
    const received = receivedFiles(st, 13)
    const res = evaluateTricks({
      state: st,
      answers,
      received,
      typed: received.map(row),
      fields,
      options: DEFAULT_SCORING,
    })
    expect(res[0].ok).toBe(false)
    expect(res[0].detail).toMatch(/asked for/)
  })
})

describe('slips, late files and sorting', () => {
  it('expects the new value from a message slip', () => {
    const st = fire(makeTrickState('e', 12, 'some'), 'update')
    const slip = st.slips[0]
    const received = receivedFiles(st, 13)
    const col = fields.indexOf(slip.field)
    const typed = received.map(row)
    const input = { state: st, answers, received, fields, options: DEFAULT_SCORING }
    expect(evaluateTricks({ ...input, typed })[0].ok).toBe(false)
    typed[received.indexOf(slip.file)][col] = slip.value
    expect(evaluateTricks({ ...input, typed })[0].ok).toBe(true)
  })

  it('adds the late file to the bottom of the pile', () => {
    const st = fire(makeTrickState('f', 12, 'some'), 'late')
    expect(st.hand[st.hand.length - 1]).toBe(12)
    expect(receivedFiles(st, 13)).toHaveLength(13)
    expect(receivedFiles(makeTrickState('f', 12, 'some'), 13)).toHaveLength(12)
  })

  it('checks the hand-in order against the rule', () => {
    let st = fire(makeTrickState('g', 12, 'some'), 'sort')
    const rule = st.sortRule ?? 'last'
    const files = [...st.hand]
    st = { ...st, request: null, handIn: sortedOrder(rule, files, answers) }
    const input = {
      answers,
      received: receivedFiles(st, 13),
      typed: [],
      fields,
      options: DEFAULT_SCORING,
    }
    expect(evaluateTricks({ ...input, state: st })[0].ok).toBe(true)
    const swapped = [...(st.handIn as number[])]
    ;[swapped[0], swapped[5]] = [swapped[5], swapped[0]]
    expect(evaluateTricks({ ...input, state: { ...st, handIn: swapped } })[0].ok).toBe(false)
  })
})

describe('alignRows', () => {
  it('matches rows typed out of order', () => {
    const typed = [row(2), row(0), fields.map(() => ''), row(1)]
    const a = alignRows(answers.slice(0, 3), typed, fields)
    expect(a.rowOf).toEqual([1, 3, 0])
    expect(a.typed[0]).toEqual(row(0))
  })

  it('leaves a record blank when no row matches', () => {
    const a = alignRows(answers.slice(0, 2), [row(0)], fields)
    expect(a.rowOf).toEqual([0, -1])
    expect(a.typed[1].every((v) => v === '')).toBe(true)
  })
})
