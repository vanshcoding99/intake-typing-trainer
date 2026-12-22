import type { PaperStyle } from '../data/difficulty'
import type { FieldKey } from '../data/fields'
import { Rng } from '../data/rng'
import type { MemberRecord, WrittenField } from '../data/types'
import {
  ensureFont,
  ensurePrintFonts,
  fontsFor,
  PRINT_FONT,
  type FontPool,
  type HandFont,
} from './fonts'
import { drawClinicPage, type ClinicVariant } from './clinicForms'
import { layoutPage, MARGIN, PAGE_H, PAGE_W, type PlacedItem } from './layout'

export interface RenderStyle {
  fontPool: FontPool | 'all'
  /** 0 to 1: per-letter wobble. */
  jitter: number
  /** 0 to 1: how much words lean. */
  slant: number
  /** 0 to 1: drifting off the line, crowding, scribbles. */
  messiness: number
  /** Blur in pixels, 0 to 3. */
  blur: number
  /** 0 to 1: paper texture, stains, folds, rotation. */
  pageEffects: number
  /** Printed form layout. Missing means the boxed practice form. */
  paper?: PaperStyle
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface RenderedForm {
  url: string
  width: number
  height: number
  rects: Partial<Record<FieldKey, Rect>>
  font: string
}

type Ctx = CanvasRenderingContext2D

interface Hand {
  font: HandFont
  ink: string
  pencil: boolean
  size: number
  baseSlant: number
  style: RenderStyle
  rng: Rng
}

const INKS: [string, number][] = [
  ['#1b1b1f', 34],
  ['#1f3fa3', 26],
  ['#14245e', 26],
  ['#58585c', 8],
  ['#2a2a50', 6],
]

const PAPERS = ['#fbfaf6', '#f8f6ef', '#f9f8f3', '#f5f2e8', '#fdfdfb']

// ---------------------------------------------------------------------------
// Handwriting

interface DrawOpts {
  maxW: number
  sizeMul?: number
  /** Allow writing past the box edge when squeezing is not enough. */
  overflow?: boolean
}

/** Draws text letter by letter with wobble, slant and drift. Returns the end x. */
function drawHand(
  ctx: Ctx,
  h: Hand,
  text: string,
  x: number,
  baseline: number,
  o: DrawOpts,
): number {
  if (!text) return x
  const { rng, style } = h
  const size = h.size * (o.sizeMul ?? 1)
  const fontStr = `${size}px "${h.font.family}"`
  ctx.font = fontStr
  const chars = [...text]
  const prefix: number[] = [0]
  for (let i = 1; i <= chars.length; i++)
    prefix.push(ctx.measureText(chars.slice(0, i).join('')).width)
  const natural = prefix[chars.length]

  // Crowding: start at full size and squeeze toward the end, like running out of room.
  let s0 = 1
  let s1 = 1
  if (natural > o.maxW) {
    const avg = Math.max(0.5, o.maxW / natural)
    s0 = Math.min(1, avg * (1.1 + style.messiness * 0.15))
    s1 = Math.max(0.42, 2 * avg - s0)
  } else if (style.messiness > 0.5 && natural > o.maxW * 0.8 && rng.chance(0.5)) {
    s1 = 0.8
  }

  const jit = style.jitter * (h.font.cursive ? 0.45 : 1)
  const slope = rng.gauss(style.messiness * 0.05)
  const offLine = rng.gauss(style.messiness * 7)
  let wordSlant = h.baseSlant + rng.gauss(style.slant * 0.08)
  let cx = x + rng.gauss(style.messiness * 3)
  const n = chars.length

  for (let i = 0; i < n; i++) {
    const ch = chars[i]
    const t = n > 1 ? i / (n - 1) : 0
    const sc = s0 + (s1 - s0) * t
    const adv = (prefix[i + 1] - prefix[i]) * sc
    if (ch === ' ') {
      wordSlant = h.baseSlant + rng.gauss(style.slant * 0.08)
      cx += adv * (1 + Math.max(0, rng.gauss(style.messiness * 0.4)))
      continue
    }
    const rot = rng.gauss(jit * 0.075)
    const dy = rng.gauss(jit * 3.2)
    const dx = rng.gauss(jit * 1.1)
    const sizeMul = 1 + rng.gauss(jit * 0.07)
    const gy = baseline + offLine + slope * (cx - x) + dy
    ctx.save()
    ctx.translate(cx + dx, gy)
    ctx.rotate(rot)
    ctx.transform(1, 0, -wordSlant, 1, 0, 0)
    ctx.scale(sc * sizeMul, sizeMul)
    ctx.globalAlpha = h.pencil ? rng.range(0.55, 0.78) : rng.range(0.82, 1)
    ctx.fillStyle = h.ink
    ctx.font = fontStr
    ctx.fillText(ch, 0, 0)
    ctx.restore()
    cx += adv
  }
  return cx
}

function measureHand(ctx: Ctx, h: Hand, text: string, sizeMul = 1): number {
  ctx.font = `${h.size * sizeMul}px "${h.font.family}"`
  return ctx.measureText(text).width
}

function strike(ctx: Ctx, h: Hand, x0: number, x1: number, y: number) {
  const { rng } = h
  ctx.save()
  ctx.strokeStyle = h.ink
  ctx.globalAlpha = h.pencil ? 0.7 : 0.92
  ctx.lineWidth = rng.range(1.8, 3)
  ctx.lineCap = 'round'
  const scribble = rng.chance(0.3 + h.style.messiness * 0.3)
  ctx.beginPath()
  if (scribble) {
    // Zig-zag scribble over the mistake.
    let x = x0
    let up = true
    ctx.moveTo(x0, y)
    while (x < x1) {
      x += rng.range(6, 11)
      ctx.lineTo(Math.min(x, x1), y + (up ? -12 : 10) + rng.gauss(2))
      up = !up
    }
  } else {
    const lines = rng.chance(0.4) ? 2 : 1
    for (let l = 0; l < lines; l++) {
      const yy = y + l * 6 + rng.gauss(1.5)
      ctx.moveTo(x0 - 4, yy + rng.gauss(2))
      ctx.quadraticCurveTo((x0 + x1) / 2, yy + rng.gauss(3), x1 + 4, yy + rng.gauss(2))
    }
  }
  ctx.stroke()
  ctx.restore()
}

/** Written value, with a crossed-out mistake if there is one. */
function drawValue(
  ctx: Ctx,
  h: Hand,
  w: WrittenField,
  x: number,
  baseline: number,
  maxW: number,
  roomAbove: number,
) {
  if (!w.crossedOut) {
    drawHand(ctx, h, w.text, x, baseline, { maxW })
    return
  }
  const wrongW = measureHand(ctx, h, w.crossedOut)
  const rightW = measureHand(ctx, h, w.text)
  if (wrongW + 26 + rightW <= maxW) {
    const end = drawHand(ctx, h, w.crossedOut, x, baseline, { maxW })
    strike(ctx, h, x, end, baseline - h.size * 0.28)
    drawHand(ctx, h, w.text, end + 22 + h.rng.range(0, 10), baseline, {
      maxW: maxW - (end - x) - 22,
    })
  } else {
    // Correction written smaller, above the crossed-out value.
    const small = Math.min(0.78, roomAbove / (h.size * 1.35))
    const end = drawHand(ctx, h, w.crossedOut, x, baseline + 4, { maxW, sizeMul: 0.85 })
    strike(ctx, h, x, end, baseline + 4 - h.size * 0.25)
    drawHand(ctx, h, w.text, x + h.rng.range(10, 40), baseline - h.size * 0.62, {
      maxW: maxW - 30,
      sizeMul: small,
    })
  }
}

function drawMark(ctx: Ctx, h: Hand, cx: number, cy: number, kind: 'tick' | 'x' | 'fill') {
  const { rng } = h
  ctx.save()
  ctx.strokeStyle = h.ink
  ctx.fillStyle = h.ink
  ctx.globalAlpha = h.pencil ? 0.7 : 0.95
  ctx.lineWidth = rng.range(2.4, 3.6)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const j = () => rng.gauss(2 + h.style.messiness * 3)
  ctx.beginPath()
  if (kind === 'tick') {
    ctx.moveTo(cx - 9 + j(), cy + j())
    ctx.lineTo(cx - 2 + j(), cy + 9 + j())
    ctx.lineTo(cx + 14 + j(), cy - 16 + j())
    ctx.stroke()
  } else if (kind === 'x') {
    ctx.moveTo(cx - 9 + j(), cy - 9 + j())
    ctx.lineTo(cx + 9 + j(), cy + 9 + j())
    ctx.moveTo(cx + 9 + j(), cy - 9 + j())
    ctx.lineTo(cx - 9 + j(), cy + 9 + j())
    ctx.stroke()
  } else {
    ctx.globalAlpha *= 0.85
    ctx.fillRect(cx - 7 + j() * 0.3, cy - 7 + j() * 0.3, 14, 14)
  }
  ctx.restore()
}

function drawCircle(ctx: Ctx, h: Hand, x: number, y: number, w: number, hh: number) {
  const { rng } = h
  ctx.save()
  ctx.strokeStyle = h.ink
  ctx.globalAlpha = 0.9
  ctx.lineWidth = rng.range(2, 3)
  ctx.beginPath()
  const steps = 40
  const start = rng.range(0, Math.PI * 2)
  for (let i = 0; i <= steps + 4; i++) {
    const a = start + (i / steps) * Math.PI * 2
    const r = 1 + rng.gauss(0.03)
    const px = x + w / 2 + Math.cos(a) * (w / 2 + 6) * r
    const py = y + hh / 2 + Math.sin(a) * (hh / 2 + 5) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Printed template

function printText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  weight = 400,
  color = '#2b2b2b',
) {
  ctx.font = `${weight} ${size}px "${PRINT_FONT}", system-ui, sans-serif`
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  return ctx.measureText(text).width
}

function checkbox(
  ctx: Ctx,
  x: number,
  y: number,
  label: string,
): { cx: number; cy: number; end: number; lx: number; lw: number } {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1.6
  ctx.strokeRect(x, y - 17, 20, 20)
  const lw = printText(ctx, label, x + 30, y, 17)
  return { cx: x + 10, cy: y - 7, end: x + 30 + lw + 30, lx: x + 30, lw }
}

function drawHeader(ctx: Ctx, rng: Rng): number {
  // Neutral mark: two arcs, like sound waves.
  ctx.save()
  ctx.strokeStyle = '#4a5560'
  ctx.lineWidth = 3
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc(MARGIN + 18, 82, 10 + i * 9, -Math.PI / 3, Math.PI / 3)
    ctx.stroke()
  }
  ctx.restore()
  printText(ctx, 'Hearing Centre Member Intake Form', MARGIN + 60, 92, 34, 700, '#1f2326')
  printText(
    ctx,
    'Please print clearly. Bring this form with you to your appointment.',
    MARGIN + 60,
    122,
    16,
    400,
    '#4a4f55',
  )
  ctx.textAlign = 'right'
  printText(
    ctx,
    `Form HC-${rng.int(100, 140)}  Rev. ${rng.int(1, 9)}/${rng.int(18, 25)}`,
    PAGE_W - MARGIN,
    60,
    13,
    400,
    '#666',
  )
  printText(ctx, 'PRACTICE FORM, FICTIONAL DATA', PAGE_W - MARGIN, 78, 12, 600, '#8a8f94')
  ctx.textAlign = 'left'
  ctx.fillStyle = '#2b2f33'
  ctx.fillRect(MARGIN, 145, PAGE_W - MARGIN * 2, 3)
  return 172
}

function drawSection(ctx: Ctx, title: string, y: number) {
  ctx.fillStyle = '#e4e6e8'
  ctx.fillRect(MARGIN, y, PAGE_W - MARGIN * 2, 32)
  ctx.fillStyle = '#2b2f33'
  ctx.fillRect(MARGIN, y, 6, 32)
  printText(ctx, title.toUpperCase(), MARGIN + 18, y + 22, 16, 700, '#2b2f33')
}

interface Spot {
  key: FieldKey
  /** Area where the answer is written. */
  rect: Rect
}

function drawItemTemplate(
  ctx: Ctx,
  it: PlacedItem,
  rec: MemberRecord,
): Record<string, { cx: number; cy: number; lx: number; lw: number }> {
  const marks: Record<string, { cx: number; cy: number; lx: number; lw: number }> = {}
  ctx.strokeStyle = '#3a3f44'
  ctx.lineWidth = 1.4
  ctx.strokeRect(it.x, it.y, it.w, it.h)
  const label = it.key === 'dob' && rec.dobHint ? 'Date of birth' : it.label
  printText(ctx, label, it.x + 10, it.y + 21, 14, 600, '#3d4349')
  if (it.key === 'dob' && rec.dobHint) {
    printText(ctx, 'Format:  DD / MM / YYYY', it.x + 4, it.y + it.h + 17, 13, 600, '#555')
  }
  if (it.kind === 'multiline') {
    ctx.strokeStyle = '#b9bec3'
    ctx.lineWidth = 1
    for (const ly of [it.y + 72, it.y + 117]) {
      ctx.beginPath()
      ctx.moveTo(it.x + 10, ly)
      ctx.lineTo(it.x + it.w - 10, ly)
      ctx.stroke()
    }
  }
  const optY = it.y + it.h - 24
  if (it.kind === 'yesno') {
    let x = it.x + 14
    for (const [code, label2] of [
      ['Y', 'Yes'],
      ['N', 'No'],
    ] as const) {
      const c = checkbox(ctx, x, optY, label2)
      marks[code] = c
      x = c.end + 10
    }
  }
  if (it.kind === 'ear') {
    let x = it.x + 14
    for (const [code, label2] of [
      ['L', 'Left'],
      ['R', 'Right'],
      ['Both', 'Both'],
    ] as const) {
      const c = checkbox(ctx, x, optY, label2)
      marks[code] = c
      x = c.end
    }
  }
  if (it.kind === 'occupation') {
    let x = it.x + 14
    for (const label2 of ['Retired', 'Working']) {
      const c = checkbox(ctx, x, it.y + 58, label2)
      marks[label2] = c
      x = c.end
    }
    const ow = printText(ctx, 'Other:', x, it.y + 58, 17)
    marks.otherLine = {
      cx: x + ow + 10,
      cy: it.y + 62,
      lx: x + ow + 10,
      lw: it.x + it.w - 16 - (x + ow + 10),
    }
    ctx.strokeStyle = '#9aa0a6'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + ow + 10, it.y + 62)
    ctx.lineTo(it.x + it.w - 16, it.y + 62)
    ctx.stroke()
  }
  return marks
}

