import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/caveat/latin-400.css'
import '@fontsource/shadows-into-light/latin-400.css'
import '@fontsource/homemade-apple/latin-400.css'
import '@fontsource/cedarville-cursive/latin-400.css'
import '@fontsource/la-belle-aurore/latin-400.css'
import '@fontsource/dawning-of-a-new-day/latin-400.css'
import '@fontsource/reenie-beanie/latin-400.css'
import '@fontsource/nothing-you-could-do/latin-400.css'
import '@fontsource/zeyada/latin-400.css'
import '@fontsource/rock-salt/latin-400.css'

export type FontPool = 'neat' | 'cursive' | 'messy'

export interface HandFont {
  family: string
  pools: FontPool[]
  /** Size multiplier so different fonts look about the same height. */
  scale: number
  /** Joined-up fonts get less per-letter jitter so joins stay attached. */
  cursive: boolean
}

export const HAND_FONTS: HandFont[] = [
  { family: 'Patrick Hand', pools: ['neat'], scale: 1.0, cursive: false },
  { family: 'Kalam', pools: ['neat', 'cursive'], scale: 0.92, cursive: false },
  { family: 'Caveat', pools: ['neat', 'cursive'], scale: 1.18, cursive: true },
  { family: 'Shadows Into Light', pools: ['neat', 'messy'], scale: 1.02, cursive: false },
  { family: 'Homemade Apple', pools: ['cursive', 'messy'], scale: 0.74, cursive: true },
  { family: 'Cedarville Cursive', pools: ['cursive'], scale: 0.95, cursive: true },
  { family: 'La Belle Aurore', pools: ['cursive', 'messy'], scale: 0.95, cursive: true },
  { family: 'Dawning of a New Day', pools: ['cursive', 'messy'], scale: 1.12, cursive: true },
  { family: 'Reenie Beanie', pools: ['messy'], scale: 1.28, cursive: false },
  { family: 'Nothing You Could Do', pools: ['messy'], scale: 0.88, cursive: true },
  { family: 'Zeyada', pools: ['messy'], scale: 1.22, cursive: true },
  { family: 'Rock Salt', pools: ['messy'], scale: 0.7, cursive: false },
]

export const PRINT_FONT = 'Inter'

export function fontsFor(pool: FontPool | 'all'): HandFont[] {
  return pool === 'all' ? HAND_FONTS : HAND_FONTS.filter((f) => f.pools.includes(pool))
}

const loaded = new Set<string>()

export async function ensureFont(family: string, weight = 400): Promise<void> {
  const key = `${family}:${weight}`
  if (loaded.has(key) || typeof document === 'undefined' || !document.fonts) return
  try {
    await document.fonts.load(`${weight} 32px "${family}"`, 'AaBb0123')
    loaded.add(key)
  } catch {
    // The canvas falls back to a system font, which is still readable.
  }
}

export async function ensurePrintFonts(): Promise<void> {
  await Promise.all([
    ensureFont(PRINT_FONT, 400),
    ensureFont(PRINT_FONT, 600),
    ensureFont(PRINT_FONT, 700),
  ])
}
