/**
 * Clinic paper styles. These follow the general layout of real hearing centre intake forms
 * (underlined fields, grey section bars, privacy and office sections) but carry no store name,
 * logo, address or phone number. All wording is written for this site.
 */
import type { FieldKey } from '../data/fields'
import type { MemberRecord, WrittenField } from '../data/types'
import type { Rng } from '../data/rng'
import { PRINT_FONT } from './fonts'
import { PAGE_H, PAGE_W } from './layout'

type Ctx = CanvasRenderingContext2D

export interface ClinicHand {
  size: number
  rng: Rng
}

/** Handwriting helpers from the renderer, passed in to keep the modules independent. */
export interface ClinicPen<H extends ClinicHand> {
  hand: H
  value(h: H, w: WrittenField, x: number, baseline: number, maxW: number, roomAbove: number): void
  write(h: H, text: string, x: number, baseline: number, maxW: number, sizeMul?: number): number
  circle(h: H, x: number, y: number, w: number, hh: number): void
}

export interface ClinicSpot {
  key: FieldKey
  rect: { x: number; y: number; w: number; h: number }
}

const SANS = `Arial, "Helvetica Neue", Helvetica, "${PRINT_FONT}", sans-serif`
const SERIF = '"Times New Roman", Times, "Liberation Serif", Georgia, serif'
const INK = '#1d1d1f'

const L = 70
const R = PAGE_W - 70

interface Printer {
  family: string
  text(t: string, x: number, y: number, size: number, weight?: number, color?: string): number
  italic(t: string, x: number, y: number, size: number, color?: string): number
  center(t: string, y: number, size: number, weight?: number, x0?: number, x1?: number): void
  rule(x0: number, x1: number, y: number, width?: number, color?: string): void
}

function printer(ctx: Ctx, family: string): Printer {
  const text = (t: string, x: number, y: number, size: number, weight = 400, color = INK) => {
    ctx.font = `${weight} ${size}px ${family}`
    ctx.fillStyle = color
    ctx.fillText(t, x, y)
    return ctx.measureText(t).width
  }
  return {
    family,
    text,
    italic(t, x, y, size, color = INK) {
      ctx.font = `italic 400 ${size}px ${family}`
      ctx.fillStyle = color
      ctx.fillText(t, x, y)
      return ctx.measureText(t).width
    },
    center(t, y, size, weight = 700, x0 = 0, x1 = PAGE_W) {
      ctx.font = `${weight} ${size}px ${family}`
      const w = ctx.measureText(t).width
      text(t, (x0 + x1) / 2 - w / 2, y, size, weight)
    },
    rule(x0, x1, y, width = 1.2, color = '#333') {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x0, y)
      ctx.lineTo(x1, y)
      ctx.stroke()
    },
  }
}

interface Ctx2<H extends ClinicHand> {
  ctx: Ctx
  p: Printer
  pen: ClinicPen<H>
  small: H
  rec: MemberRecord
  include: Set<FieldKey>
  spots: ClinicSpot[]
  labelSize: number
}

/** A printed label followed by an underline. Writes the member's value on the line. */
function field<H extends ClinicHand>(
  c: Ctx2<H>,
  label: string,
  x: number,
  y: number,
  x1: number,
  key?: FieldKey,
  weight = 400,
) {
  const lw = c.p.text(label, x, y, c.labelSize, weight)
  const lx = x + lw + 8
  c.p.rule(lx, x1, y + 3)
  if (!key) return { lx, x1 }
  const w = c.rec.written[key]
  if (w.text || w.crossedOut) {
    const start = lx + 6 + Math.max(0, c.small.rng.gauss(6))
    c.pen.value(c.small, w, start, y - 2 + c.small.rng.gauss(1.5), x1 - start - 4, 24)
  }
  if (c.include.has(key)) {
    c.spots.push({ key, rect: { x: x - 6, y: y - 40, w: x1 - x + 12, h: 52 } })
  }
  return { lx, x1 }
}