function drawFooter(ctx: Ctx, top: number) {
  const y = Math.max(top + 30, PAGE_H - 220)
  printText(ctx, 'Member signature', MARGIN, y + 40, 14, 600, '#3d4349')
  ctx.strokeStyle = '#555'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(MARGIN + 140, y + 42)
  ctx.lineTo(MARGIN + 560, y + 42)
  ctx.stroke()
  // Office use box
  const bx = PAGE_W - MARGIN - 420
  ctx.setLineDash([6, 4])
  ctx.strokeStyle = '#777'
  ctx.strokeRect(bx, y, 420, 110)
  ctx.setLineDash([])
  printText(ctx, 'OFFICE USE ONLY', bx + 12, y + 24, 13, 700, '#555')
  printText(ctx, 'Entered by: ________   Date: ________', bx + 12, y + 58, 14, 400, '#555')
  printText(ctx, 'File #: ________', bx + 12, y + 92, 14, 400, '#555')
  printText(
    ctx,
    'All people and data on this form are fictional. Practice use only.',
    MARGIN,
    PAGE_H - 50,
    12,
    400,
    '#8a8f94',
  )
  return { sigX: MARGIN + 150, sigY: y + 36 }
}

// ---------------------------------------------------------------------------
// Paper and scan effects

function paperNoise(ctx: Ctx, rng: Rng, amount: number) {
  const n = Math.floor(2500 + 9000 * amount)
  for (let i = 0; i < n; i++) {
    const dark = rng.chance(0.6)
    ctx.fillStyle = dark
      ? `rgba(60,50,40,${rng.range(0.03, 0.12)})`
      : `rgba(255,255,255,${rng.range(0.2, 0.6)})`
    const s = rng.chance(0.9) ? 1 : 2
    ctx.fillRect(rng.int(0, PAGE_W), rng.int(0, PAGE_H), s, s)
  }
  // A few paper fibres.
  ctx.strokeStyle = 'rgba(120,110,90,0.06)'
  ctx.lineWidth = 1
  for (let i = 0; i < 30 * amount; i++) {
    const x = rng.int(0, PAGE_W)
    const y = rng.int(0, PAGE_H)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + rng.gauss(20), y + rng.gauss(20), x + rng.gauss(40), y + rng.gauss(40))
    ctx.stroke()
  }
}

