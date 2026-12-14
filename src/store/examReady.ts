import type { HistoryEntry } from './history'

export interface ReadyStatus {
  ready: boolean
  met: number
  considered: number
}

/** The badge needs the last 3 Normal or Hard exams to each meet both targets. Entries are newest first. */
export function examReady(
  entries: HistoryEntry[],
  targetAccuracy: number,
  targetKph: number,
): ReadyStatus {
  const recent = entries
    .filter((e) => e.mode === 'exam' && (e.level === 'normal' || e.level === 'hard'))
    .slice(0, 3)
  const met = recent.filter(
    (e) => e.accuracy >= targetAccuracy && (e.netKph ?? 0) >= targetKph,
  ).length
  return { ready: recent.length === 3 && met === 3, met, considered: recent.length }
}