/** Printed choices like "M / F / X". The member circles one, or writes it beside them. */
function choices<H extends ClinicHand>(
  c: Ctx2<H>,
  label: string,
  opts: string[],
  x: number,
  y: number,
  key: FieldKey,
  sep = '  /  ',
) {
  let cx = x + c.p.text(label, x, y, c.labelSize) + 12
  const spots: Record<string, { x: number; w: number }> = {}
  opts.forEach((o, i) => {
    const w = c.p.text(o, cx, y, c.labelSize)
    spots[o] = { x: cx, w }
    cx += w
    if (i < opts.length - 1) cx += c.p.text(sep, cx, y, c.labelSize)
  })
  const value = c.rec.answers[key]
  const s = spots[value]
  if (value) {
    if (s && c.small.rng.chance(0.75)) {
      c.pen.circle(c.small, s.x - 3, y - c.labelSize + 2, s.w + 6, c.labelSize + 2)
    } else {
      c.pen.write(c.small, value, cx + 22, y - 2, 60)
    }
  }
  if (c.include.has(key)) {
    c.spots.push({ key, rect: { x: x - 6, y: y - 40, w: cx - x + 90, h: 52 } })
  }
}

function paragraph(
  p: Printer,
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  size: number,
  lead: number,
  italic = false,
) {
  ctx.font = `${italic ? 'italic ' : ''}400 ${size}px ${p.family}`
  const words = text.split(' ')
  let line = ''
  let yy = y
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxW && line) {
      ctx.fillStyle = INK
      ctx.fillText(line, x, yy)
      line = word
      yy += lead
    } else line = next
  }
  if (line) {
    ctx.fillStyle = INK
    ctx.fillText(line, x, yy)
  }
  return yy + lead
}