function pageEffects(ctx: Ctx, rng: Rng, amount: number, paper: string) {
  if (amount <= 0) return
  // Faded patches, where the toner or ink is weak.
  const patches = Math.round(amount * 3.2)
  for (let i = 0; i < patches; i++) {
    const x = rng.int(MARGIN, PAGE_W - MARGIN)
    const y = rng.int(200, PAGE_H - 200)
    const r = rng.int(60, 200)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, hexA(paper, 0.35 + amount * 0.3))
    g.addColorStop(1, hexA(paper, 0))
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // Coffee ring.
  if (rng.chance(amount * 0.55)) {
    const x = rng.int(200, PAGE_W - 150)
    const y = rng.int(250, PAGE_H - 200)
    const r = rng.int(55, 95)
    ctx.save()
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2
      const rr = r * (1 + rng.gauss(0.03))
      const px = x + Math.cos(a) * rr
      const py = y + Math.sin(a) * rr * 0.92
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.fillStyle = 'rgba(160,110,50,0.07)'
    ctx.fill()
    ctx.strokeStyle = `rgba(130,85,35,${0.18 + amount * 0.12})`
    ctx.lineWidth = rng.range(3, 7)
    ctx.stroke()
    ctx.restore()
  }
  // Smudge.
  if (rng.chance(amount * 0.6)) {
    const x = rng.int(MARGIN + 100, PAGE_W - MARGIN - 100)
    const y = rng.int(250, PAGE_H - 300)
    const r = rng.int(40, 90)
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(70,70,75,${0.1 + amount * 0.08})`)
    g.addColorStop(1, 'rgba(70,70,75,0)')
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1.8, 0.7)
    ctx.translate(-x, -y)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.restore()
  }
  // Fold line.
  if (rng.chance(amount * 0.75)) {
    const y = Math.round(PAGE_H * (rng.chance(0.5) ? 1 / 3 : 2 / 3) + rng.gauss(10))
    const g = ctx.createLinearGradient(0, y - 8, 0, y + 8)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.45, `rgba(0,0,0,${0.08 + amount * 0.06})`)
    g.addColorStop(0.55, 'rgba(255,255,255,0.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, y - 8, PAGE_W, 16)
  }
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function supportsFilter(ctx: Ctx): boolean {
  return typeof ctx.filter === 'string'
}

// ---------------------------------------------------------------------------

/** Render one member's intake form to an image. Deterministic for a given seed. */
export async function renderForm(
  rec: MemberRecord,
  fields: readonly FieldKey[],
  style: RenderStyle,
  seed: string,
): Promise<RenderedForm> {
  const rng = new Rng(`render:${seed}:${rec.index}`)
  const font = rng.pick(fontsFor(style.fontPool))
  const ink = rng.weighted(INKS)
  await Promise.all([ensurePrintFonts(), ensureFont(font.family)])

  const page = makeCanvas(PAGE_W, PAGE_H)
  const ctx = page.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  const paper = rng.pick(PAPERS)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  paperNoise(ctx, rng.fork('noise'), style.pageEffects)
  ctx.textBaseline = 'alphabetic'

  const spots: Spot[] = []
  const paperStyle = style.paper ?? 'boxed'
  if (paperStyle !== 'boxed') {
    const vr = rng.fork('variant')
    const variant: ClinicVariant =
      paperStyle === 'clinic-new'
        ? 'current'
        : paperStyle === 'clinic-old'
          ? 'older'
          : vr.chance(0.6)
            ? 'current'
            : 'older'
    const hand: Hand = {
      font,
      ink,
      pencil: ink === '#58585c',
      size: 40 * font.scale * (1 + rng.gauss(0.05)),
      baseSlant: rng.gauss(style.slant * 0.18),
      style,
      rng: rng.fork('hand'),
    }
    spots.push(
      ...drawClinicPage(ctx, variant, rec, fields, {
        hand,
        value: (h, w, x, b, mw, ra) => drawValue(ctx, h, w, x, b, mw, ra),
        write: (h, t, x, b, mw, sm) => drawHand(ctx, h, t, x, b, { maxW: mw, sizeMul: sm }),
        circle: (h, x, y, w, hh) => drawCircle(ctx, h, x, y, w, hh),
      }),
    )
  } else {
    drawBoxedPage(ctx, rng, rec, fields, style, font, ink, spots)
  }
  pageEffects(ctx, rng.fork('fx'), style.pageEffects, paper)
  return finishScan(page, rng, style, spots, font.family)
}

function drawBoxedPage(
  ctx: Ctx,
  rng: Rng,
  rec: MemberRecord,
  fields: readonly FieldKey[],
  style: RenderStyle,
  font: HandFont,
  ink: string,
  spots: Spot[],
) {
  const top = drawHeader(ctx, rng)
  const layout = layoutPage(fields, top)
  for (const s of layout.sections) drawSection(ctx, s.title, s.y)
  const hand: Hand = {
    font,
    ink,
    pencil: ink === '#58585c',
    size: 40 * font.scale * (1 + rng.gauss(0.05)),
    baseSlant: rng.gauss(style.slant * 0.18),
    style,
    rng: rng.fork('hand'),
  }
  for (const it of layout.items) {
    const marks = drawItemTemplate(ctx, it, rec)
    const w = rec.written[it.key]
    const value = rec.answers[it.key]
    const writeX = it.x + 14 + Math.max(0, hand.rng.gauss(style.messiness * 8))
    spots.push({ key: it.key, rect: { x: it.x, y: it.y, w: it.w, h: it.h } })
    if (it.kind === 'box') {
      drawValue(ctx, hand, w, writeX, it.y + it.h - 17, it.w - 28, 34)
    } else if (it.kind === 'multiline') {
      const words = w.text.split(' ')
      const maxW = it.w - 30
      let line = ''
      const lines: string[] = []
      for (const word of words) {
        const next = line ? `${line} ${word}` : word
        if (measureHand(ctx, hand, next) > maxW && line) {
          lines.push(line)
          line = word
        } else line = next
      }
      if (line) lines.push(line)
      lines
        .slice(0, 2)
        .forEach((l, i) => drawHand(ctx, hand, l, writeX, it.y + 67 + i * 45, { maxW }))
    } else if (it.kind === 'yesno' || it.kind === 'ear') {
      const m = marks[value]
      if (m) {
        if (hand.rng.chance(0.25 * (0.5 + style.messiness)))
          drawCircle(ctx, hand, m.lx - 2, m.cy - 12, m.lw + 4, 22)
        else
          drawMark(
            ctx,
            hand,
            m.cx,
            m.cy,
            hand.rng.weighted<'tick' | 'x' | 'fill'>([
              ['tick', 60],
              ['x', 30],
              ['fill', 10],
            ]),
          )
      }
    } else if (it.kind === 'occupation') {
      const m = marks[value]
      if (m && (value === 'Retired' || value === 'Working')) {
        drawMark(ctx, hand, m.cx, m.cy, hand.rng.chance(0.7) ? 'tick' : 'x')
      } else if (w.text) {
        const ol = marks.otherLine
        drawHand(ctx, hand, w.text, ol.lx + 6, ol.cy - 6, { maxW: ol.lw - 10 })
      }
    }
  }
  const sig = drawFooter(ctx, layout.bottom)
  drawHand(
    ctx,
    { ...hand, rng: hand.rng.fork('sig') },
    `${rec.answers.firstName[0]}. ${rec.answers.lastName}`,
    sig.sigX,
    sig.sigY,
    {
      maxW: 400,
      sizeMul: 0.9,
    },
  )
}

async function finishScan(
  page: HTMLCanvasElement,
  rng: Rng,
  style: RenderStyle,
  spots: Spot[],
  fontFamily: string,
): Promise<RenderedForm> {
  // Scan: slight rotation on a grey scanner bed, blur, shadow and grain.
  const out = makeCanvas(PAGE_W, PAGE_H)
  const o = out.getContext('2d')
  if (!o) throw new Error('Canvas is not available')
  o.fillStyle = '#cfd0d2'
  o.fillRect(0, 0, PAGE_W, PAGE_H)
  const angle = rng.gauss(style.pageEffects * 0.022)
  const scale = style.pageEffects > 0.05 ? 0.975 : 1
  const m = new DOMMatrix()
    .translate(PAGE_W / 2, PAGE_H / 2)
    .rotate((angle * 180) / Math.PI)
    .scale(scale)
    .translate(-PAGE_W / 2, -PAGE_H / 2)
  o.save()
  o.setTransform(m)
  if (style.blur > 0.05) {
    if (supportsFilter(o)) {
      o.filter = `blur(${style.blur.toFixed(2)}px)`
      o.drawImage(page, 0, 0)
      o.filter = 'none'
    } else {
      const f = 1 / (1 + style.blur * 0.6)
      const small = makeCanvas(Math.round(PAGE_W * f), Math.round(PAGE_H * f))
      small.getContext('2d')?.drawImage(page, 0, 0, small.width, small.height)
      o.imageSmoothingQuality = 'high'
      o.drawImage(small, 0, 0, PAGE_W, PAGE_H)
    }
  } else {
    o.drawImage(page, 0, 0)
  }
  o.restore()
  if (style.pageEffects > 0) {
    const fx = rng.fork('scan')
    const side = fx.chance(0.5)
    const sw = 40 + style.pageEffects * 60
    const g = side ? o.createLinearGradient(0, 0, sw, 0) : o.createLinearGradient(0, 0, 0, sw)
    g.addColorStop(0, `rgba(0,0,0,${0.12 + style.pageEffects * 0.2})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    o.fillStyle = g
    o.fillRect(0, 0, side ? sw : PAGE_W, side ? PAGE_H : sw)
    for (let i = 0; i < 1500 * style.pageEffects; i++) {
      o.fillStyle = `rgba(0,0,0,${fx.range(0.04, 0.16)})`
      o.fillRect(fx.int(0, PAGE_W), fx.int(0, PAGE_H), 1, 1)
    }
  }

  const rects: Partial<Record<FieldKey, Rect>> = {}
  for (const s of spots) {
    const c = m.transformPoint(new DOMPoint(s.rect.x + s.rect.w / 2, s.rect.y + s.rect.h / 2))
    rects[s.key] = {
      x: c.x - (s.rect.w * scale) / 2,
      y: c.y - (s.rect.h * scale) / 2,
      w: s.rect.w * scale,
      h: s.rect.h * scale,
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    out.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode form image'))),
      'image/jpeg',
      0.88,
    ),
  )
  return { url: URL.createObjectURL(blob), width: PAGE_W, height: PAGE_H, rects, font: fontFamily }
}

