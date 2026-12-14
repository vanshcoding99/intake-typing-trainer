import { FIELDS, type FieldKey } from '../data/fields'
import { compareField, displayExpected, type ScoringOptions } from './compare'
import {
  confusionText,
  countConfusions,
  findConfusions,
  type Confusion,
  type ConfusionCount,
} from './confusion'
import { buildTips } from './tips'
import { similarity } from './diff'

export interface CellResult {
  field: FieldKey
  expected: string
  /** Expected value in the user's chosen formats. */
  expectedShown: string
  typed: string
  correct: boolean
  flagged: boolean
  similarity: number
}

export interface FieldStat {
  correct: number
  total: number
}

export interface ExamSummary {
  durationMs: number
  grossKeystrokes: number
  netKeystrokes: number
  grossKph: number
  netKph: number
  wpm: number
  /** 0 to 100. */
  accuracy: number
  filesPerfect: number
  fileCount: number
  mistakes: number
  flaggedWrong: number
  flaggedRight: number
  perField: Partial<Record<FieldKey, FieldStat>>
  confusions: ConfusionCount[]
  tips: string[]
}

export interface ExamScore {
  cells: CellResult[][]
  summary: ExamSummary
}

export interface ExamInput {
  fields: FieldKey[]
  answers: Record<FieldKey, string>[]
  typed: string[][]
  flags: Set<string>
  durationMs: number
  grossKeystrokes: number
  options: ScoringOptions
}

export function kph(keystrokes: number, ms: number): number {
  if (ms <= 0) return 0
  return Math.round(keystrokes / (ms / 3_600_000))
}

export function scoreExam(input: ExamInput): ExamScore {
  const { fields, answers, typed, flags, options } = input
  const perField: Partial<Record<FieldKey, FieldStat>> = {}
  const confusions: Confusion[] = []
  let net = 0
  let mistakes = 0
  let flaggedWrong = 0
  let flaggedRight = 0
  let filesPerfect = 0
  let total = 0
  const cells = answers.map((ans, r) => {
    let rowPerfect = true
    const row = fields.map((field, c) => {
      const expected = ans[field] ?? ''
      const t = (typed[r]?.[c] ?? '').trim()
      const res = compareField(field, expected, t, options)
      const flagged = flags.has(`${r}:${c}`)
      const stat = (perField[field] ??= { correct: 0, total: 0 })
      stat.total++
      total++
      if (res.correct) {
        stat.correct++
        net += [...t].length
        if (flagged) flaggedRight++
      } else {
        rowPerfect = false
        mistakes += flagged ? options.flaggedPenalty : 1
        if (flagged) flaggedWrong++
        if (expected && t) {
          const kind = FIELDS[field].kind
          // Only compare values that are close: unrelated words are not reading mistakes.
          const a = confusionText(field, displayExpected(kind, expected, options))
          const b = confusionText(field, t)
          if (similarity(a.toLowerCase(), b.toLowerCase()) >= 0.5) {
            confusions.push(...findConfusions(a, b, !options.strict))
          }
        }
      }
      return {
        field,
        expected,
        expectedShown: displayExpected(FIELDS[field].kind, expected, options),
        typed: t,
        correct: res.correct,
        flagged,
        similarity: res.similarity,
      }
    })
    if (rowPerfect) filesPerfect++
    return row
  })
  const accuracy = total ? Math.max(0, ((total - mistakes) / total) * 100) : 0
  const netKph = kph(net, input.durationMs)
  const counted = countConfusions(confusions)
  const summary: ExamSummary = {
    durationMs: input.durationMs,
    grossKeystrokes: input.grossKeystrokes,
    netKeystrokes: net,
    grossKph: kph(input.grossKeystrokes, input.durationMs),
    netKph,
    wpm: Math.round(netKph / 5 / 60),
    accuracy: Math.round(accuracy * 10) / 10,
    filesPerfect,
    fileCount: answers.length,
    mistakes,
    flaggedWrong,
    flaggedRight,
    perField,
    confusions: counted,
    tips: [],
  }
  summary.tips = buildTips(cells, summary)
  return { cells, summary }
}
