import { FIELDS } from '../data/fields'
import { AREA_CODES, digitsOnly } from '../data/formats'
import type { CellResult, ExamSummary } from './results'
import { similarity } from './diff'

/** Short, specific advice based on the actual mistakes in a test. */
export function buildTips(cells: CellResult[][], s: ExamSummary): string[] {
  const tips: string[] = []
  const wrong = cells.flat().filter((c) => !c.correct)
  const add = (t: string) => {
    if (!tips.includes(t)) tips.push(t)
  }
  const confused = (exp: string, typed: string) =>
    s.confusions.some(
      (c) =>
        c.expected.toLowerCase() === exp.toLowerCase() &&
        c.typed.toLowerCase() === typed.toLowerCase(),
    )

  for (const c of wrong) {
    const kind = FIELDS[c.field].kind
    if (!c.typed && c.expected) continue
    if (kind === 'postal') {
      if (/o/i.test(c.typed) && !/o/i.test(c.expected))
        add('Postal codes never contain the letter O, so that round shape was a zero.')
      if (/[ifqud]/i.test(c.typed.replace(/\s/g, '')))
        add(
          'The letters D, F, I, O, Q and U are never used in postal codes. Read those shapes as digits or other letters.',
        )
      const t = c.typed.replace(/\s/g, '')
      if (t.length === 6 && !/^[A-Za-z]\d[A-Za-z]\d[A-Za-z]\d$/.test(t))
        add(
          'Postal codes alternate letter, digit, letter, digit, letter, digit. Use the position to tell 5 from S and 2 from Z.',
        )
    }
    if (kind === 'phone') {
      const d = digitsOnly(c.typed)
      if (/[a-z]/i.test(c.typed))
        add('Phone numbers only contain digits. An O is a 0, an l is a 1 and an S is a 5.')
      if (d.length === 10 && !(AREA_CODES as readonly string[]).includes(d.slice(0, 3)))
        add(
          'Local area codes are 250, 778, 236, 672 and 257. Use that to settle an unclear first digit.',
        )
      if (d.length !== 10 && d.length > 0)
        add('Phone numbers need all 10 digits, including the area code.')
      if (d.length === 10 && d.slice(3, 6) === '555' && !d.startsWith('01', 6))
        add('Every practice phone number falls between 555-0100 and 555-0199.')
    }
    if (kind === 'membership') {
      const d = digitsOnly(c.typed)
      if (d.length !== 12)
        add('Membership numbers are always 12 digits. Count them before you move on.')
      else if (!'138'.includes(d[0])) add('Membership numbers start with 1, 3 or 8.')
    }
    if (kind === 'date' && c.typed)
      add('Check the format hint printed under the date. A day above 12 can only be the day.')
    if (kind === 'email')
      add(
        "The email usually repeats the member's name. Check the spelling against the name fields.",
      )
    if (
      kind === 'name' &&
      c.typed &&
      similarity(c.expected.toLowerCase(), c.typed.toLowerCase()) >= 0.5
    )
      add('Use the email address to confirm the spelling of names.')
  }

  if (confused('m', 'rn') || confused('rn', 'm'))
    add('"rn" and "m" look alike when written quickly. Smith is far more common than Srnith.')
  if (confused('1', '7') || confused('7', '1'))
    add(
      'Some writers put a flag on their 1, so it looks like a 7. Look for a crossbar before you type 7.',
    )
  if (confused('4', '9') || confused('9', '4'))
    add('A 4 with a closed top looks like a 9. Check whether the stem is straight.')
  if (confused('0', 'o') || confused('o', '0'))
    add('In numbers, a round shape is always zero. In postal codes, letter slots never hold O.')

  // Mistakes near the end of long numbers.
  let tail = 0
  let numberWrong = 0
  for (const c of wrong) {
    const kind = FIELDS[c.field].kind
    if ((kind === 'phone' || kind === 'membership') && c.typed) {
      numberWrong++
      const e = digitsOnly(c.expected)
      const t = digitsOnly(c.typed)
      if (e.length === t.length && e.slice(0, -4) === t.slice(0, -4)) tail++
    }
  }
  if (tail >= 2 || (numberWrong > 0 && tail / numberWrong >= 0.6))
    add(
      'Most of your number mistakes were in the last four digits. Re-read the end of long numbers.',
    )

  const blanks = wrong.filter((c) => !c.typed && c.expected).length
  if (blanks >= 2)
    add(`You left ${blanks} cells blank that had answers. Zoom in before skipping a field.`)
  const filled = wrong.filter((c) => c.typed && !c.expected).length
  if (filled >= 2) add('Some fields were blank on the form. Leave those cells empty (or type N/A).')

  const unflaggedWrong = wrong.filter((c) => !c.flagged && c.typed).length
  if (unflaggedWrong >= 3 && s.flaggedWrong + s.flaggedRight === 0)
    add(
      'Flag a cell you are unsure about (Alt+U). A flagged mistake counts as half, because flagging beats a confident wrong guess.',
    )
  if (s.accuracy >= 98 && s.netKph < 5000)
    add(
      'Your accuracy is excellent. Try typing by touch with your eyes on the form to build speed.',
    )
  if (s.accuracy < 90 && s.netKph > 9000)
    add(
      'You are fast, but accuracy matters more. Slow down a little and zoom in on unclear fields.',
    )
  return tips.slice(0, 7)
}