// ---------------------------------------------------------------------------
// Short handwritten snippets for the trainers.

export interface SnippetOptions {
  fontPool: FontPool | 'all'
  jitter: number
  slant: number
  messiness: number
  blur: number
  /** Font size in CSS pixels before the font's own scale. */
  size: number
  seed: string
  /** Paper background, or transparent. */
  paper?: boolean
  minWidth?: number
}

/** Draw a short handwritten string on a canvas sized to fit. Returns the font used. */
export async function drawSnippet(
  canvas: HTMLCanvasElement,
  text: string,
  o: SnippetOptions,
): Promise<string> {
  const rng = new Rng(`snippet:${o.seed}`)
  const font = rng.pick(fontsFor(o.fontPool))
  const ink = rng.weighted(INKS.filter(([c]) => c !== '#58585c'))
  await ensureFont(font.family)
  const ctx = canvas.getContext('2d')
  if (!ctx) return font.family
  const size = o.size * font.scale
  ctx.font = `${size}px "${font.family}"`
  const w = Math.max(o.minWidth ?? 0, Math.ceil(ctx.measureText(text).width + size * 0.9))
  const h = Math.ceil(size * 1.7)
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  const tmp = makeCanvas(w * dpr, h * dpr)
  const t = tmp.getContext('2d')
  if (!t) return font.family
  t.scale(dpr, dpr)
  if (o.paper !== false) {
    t.fillStyle = rng.pick(PAPERS)
    t.fillRect(0, 0, w, h)
  }
  const style: RenderStyle = {
    fontPool: o.fontPool,
    jitter: o.jitter,
    slant: o.slant,
    messiness: o.messiness,
    blur: o.blur,
    pageEffects: 0,
  }
  const hand: Hand = {
    font,
    ink,
    pencil: false,
    size,
    baseSlant: rng.gauss(o.slant * 0.18),
    style,
    rng,
  }
  drawHand(t, hand, text, size * 0.4, h * 0.68, { maxW: w - size * 0.6 })
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (o.blur > 0.05 && supportsFilter(ctx)) ctx.filter = `blur(${(o.blur * dpr).toFixed(2)}px)`
  ctx.drawImage(tmp, 0, 0)
  ctx.filter = 'none'
  return font.family
}
