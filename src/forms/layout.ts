import type { FieldKey } from '../data/fields'

/** Page size in pixels, letter paper at about 140 dpi. */
export const PAGE_W = 1200
export const PAGE_H = 1553
export const MARGIN = 70

export type ItemKind = 'box' | 'multiline' | 'yesno' | 'ear' | 'occupation'

export interface LayoutItem {
  key: FieldKey
  label: string
  kind: ItemKind
  weight: number
}

export interface LayoutRow {
  section: 'member' | 'visit'
  items: LayoutItem[]
}

export interface PlacedItem extends LayoutItem {
  x: number
  y: number
  w: number
  h: number
}

export interface PageLayout {
  items: PlacedItem[]
  sections: { title: string; y: number }[]
  bottom: number
}

const ROWS: LayoutRow[] = [
  {
    section: 'member',
    items: [
      { key: 'lastName', label: 'Last name', kind: 'box', weight: 1 },
      { key: 'firstName', label: 'First name', kind: 'box', weight: 1 },
    ],
  },
  {
    section: 'member',
    items: [
      { key: 'membership', label: 'Membership number', kind: 'box', weight: 1.15 },
      { key: 'dob', label: 'Date of birth', kind: 'box', weight: 0.85 },
    ],
  },
  {
    section: 'member',
    items: [{ key: 'street', label: 'Street address (include unit #)', kind: 'box', weight: 1 }],
  },
  {
    section: 'member',
    items: [
      { key: 'city', label: 'City / Town', kind: 'box', weight: 0.9 },
      { key: 'province', label: 'Province', kind: 'box', weight: 0.35 },
      { key: 'postal', label: 'Postal code', kind: 'box', weight: 0.75 },
    ],
  },
  {
    section: 'member',
    items: [
      { key: 'phone1', label: 'Primary phone', kind: 'box', weight: 1 },
      { key: 'phone2', label: 'Secondary phone', kind: 'box', weight: 1 },
    ],
  },
  { section: 'member', items: [{ key: 'email', label: 'Email address', kind: 'box', weight: 1 }] },
  {
    section: 'member',
    items: [{ key: 'occupation', label: 'Occupation', kind: 'occupation', weight: 1 }],
  },
  {
    section: 'visit',
    items: [
      {
        key: 'reason',
        label: 'Reason for your visit today (in your own words)',
        kind: 'multiline',
        weight: 1,
      },
    ],
  },
  {
    section: 'visit',
    items: [
      {
        key: 'hearingAids',
        label: 'Do you currently wear hearing aids?',
        kind: 'yesno',
        weight: 1.2,
      },
      { key: 'hearingAidsEar', label: 'If yes, which ear?', kind: 'ear', weight: 0.8 },
    ],
  },
  {
    section: 'visit',
    items: [
      {
        key: 'tinnitus',
        label: 'Ringing or buzzing in your ears (tinnitus)?',
        kind: 'yesno',
        weight: 1.2,
      },
      { key: 'tinnitusEar', label: 'If yes, which ear?', kind: 'ear', weight: 0.8 },
    ],
  },
  {
    section: 'visit',
    items: [
      { key: 'apptTime', label: 'Preferred appointment days / times', kind: 'box', weight: 1 },
    ],
  },
]

export const BOX_H = 80
export const MULTI_H = 132
const GAP = 13

export function layoutPage(fields: readonly FieldKey[], top: number): PageLayout {
  const include = new Set(fields)
  const items: PlacedItem[] = []
  const sections: { title: string; y: number }[] = []
  let y = top
  let lastSection: string | null = null
  const usable = PAGE_W - MARGIN * 2
  // Use more vertical room when there are few fields, like a short form.
  const spacious = fields.length <= 5
  for (const row of ROWS) {
    const rowItems = row.items.filter((i) => include.has(i.key))
    if (!rowItems.length) continue
    if (row.section !== lastSection) {
      sections.push({
        title: row.section === 'member' ? 'Member Information' : 'About Your Visit',
        y,
      })
      y += 44
      lastSection = row.section
    }
    const total = rowItems.reduce((s, i) => s + i.weight, 0)
    const h = rowItems.some((i) => i.kind === 'multiline') ? MULTI_H : BOX_H + (spacious ? 20 : 0)
    let x = MARGIN
    for (const it of rowItems) {
      const w = (usable - GAP * (rowItems.length - 1)) * (it.weight / total)
      items.push({ ...it, x, y, w, h })
      x += w + GAP
    }
    y += h + GAP + (row.items.some((i) => i.key === 'dob') ? 14 : 0)
  }
  return { items, sections, bottom: y }
}