function signedDate(rng: Rng): string {
  const m = rng.int(1, 12)
  const d = rng.int(1, 28)
  return rng.chance(0.5)
    ? `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/2026`
    : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}/26`
}

function initials(rec: MemberRecord): string {
  return `${rec.answers.firstName[0] ?? ''}${rec.answers.lastName[0] ?? ''}`.toUpperCase()
}

function signature<H extends ClinicHand>(c: Ctx2<H>, x: number, y: number, maxW: number) {
  const name = `${c.rec.answers.firstName[0]}. ${c.rec.answers.lastName}`
  c.pen.write(c.small, name, x, y, maxW, 1.05)
}

// ---------------------------------------------------------------------------
// Current layout: two columns with grey section bars.

function bar(ctx: Ctx, p: Printer, title: string, y: number, x0 = L, x1 = R) {
  ctx.fillStyle = '#b8bbbf'
  ctx.fillRect(x0, y, x1 - x0, 26)
  p.center(title, y + 19, 15, 700, x0, x1)
}

function drawCurrent<H extends ClinicHand>(c: Ctx2<H>) {
  const { ctx, p } = c
  const mid = 610
  p.text('HEARING CENTRE', L, 76, 15, 700, '#55595e')
  p.center('CONFIDENTIAL INTAKE FORM', 92, 30, 700, 320, R)
  ctx.fillStyle = '#b8bbbf'
  ctx.fillRect(330, 108, R - 330, 10)
  bar(ctx, p, 'MEMBER INFORMATION', 128)

  let y = 196
  const gap = 47
  field(c, 'Legal Last Name*:', L, y, mid - 20, 'lastName')
  field(c, 'Legal First Name*:', mid, y, R, 'firstName')
  y += gap
  field(c, 'Preferred Name:', L, y, mid - 20, 'preferredName')
  choices(c, 'Gender:', ['M', 'F', 'X'], mid, y, 'gender')
  y += gap
  field(c, 'Membership #:', L, y, mid - 20, 'membership')
  field(c, 'Date of Birth:', mid, y, R, 'dob')
  if (c.rec.dobHint) p.text('(DD / MM / YYYY)', mid + 140, y + 20, 12, 600, '#555')
  y += gap
  field(c, 'Address:', L, y, mid + 120, 'street')
  field(c, 'Postal Code:', mid + 140, y, R, 'postal')
  y += gap
  field(c, 'City:', L, y, 360, 'city')
  field(c, 'Province:', 380, y, mid + 120, 'province')
  field(c, 'Other:', mid + 140, y, R)
  y += gap
  field(c, 'Phone:  H:', L, y, mid - 20, 'phone1')
  field(c, 'C:', mid, y, R, 'phone2')
  y += gap
  field(c, 'How did you hear about the Hearing Centre?', L, y, mid + 120, 'howHeard')
  field(c, 'Relationship:', mid + 140, y, R, 'contactRelation')
  y += gap
  field(c, 'Secondary Contact Name:', L, y, mid + 120, 'contactName')
  y += gap
  field(c, 'Secondary Contact Phone Number(s):', L, y, mid + 120, 'contactPhone')

  // Privacy notice
  y += 26
  const boxTop = y
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1.6
  ctx.strokeRect(L + 10, boxTop, R - L - 20, 150)
  p.center('PRIVACY NOTICE', boxTop + 24, 15, 700)
  ctx.textAlign = 'left'
  paragraph(
    p,
    ctx,
    'Your privacy matters to us. Our privacy policy is available at the hearing centre counter. By signing below, I consent to the collection, use and disclosure of my personal health information as that policy describes.',
    L + 40,
    boxTop + 50,
    R - L - 80,
    13,
    18,
  )
  p.rule(L + 50, L + 470, boxTop + 120)
  p.rule(mid + 40, R - 50, boxTop + 120)
  p.text('Signature', L + 220, boxTop + 140, 13)
  p.text('Date', mid + 220, boxTop + 140, 13)
  signature(c, L + 80, boxTop + 114, 360)
  c.pen.write(c.small, signedDate(c.small.rng), mid + 80, boxTop + 114, 300, 0.85)

  y = boxTop + 175
  bar(ctx, p, 'PHYSICIAN INFORMATION', y)
  y += 66
  field(c, 'Primary Physician Name:', L, y, mid + 120, 'physician')
  field(c, 'City:', mid + 140, y, R, 'physicianCity')
  y += gap
  field(c, 'Primary Physician Phone Number:', L, y, mid + 120, 'physicianPhone')
  y += gap
  const iw = p.italic(
    'I consent to release test results and reports to physicians when warranted',
    L,
    y,
    c.labelSize - 1,
  )
  p.rule(L + iw + 20, L + iw + 150, y + 3)
  p.text('Initials', L + iw + 60, y + 20, 11)
  c.pen.write(c.small, initials(c.rec), L + iw + 40, y - 2, 100, 0.85)
  y += gap
  field(c, 'Provincial Health Number (where required):', L, y, mid + 120)
  field(c, 'EXP:', mid + 140, y, R)
  y += gap - 4
  field(c, 'Version Code:', L, y, 420)

  // Office use
  y += 28
  const oy = y
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 2
  const oh = PAGE_H - 120 - oy
  ctx.strokeRect(L + 10, oy, R - L - 20, oh)
  bar(ctx, p, 'FOR OFFICE USE ONLY', oy, L + 10, R - 10)
  const s = c.labelSize - 2
  const old = c.labelSize
  c.labelSize = s
  let yy = oy + 60
  p.text('Has member had hearing aids before?  YES / NO', L + 26, yy, s)
  p.text('Does member have private insurance?  YES / NO', mid + 10, yy, s)
  yy += 32
  p.text('LEFT', L + 26, yy, s, 700)
  p.text('RIGHT', mid + 10, yy, s, 700)
  for (const label of [
    'Manufacturer / Model:',
    'Serial Number:',
    'Purchase Date:',
    'Warranty End Date:',
    'Purchase Cost:',
    'Repair Cost:',
  ]) {
    yy += 34
    if (yy > oy + oh - 70) break
    field(c, label, L + 26, yy, mid - 30)
    field(c, label, mid + 10, yy, R - 26)
  }
  yy += 34
  if (yy < oy + oh - 40) {
    p.text('Eligible for funding?  YES / NO', L + 26, yy, s)
    p.text('Eligible for funding?  YES / NO', mid + 10, yy, s)
  }
  c.labelSize = old

  p.italic('*Legal name required for provincial health care claims.', L + 20, PAGE_H - 88, 12)
  ctx.textAlign = 'right'
  p.italic('Rev. 2026', R - 10, PAGE_H - 88, 12)
  ctx.textAlign = 'left'
  p.text('IF11', L + 20, PAGE_H - 70, 10)
}

// ---------------------------------------------------------------------------
// Older layout: one typed page in a serif face.

function drawOlder<H extends ClinicHand>(c: Ctx2<H>) {
  const { ctx, p } = c
  p.center('Confidential Intake Form', 120, 26, 700)
  let y = 215
  const gap = 60
  field(c, 'Last Name:', L, y, 420, 'lastName')
  field(c, 'Legal First Name:', 440, y, 820, 'firstName')
  field(c, 'Preferred Name:', 840, y, R, 'preferredName')
  y += gap
  field(c, 'Membership Number:', L, y, 640, 'membership')
  field(c, 'Sign-up Date', 660, y, 880)
  choices(c, 'Gender:', ['F', 'M'], 900, y, 'gender')
  y += gap
  field(c, 'Address:', L, y, R, 'street')
  y += gap
  field(c, 'City:', L, y, 560, 'city')
  field(c, 'Province:', 580, y, 830, 'province')
  field(c, 'Postal Code:', 850, y, R, 'postal')
  y += gap
  field(c, 'Phone Number:  H', L, y, 560, 'phone1')
  field(c, 'C', 580, y, 860, 'phone2')
  field(c, 'Alt', 880, y, R)
  y += gap
  field(c, 'Date of Birth:', L, y, R, 'dob')
  if (c.rec.dobHint) p.text('(DD/MM/YYYY)', L + 140, y + 20, 13, 400, '#444')
  y += gap
  field(c, 'Primary Physician Name:', L, y, 800, 'physician')
  field(c, 'City:', 820, y, R, 'physicianCity')
  y += gap
  field(c, 'Primary Physician Phone Number:', L, y, R, 'physicianPhone')
  y += gap
  const cw = p.text(
    '*Consent to release test results/reports to physicians when warranted*',
    L,
    y,
    c.labelSize - 1,
  )
  p.rule(L + cw + 20, R - 90, y + 3)
  p.text('(Initials)', R - 80, y, c.labelSize - 2)
  c.pen.write(c.small, initials(c.rec), L + cw + 60, y - 2, 120, 0.85)

  y += 75
  y = paragraph(
    p,
    ctx,
    'Some members may qualify for coverage at no cost through WorkSafeBC, Veterans Affairs or the First Nations Health Authority. These programs are not billed through this hearing centre. Please contact a hearing clinic registered with them for details.',
    L + 10,
    y,
    R - L - 20,
    18,
    25,
  )

  y += 40
  field(c, 'How did you hear about the Hearing Centre?', L, y, R, 'howHeard')
  y += gap
  field(c, 'Secondary Contact Name:', L, y, 760, 'contactName')
  field(c, 'Relationship:', 780, y, R, 'contactRelation')
  y += gap
  field(c, 'Secondary Contact Phone Number:', L, y, R, 'contactPhone')

  y += 95
  p.center('Privacy Notice', y, 21, 700)
  y += 36
  y = paragraph(
    p,
    ctx,
    'We take your privacy seriously. A copy of our privacy policy is on display at the hearing aid counter. I understand that my personal information and personal health information will be used in line with that policy. By completing, signing and returning this form, I consent to its collection, use and disclosure as described there.',
    L + 20,
    y,
    R - L - 40,
    17,
    24,
  )
  y += 90
  p.rule(L + 20, L + 420, y)
  p.rule(R - 440, R - 20, y)
  p.text('Signature', L + 170, y + 24, 17)
  p.text('Date', R - 255, y + 24, 17)
  signature(c, L + 40, y - 8, 360)
  c.pen.write(c.small, signedDate(c.small.rng), R - 400, y - 8, 360, 0.85)
}

export type ClinicVariant = 'current' | 'older'

/** Draw a clinic style page with the member's handwriting. Returns where each field is. */
export function drawClinicPage<H extends ClinicHand>(
  ctx: Ctx,
  variant: ClinicVariant,
  rec: MemberRecord,
  fields: readonly FieldKey[],
  pen: ClinicPen<H>,
): ClinicSpot[] {
  const family = variant === 'current' ? SANS : SERIF
  const c: Ctx2<H> = {
    ctx,
    p: printer(ctx, family),
    pen,
    small: { ...pen.hand, size: pen.hand.size * 0.78 },
    rec,
    include: new Set(fields),
    spots: [],
    labelSize: variant === 'current' ? 17 : 19,
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  if (variant === 'current') drawCurrent(c)
  else drawOlder(c)
  c.p.text(
    'Practice form. All people and data on this form are fictional.',
    L,
    PAGE_H - 40,
    12,
    400,
    '#8a8f94',
  )
  return c.spots
}
