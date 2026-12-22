import type { ExamSession } from '../../store/exam'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { useSettings } from '../../store/settings'
import type { FieldKey } from '../../data/fields'
import type { ScoringOptions } from '../../scoring/compare'
import { scoreExam } from '../../scoring/results'
import type { TrickLevel, TrickResult } from './tricks'

export function scoringOptionsFor(strict: boolean): ScoringOptions {
  const s = useSettings.getState()
  return {
    strict,
    dateFormat: s.dateFormat,
    phoneFormat: s.phoneFormat,
    flaggedPenalty: s.flaggedPenalty,
  }
}

/** Score a finished session, save it to history, and return the new entry id. */
export function submitExam(
  session: ExamSession,
  fields: FieldKey[],
  answers: Record<FieldKey, string>[],
  customSetName?: string,
  override?: {
    typed: string[][]
    flags: string[]
    tricks: { level: TrickLevel; results: TrickResult[] }
  },
): string {
  const options = scoringOptionsFor(session.config.strict)
  const typed = override?.typed ?? session.typed.slice(0, answers.length)
  const flags = override?.flags ?? session.flags
  const durationMs = session.startedAt ? Date.now() - session.startedAt : 0
  const { summary } = scoreExam({
    fields,
    answers,
    typed,
    flags: new Set(flags),
    durationMs,
    grossKeystrokes: session.keystrokes,
    options,
  })
  const level = session.customSetId ? 'custom' : session.config.level
  const id = useHistory.getState().add({
    mode: 'exam',
    label: session.customSetId
      ? `Custom set${customSetName ? ` "${customSetName}"` : ''}, ${answers.length} files`
      : `${level[0].toUpperCase()}${level.slice(1)} exam, ${answers.length} files`,
    level,
    durationMs,
    netKph: summary.netKph,
    wpm: summary.wpm,
    accuracy: summary.accuracy,
    perField: summary.perField,
    exam: {
      seed: session.seed,
      config: session.config,
      fields,
      genExtra: session.genExtra,
      answers,
      typed,
      flags,
      options,
      grossKeystrokes: session.keystrokes,
      summary,
      customSetId: session.customSetId,
      customSetName,
      interruptions: session.interruptions ? session.interruptionLog : undefined,
      tricks: override?.tricks,
    },
  })
  const p = useProgress.getState()
  p.recordConfusions(summary.confusions)
  p.markActive()
  return id
}
