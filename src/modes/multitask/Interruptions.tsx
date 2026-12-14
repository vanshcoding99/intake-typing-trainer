import type { InterruptionResult } from '../../store/history'

export interface InterruptionsProps {
  enabled: boolean
  /** Exam has started (first keystroke). */
  running: boolean
  onResult(r: InterruptionResult): void
  /** Called with the time an interruption closed, to measure time back to typing. */
  onClosed(at: number): void
}

/** Placeholder until Multitasking Mode is added. */
export function Interruptions(_props: InterruptionsProps) {
  return null
}
