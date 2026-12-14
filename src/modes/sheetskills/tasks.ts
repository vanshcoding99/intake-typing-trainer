export interface TaskContext {
  raw: string[][]
  display: string[][]
  active: { r: number; c: number }
  /** Keys pressed during the task, as "Ctrl+D", "F2", "Tab" and so on. */
  keys: Set<string>
  /** The mouse was used to pick a cell. */
  clicked: boolean
}

export interface SkillTask {
  id: string
  group: 'Navigation' | 'Filling' | 'Cleanup'
  title: string
  steps: string[]
  headers: string[]
  data: string[][]
  start: { r: number; c: number }
  check(ctx: TaskContext): boolean
  /** Shown while the task is not done yet, to nudge. */
  hint(ctx: TaskContext): string | null
}

const blank = (rows: number, cols: number) =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''))
const col = (d: string[][], c: number, from: number, to: number) =>
  d.slice(from, to + 1).map((r) => r[c] ?? '')

const proper = (s: string) =>
  s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, p: string, ch: string) => p + ch.toUpperCase())

const MESSY_NAMES = [
  'mARY sMITH',
  'JOHN o’neill',
  'linda mackenzie',
  'PETER van der berg',
  'ruth ANN-MARIE',
]
const SPACED_CITIES = ['  Kamloops', 'Salmon   Arm ', ' Merritt  ', 'Logan  Lake', '  Chase ']
const PHONES = [
  '(250) 555-0143',
  '778.555.0187',
  '236 555 0102',
  '250-555-0166',
  '+1 (672) 555-0120',
]

