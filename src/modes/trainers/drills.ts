import { generateRecord } from '../../data/generator'
import { PRESETS, genOptionsFor } from '../../data/difficulty'
import { REASONS } from '../../data/names'
import type { Rng } from '../../data/rng'

const VOCAB_SENTENCES = [
  'Please arrive fifteen minutes early with your intake form.',
  'The hearing test takes about an hour in the sound booth.',
  'Your audiogram shows mild loss in both ears.',
  'We will take an ear impression for the custom shell.',
  'Replace the wax guard and the dome every few weeks.',
  'Size 312 batteries have a brown tab.',
  'The receiver sits in the ear canal on a RIC aid.',
  'Tinnitus is ringing or buzzing in the ears.',
  'Sudden hearing loss needs a doctor referral right away.',
  'Your follow-up appointment is booked for next Tuesday.',
  'Remote appointments let us adjust your aids from home.',
  'Bring your aids in for a clean and check.',
]

/** Practice text mixing hearing centre vocabulary with fake records. */
export function makeTypingText(rng: Rng, minChars = 1600): string {
  const parts: string[] = []
  let len = 0
  let i = 0
  const o = genOptionsFor({ ...PRESETS.normal, fileCount: 1 }, 'typing')
  while (len < minChars) {
    let s: string
    if (rng.chance(0.5)) {
      s = rng.pick(VOCAB_SENTENCES)
    } else {
      const r = generateRecord(i++, o, rng.fork(`t${i}`)).answers
      const reason = rng.pick(Object.values(REASONS).flat()).toLowerCase()
      s = rng.pick([
        `${r.firstName} ${r.lastName} called from ${r.phone1} about ${reason}.`,
        `Member ${r.membership} lives at postal code ${r.postal} in ${r.city}.`,
        `${r.firstName} ${r.lastName} prefers ${r.apptTime || 'mornings'} and the email is ${r.email || 'not on file'}.`,
      ])
    }
    parts.push(s)
    len += s.length + 1
  }
  return parts.join(' ')
}

export function makeTenKeyPrompt(rng: Rng, kind: 'membership' | 'phone' | 'mixed'): string {
  const k = kind === 'mixed' ? rng.pick(['membership', 'phone'] as const) : kind
  const r = generateRecord(
    0,
    genOptionsFor({ ...PRESETS.easy, fileCount: 1 }, 'tenkey'),
    rng.fork('k'),
  )
  return k === 'membership' ? r.answers.membership : r.answers.phone1
}

/** Typing speed: five characters count as one word. */
export function wpm(correctChars: number, ms: number): number {
  return ms > 0 ? Math.round(correctChars / 5 / (ms / 60000)) : 0
}
