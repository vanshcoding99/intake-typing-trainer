import { DIGIT_LOOKALIKES, NAME_LOOKALIKES, POSTAL_LETTER_LOOKALIKES } from './confusables'
import type { Rng } from './rng'
import { stripAccents } from './formats'

/**
 * Replace a few characters with look-alike glyphs, but only where the field's
 * rules make the real value recoverable. Digits in phone and membership
 * numbers can become letters (the field only holds digits). Postal codes can
 * swap shapes because letters and digits alternate.
 */
export function ambiguateDigits(text: string, rng: Rng, maxSubs: number, focus?: string[]): string {
  const chars = [...text]
  const slots = chars
    .map((c, i) => ({ c, i }))
    .filter(
      ({ c }) => DIGIT_LOOKALIKES[c] && (!focus?.length || rng.chance(0.4) || focus.includes(c)),
    )
  const chosen = rng.shuffle(slots).slice(0, maxSubs)
  for (const { c, i } of chosen) chars[i] = rng.pick(DIGIT_LOOKALIKES[c])
  return chars.join('')
}

/** Postal text like "V2C 1A1" or "v2c1a1". Position is counted over the six code characters. */
export function ambiguatePostal(text: string, rng: Rng, maxSubs: number): string {
  const chars = [...text]
  const codeIdx: number[] = []
  chars.forEach((c, i) => {
    if (/[a-z0-9]/i.test(c)) codeIdx.push(i)
  })
  const slots: { i: number; to: string }[] = []
  codeIdx.forEach((i, pos) => {
    const c = chars[i]
    const isDigitSlot = pos % 2 === 1
    if (isDigitSlot && DIGIT_LOOKALIKES[c]) {
      // Lower-case look-alikes only where it still reads as a shape (o, l).
      const opts = DIGIT_LOOKALIKES[c].filter(
        (g) => g === g.toUpperCase() || c === '0' || c === '1',
      )
      if (opts.length) slots.push({ i, to: rng.pick(opts) })
    } else if (!isDigitSlot && POSTAL_LETTER_LOOKALIKES[c.toUpperCase()]) {
      slots.push({ i, to: POSTAL_LETTER_LOOKALIKES[c.toUpperCase()] })
    }
  })
  for (const s of rng.shuffle(slots).slice(0, maxSubs)) chars[s.i] = s.to
  return chars.join('')
}

/**
 * Names: draw m as rn, d as cl and so on. Only call this when the email on
 * the same form spells the name out, so the reader can check.
 */
export function ambiguateName(text: string, rng: Rng, maxSubs: number): string {
  const slots: number[] = []
  for (let i = 1; i < text.length; i++) if (NAME_LOOKALIKES[text[i]]) slots.push(i)
  const chosen = new Set(rng.shuffle(slots).slice(0, maxSubs))
  let out = ''
  for (let i = 0; i < text.length; i++) out += chosen.has(i) ? NAME_LOOKALIKES[text[i]] : text[i]
  return out
}

/** Email local part made from the name, for checking that a name can be resolved. */
export function nameKey(name: string): string {
  return stripAccents(name)
    .toLowerCase()
    .replace(/[^a-z]/g, '')
}