export const TASKS: SkillTask[] = [
  {
    id: 'nav-tab-enter',
    group: 'Navigation',
    title: 'Tab across, Enter down',
    steps: [
      'Type a first name, press Tab, a last name, Tab, a city, then Enter.',
      'Enter takes you back to column A on the next row, ready for the next record.',
      'Fill three rows this way without touching the mouse.',
    ],
    headers: ['First name', 'Last name', 'City'],
    data: blank(8, 3),
    start: { r: 0, c: 0 },
    check: ({ raw, active, clicked }) =>
      !clicked &&
      [0, 1, 2].every((r) => raw[r].every((v) => v.trim())) &&
      active.c === 0 &&
      active.r === 3,
    hint: ({ clicked }) =>
      clicked ? 'You clicked a cell. Reset the task and use only Tab and Enter.' : null,
  },
  {
    id: 'nav-arrows',
    group: 'Navigation',
    title: 'Arrows, Shift+Enter and Ctrl+arrows',
    steps: [
      'The cursor starts on D7. Get to A2 using only the keyboard.',
      'Try Ctrl+Up and Ctrl+Left to jump to the edge, or Shift+Enter and Shift+Tab to move up and left.',
    ],
    headers: ['A', 'B', 'C', 'D'],
    data: blank(10, 4),
    start: { r: 5, c: 3 },
    check: ({ active, clicked }) => !clicked && active.r === 0 && active.c === 0,
    hint: ({ clicked }) =>
      clicked ? 'Clicking does not count here. Reset and use the keyboard.' : null,
  },
  {
    id: 'nav-f2',
    group: 'Navigation',
    title: 'F2 to fix a cell',
    steps: [
      'A2 says "Smth". Go to it and press F2 to edit without wiping it.',
      'Move the caret with the arrows, add the missing "i", then press Enter.',
      'Typing straight onto a cell replaces it. F2 keeps what is there.',
    ],
    headers: ['Last name', 'City'],
    data: [['Smth', 'Kamloops'], ...blank(6, 2)],
    start: { r: 0, c: 1 },
    check: ({ raw, keys }) => raw[0][0] === 'Smith' && keys.has('F2'),
    hint: ({ raw, keys }) =>
      raw[0][0] === 'Smith' && !keys.has('F2')
        ? 'Fixed, but try it with F2 so you keep the existing text.'
        : null,
  },
  {
    id: 'nav-ctrl-enter',
    group: 'Navigation',
    title: 'Ctrl+Enter to stay put',
    steps: [
      'Type BC in B2 and press Ctrl+Enter.',
      'The value is saved and the cursor stays on B2, which is handy when you want to check or copy it.',
    ],
    headers: ['City', 'Province'],
    data: [['Kamloops', ''], ...blank(6, 2)],
    start: { r: 0, c: 1 },
    check: ({ raw, active, keys }) =>
      raw[0][1].trim().toUpperCase() === 'BC' &&
      active.r === 0 &&
      active.c === 1 &&
      keys.has('Ctrl+Enter'),
    hint: () => null,
  },
  {
    id: 'fill-down',
    group: 'Filling',
    title: 'Fill down with Ctrl+D',
    steps: [
      'B2 says BC. Select B2 to B8 with Shift+Down.',
      'Press Ctrl+D to copy B2 into every selected cell.',
    ],
    headers: ['City', 'Province'],
    data: [
      ['Kamloops', 'BC'],
      ['Merritt', ''],
      ['Chase', ''],
      ['Barriere', ''],
      ['Vernon', ''],
      ['Salmon Arm', ''],
      ['Logan Lake', ''],
    ],
    start: { r: 0, c: 1 },
    check: ({ raw, keys }) => col(raw, 1, 0, 6).every((v) => v === 'BC') && keys.has('Ctrl+D'),
    hint: ({ raw, keys }) =>
      col(raw, 1, 0, 6).every((v) => v === 'BC') && !keys.has('Ctrl+D')
        ? 'All filled. Now try it with Ctrl+D.'
        : null,
  },
  {
    id: 'fill-right',
    group: 'Filling',
    title: 'Fill right with Ctrl+R',
    steps: ['A2 says N/A. Select A2 to D2 with Shift+Right.', 'Press Ctrl+R to copy it across.'],
    headers: ['Phone 2', 'Email', 'Occupation', 'Notes'],
    data: [['N/A', '', '', ''], ...blank(5, 4)],
    start: { r: 0, c: 0 },
    check: ({ raw, keys }) => raw[0].every((v) => v === 'N/A') && keys.has('Ctrl+R'),
    hint: () => null,
  },
  {
    id: 'clean-proper',
    group: 'Cleanup',
    title: 'Fix capitals with =PROPER()',
    steps: [
      'In B2 type =PROPER(A2) and press Enter.',
      'Select B2 to B6 and press Ctrl+D to copy the formula down. The row numbers change for you.',
    ],
    headers: ['Name as typed', 'Fixed'],
    data: MESSY_NAMES.map((n) => [n, '']),
    start: { r: 0, c: 1 },
    check: ({ raw, display }) =>
      MESSY_NAMES.every((n, i) => raw[i][1].trim().startsWith('=') && display[i][1] === proper(n)),
    hint: () => null,
  },
  {
    id: 'clean-trim',
    group: 'Cleanup',
    title: 'Remove extra spaces with =TRIM()',
    steps: [
      'Column A has extra spaces you cannot always see.',
      'In B2 type =TRIM(A2), then fill it down to B6.',
    ],
    headers: ['City as typed', 'Clean'],
    data: SPACED_CITIES.map((c) => [c, '']),
    start: { r: 0, c: 1 },
    check: ({ raw, display }) =>
      SPACED_CITIES.every(
        (c, i) =>
          raw[i][1].trim().startsWith('=') && display[i][1] === c.trim().replace(/ +/g, ' '),
      ),
    hint: () => null,
  },
  {
    id: 'clean-digits',
    group: 'Cleanup',
    title: 'Keep only digits with =REGEXREPLACE()',
    steps: [
      'Phone numbers came in every format.',
      'In B2 type =REGEXREPLACE(A2, "[^0-9]", "") and fill it down to B6.',
      '"[^0-9]" means any character that is not a digit, and "" replaces it with nothing.',
    ],
    headers: ['Phone as typed', 'Digits'],
    data: PHONES.map((p) => [p, '']),
    start: { r: 0, c: 1 },
    check: ({ raw, display }) =>
      PHONES.every(
        (p, i) => raw[i][1].trim().startsWith('=') && display[i][1] === p.replace(/\D/g, ''),
      ),
    hint: () => null,
  },
]

export interface ReadingCard {
  id: string
  title: string
  points: string[]
}

export const READING: ReadingCard[] = [
  {
    id: 'read-validation',
    title: 'Data validation in Google Sheets',
    points: [
      'Select the column, then open Data > Data validation > Add rule.',
      'For Province or Reason, choose "Dropdown" and list the allowed values (BC, AB and so on). People then pick instead of type, so spelling is always the same.',
      'For phone numbers, choose "Custom formula is" and use =REGEXMATCH(TO_TEXT(E2), "^\\d{3}-\\d{3}-\\d{4}$").',
      'For postal codes, use =REGEXMATCH(K2, "^[A-Z]\\d[A-Z] \\d[A-Z]\\d$").',
      'Set it to show a warning or reject the input. Rejecting stops bad data at the door.',
    ],
  },
  {
    id: 'read-flashfill',
    title: 'Flash Fill in Excel',
    points: [
      'Flash Fill spots a pattern from an example and fills the rest of the column.',
      'Type the first result by hand (for example "Smith" from "Mary Smith"), move to the next cell and press Ctrl+E.',
      'Check the results. Flash Fill guesses, and names like Van der Berg can trip it up.',
      'Google Sheets has a similar feature called Smart Fill, offered as a suggestion while you type.',
    ],
  },
]
