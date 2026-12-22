import { randomSeed } from '../../data/rng'
import type { FieldKey } from '../../data/fields'
import type { ExamDetail } from '../../store/history'
import { useExam } from '../../store/exam'
import { useSettings } from '../../store/settings'
import type { ExamSummary } from '../../scoring/results'
import { makeTrickState } from './tricks'

/** Fields and characters to focus on, from one result. */
export function weakSpots(summary: ExamSummary): { focusFields: FieldKey[]; focusChars: string[] } {
  const focusFields = (
    Object.entries(summary.perField) as [FieldKey, { correct: number; total: number }][]
  )
    .map(([k, v]) => [k, v.correct / v.total] as const)
    .filter(([, acc]) => acc < 0.92)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 4)
    .map(([k]) => k)
  const chars = new Set<string>()
  for (const c of summary.confusions) {
    for (const ch of c.expected) if (/[0-9A-Za-z]/.test(ch)) chars.add(ch)
    if (chars.size >= 6) break
  }
  return { focusFields, focusChars: [...chars] }
}

export function retryExam(d: ExamDetail, sameSeed: boolean, weak = false) {
  const s = useSettings.getState()
  const extra = weak
    ? { ...d.genExtra, ...weakSpots(d.summary) }
    : sameSeed
      ? d.genExtra
      : undefined
  const seed = sameSeed ? d.seed : randomSeed()
  useExam.getState().start(
    {
      mode: 'exam',
      seed,
      config: d.config,
      fields: d.fields,
      genExtra: extra,
      customSetId: d.customSetId,
      interruptions: !!d.interruptions,
      tricks: d.tricks ? makeTrickState(seed, d.config.fileCount, d.tricks.level) : undefined,
      theme: s.gridTheme,
      autoAdvance: s.autoAdvance,
    },
    d.answers.length + 3,
  )
}
