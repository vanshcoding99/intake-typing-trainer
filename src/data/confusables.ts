/** Characters that are easy to confuse in handwriting. */

export interface FocusSet {
  id: string
  label: string
  chars: string[]
}

export const FOCUS_SETS: FocusSet[] = [
  { id: '17lI', label: '1 / 7 / l / I', chars: ['1', '7', 'l', 'I'] },
  { id: '49', label: '4 / 9', chars: ['4', '9'] },
  { id: '5S', label: '5 / S', chars: ['5', 'S'] },
  { id: '0Oo', label: '0 / O / o', chars: ['0', 'O', 'o'] },
  { id: '2Z', label: '2 / Z', chars: ['2', 'Z'] },
  { id: '6Gb', label: '6 / G / b', chars: ['6', 'G', 'b'] },
  { id: '9gq', label: '9 / g / q', chars: ['9', 'g', 'q'] },
  { id: 'uv', label: 'u / v', chars: ['u', 'v'] },
  { id: 'rnm', label: 'rn / m', chars: ['rn', 'm'] },
  { id: 'cld', label: 'cl / d', chars: ['cl', 'd'] },
  { id: 'vvw', label: 'vv / w', chars: ['vv', 'w'] },
]

/** Glyphs a digit may be written as. Phone, membership and postal digit slots only hold digits. */
export const DIGIT_LOOKALIKES: Record<string, string[]> = {
  '0': ['O', 'o'],
  '1': ['l', 'I'],
  '2': ['Z'],
  '5': ['S'],
  '6': ['b', 'G'],
  '8': ['B'],
  '9': ['g', 'q'],
}

/** Glyphs a postal code letter may be written as. */
export const POSTAL_LETTER_LOOKALIKES: Record<string, string> = {
  S: '5',
  B: '8',
  Z: '2',
  G: '6',
}

/** Letter sequences in names that look like other sequences when written quickly. */
export const NAME_LOOKALIKES: Record<string, string> = {
  m: 'rn',
  d: 'cl',
  w: 'vv',
  u: 'v',
}
