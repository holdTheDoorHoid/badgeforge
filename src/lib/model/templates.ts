// Starting designs and element factories. The defaults encode the layout guidance from the
// research notes: a large portrait, the name as the biggest text, role coded by colour AND
// word, an expiry date on the front, and nothing on the card that helps a finder misuse it.

import { readableOn } from '../render/colour'
import { DEFAULT_BRAND, tintElement } from './brand'
import { cardSize } from './card'
import type {
  BadgeKind,
  BarcodeEl,
  BrandKit,
  CardSpec,
  Design,
  Element,
  GuillocheEl,
  HoloArt,
  HologramEl,
  ImageEl,
  MarkEl,
  MicrotextEl,
  PatternEl,
  PhotoEl,
  ShapeEl,
  SideId,
  TextEl,
  Tint,
  VariableField,
} from './types'

let seq = 0
export const newId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`

const base = (name: string, x: number, y: number, w: number, h: number) => ({
  id: newId(),
  name,
  x,
  y,
  w,
  h,
  rot: 0,
  opacity: 1,
  layer: 'art' as const,
})

export function text(name: string, x: number, y: number, w: number, h: number, value: string, o: Partial<TextEl> = {}): TextEl {
  return {
    ...base(name, x, y, w, h),
    type: 'text',
    text: value,
    font: 'atkinson',
    weight: 400,
    size: 8,
    color: '#1b1f24',
    align: 'left',
    upper: false,
    tracking: 0,
    shrink: true,
    ...o,
  }
}

export function shape(name: string, x: number, y: number, w: number, h: number, o: Partial<ShapeEl> = {}): ShapeEl {
  return { ...base(name, x, y, w, h), type: 'shape', shape: 'rect', fill: '#1f4e8c', fill2: null, stroke: null, strokeW: 0.25, radius: 0, ...o }
}

export function photo(name: string, x: number, y: number, w: number, h: number, o: Partial<PhotoEl> = {}): PhotoEl {
  return { ...base(name, x, y, w, h), type: 'photo', field: 'photo', shape: 'rounded', ghost: false, border: 0, borderColor: '#ffffff', ...o }
}

export function barcodeEl(name: string, x: number, y: number, w: number, h: number, o: Partial<BarcodeEl> = {}): BarcodeEl {
  return { ...base(name, x, y, w, h), type: 'barcode', symbology: 'qrcode', value: '{{card_id}}', color: '#000000', ...o, layer: o.layer ?? 'k' }
}

export function guillocheEl(name: string, x: number, y: number, w: number, h: number, o: Partial<GuillocheEl> = {}): GuillocheEl {
  return { ...base(name, x, y, w, h), type: 'guilloche', style: 'rosette', curves: 8, waves: 12, depth: 0.55, twist: 3, seed: 7, color: '#8fa8c8', color2: '#c8a88f', strokeW: 0.08, ...o }
}

export function microtextEl(name: string, x: number, y: number, w: number, h: number, o: Partial<MicrotextEl> = {}): MicrotextEl {
  return { ...base(name, x, y, w, h), type: 'microtext', text: 'AUTHORISED STAFF', heightMm: 0.25, style: 'line', color: '#1b1f24', deliberateError: '', ...o }
}

export function patternEl(name: string, x: number, y: number, w: number, h: number, o: Partial<PatternEl> = {}): PatternEl {
  return { ...base(name, x, y, w, h), type: 'pattern', style: 'anti-copy', pitch: 0.3, strokeW: 0.08, angle: 45, word: 'COPY', color: '#9aa7b8', seed: 1, ...o }
}

export function hologramEl(name: string, x: number, y: number, w: number, h: number, o: Partial<HologramEl> = {}): HologramEl {
  return { ...base(name, x, y, w, h), type: 'hologram', shape: 'ellipse', brief: '', ...o, layer: 'foil' }
}

export function imageEl(name: string, x: number, y: number, w: number, h: number, o: Partial<ImageEl> = {}): ImageEl {
  return { ...base(name, x, y, w, h), type: 'image', asset: '', fit: 'contain', ...o }
}

export function markEl(name: string, x: number, y: number, o: Partial<MarkEl> = {}): MarkEl {
  return { ...base(name, x, y, 0.35, 0.35), type: 'mark', style: 'dot', char: 'X', color: '#1b1f24', note: '', ...o }
}

/** A first hologram design: enough going on to be worth checking, simple enough to describe. */
export function defaultHoloArt(o: Partial<HoloArt> = {}): HoloArt {
  return {
    finish: 'metallised',
    background: 'rays',
    backgroundEffect: 'kinetic',
    wallpaperText: 'GENUINE',
    motif: 'shield',
    motifText: 'OK',
    motifEffect: 'colour-switch',
    flipText: 'VALID',
    ringText: 'GENUINE',
    ringHeightMm: 0.3,
    ringError: '',
    nanotext: '',
    covert: '',
    seed: 11,
    ...o,
  }
}

export const DEFAULT_FIELDS: VariableField[] = [
  { key: 'photo', label: 'Photo file name', sample: 'jordan-avery.jpg', kind: 'photo', required: true },
  { key: 'first_name', label: 'First name', sample: 'Jordan', kind: 'text', required: true },
  { key: 'last_name', label: 'Last name', sample: 'Avery', kind: 'text', required: true },
  { key: 'role', label: 'Role or department', sample: 'Facilities', kind: 'text', required: false },
  { key: 'category', label: 'Badge category', sample: 'EMPLOYEE', kind: 'text', required: true },
  { key: 'expires', label: 'Expiry (month and year)', sample: 'DEC 2029', kind: 'date', required: true },
  { key: 'card_id', label: 'Printed card serial', sample: 'BF-000123', kind: 'text', required: true },
]

const CONTRACTOR_FIELDS: VariableField[] = [
  { key: 'photo', label: 'Photo file name', sample: 'sam-rivera.jpg', kind: 'photo', required: true },
  { key: 'first_name', label: 'First name', sample: 'Sam', kind: 'text', required: true },
  { key: 'last_name', label: 'Last name', sample: 'Rivera', kind: 'text', required: true },
  { key: 'role', label: 'Employer (the contracting company)', sample: 'Northgate Electrical', kind: 'text', required: true },
  { key: 'sponsor', label: 'Sponsor (the member of staff responsible)', sample: 'J. Avery', kind: 'text', required: true },
  { key: 'category', label: 'Badge category', sample: 'CONTRACTOR', kind: 'text', required: true },
  { key: 'expires', label: 'Expiry date (end of contract)', sample: '31 MAR 2027', kind: 'date', required: true },
  { key: 'card_id', label: 'Printed card serial', sample: 'C-000123', kind: 'text', required: true },
]

const VISITOR_DAY_FIELDS: VariableField[] = [
  { key: 'visitor_name', label: 'Visitor name', sample: 'Sam Rivera', kind: 'text', required: true },
  { key: 'company', label: 'Visitor’s organisation', sample: 'Acme Supplies', kind: 'text', required: false },
  { key: 'host', label: 'Host (who they are visiting)', sample: 'J. Avery', kind: 'text', required: true },
  { key: 'valid_date', label: 'Valid on (date)', sample: '14 DEC 2026', kind: 'date', required: true },
  { key: 'badge_no', label: 'Pass number', sample: 'V-0042', kind: 'text', required: true },
]

const VISITOR_PHOTO_FIELDS: VariableField[] = [
  { key: 'photo', label: 'Photo file name', sample: 'sam-rivera.jpg', kind: 'photo', required: true },
  { key: 'visitor_name', label: 'Visitor name', sample: 'Sam Rivera', kind: 'text', required: true },
  { key: 'company', label: 'Visitor’s organisation', sample: 'Acme Supplies', kind: 'text', required: false },
  { key: 'host', label: 'Host (who they are visiting)', sample: 'J. Avery', kind: 'text', required: true },
  { key: 'valid_from', label: 'Valid from (date)', sample: '14 DEC', kind: 'date', required: true },
  { key: 'valid_to', label: 'Valid to (date)', sample: '18 DEC 2026', kind: 'date', required: true },
  { key: 'badge_no', label: 'Pass number', sample: 'V-0042', kind: 'text', required: true },
]

const NUMBERED_FIELDS: VariableField[] = [{ key: 'badge_no', label: 'Pass number', sample: 'V-012', kind: 'text', required: true }]

const TEMPORARY_FIELDS: VariableField[] = [
  { key: 'first_name', label: 'First name', sample: 'Jordan', kind: 'text', required: true },
  { key: 'last_name', label: 'Last name', sample: 'Avery', kind: 'text', required: true },
  { key: 'valid_date', label: 'Valid on (date)', sample: '14 DEC 2026', kind: 'date', required: true },
  { key: 'issued_by', label: 'Issued by', sample: 'Reception', kind: 'text', required: true },
  { key: 'badge_no', label: 'Pass number', sample: 'T-0007', kind: 'text', required: true },
]

/** Bleed used for full-bleed blocks in templates; matches the most common supplier request. */
const B = 3

// Category colours for passes that must not be mistaken for a staff badge. They are fixed
// rather than taken from the brand, so that a visitor pass looks different whatever the brand.
const VISITOR = '#b3261e'
const CONTRACTOR = '#c2410c'
const TEMPORARY = '#e0a526'
const INK = '#1b1f24'
const SOFT_INK = '#4a5563'

type Colour = Tint | `#${string}`

/** Colour an element from a brand tint (it then follows the brand) or a fixed hex value. */
function paint<T extends Element>(el: T, b: BrandKit, c: Colour, c2?: Colour): T {
  const set = (v: Colour, second: boolean) => {
    if (v.startsWith('#')) {
      if (el.type === 'shape') {
        if (second) el.fill2 = v
        else if (el.fill) el.fill = v
        else el.stroke = v
      } else if ('color' in el) (el as { color: string }).color = v
    } else if (second) el.tint2 = v as Tint
    else el.tint = v as Tint
  }
  set(c, false)
  if (c2) set(c2, true)
  tintElement(el, b)
  return el
}

/** Text colour for wording that sits on a band of the given colour. */
const onBand = (band: Colour): Colour => (band.startsWith('#') ? (readableOn(band) as `#${string}`) : (`on-${band}` as Tint))

/**
 * The logo slot and the organisation name. With a logo the name sits small beside or below it;
 * without one the name takes the space. Both positions are stored so the brand kit can switch.
 */
function identity(
  b: BrandKit,
  logo: { x: number; y: number; w: number; h: number },
  withLogo: { x: number; y: number; w: number; h: number; size: number; align: TextEl['align'] },
  noLogo: { x: number; y: number; w: number; h: number; size: number; align: TextEl['align'] },
  colour: Colour,
  o: Partial<TextEl> = {},
): Element[] {
  const has = !!b.logo
  const here = has ? withLogo : noLogo
  const there = has ? noLogo : withLogo
  const name = text('Organisation', here.x, here.y, here.w, here.h, b.org, { weight: 700, size: here.size, align: here.align, font: b.font, tracking: 30, ...o })
  name.role = 'org'
  name.alt = there
  const img = imageEl('Logo', logo.x, logo.y, logo.w, logo.h, { asset: b.logo ?? '', hidden: !has })
  img.role = 'logo'
  return [img, paint(name, b, colour)]
}

interface ClassicOpts {
  band: Colour
  /** Field shown under the name. */
  under: string
  /** Smaller category lettering, for long words such as CONTRACTOR next to a full date. */
  compact?: boolean
}

function classicPortrait(card: CardSpec, b: BrandKit, o: ClassicOpts): Element[] {
  const { w, h } = cardSize(card)
  const on = onBand(o.band)
  return [
    paint(shape('Header band', -B, -B, w + 2 * B, 17 + B), b, o.band),
    ...identity(b, { x: 4, y: 4.6, w: 10, h: 10 }, { x: 16, y: 7, w: w - 20, h: 5.4, size: 7.5, align: 'left' }, { x: 5, y: 8.6, w: w - 10, h: 6, size: 9, align: 'center' }, on),
    photo('Portrait', (w - 30) / 2, 19.5, 30, 38),
    text('First name', 4, 59, w - 8, 8, '{{first_name}}', { weight: 700, size: 17, align: 'center', font: b.font }),
    text('Last name', 4, 66.4, w - 8, 5, '{{last_name}}', { size: 10.5, align: 'center', font: b.font }),
    text('Role', 4, 71.2, w - 8, 3.6, `{{${o.under}}}`, { size: 7.5, align: 'center', color: SOFT_INK, font: b.font }),
    paint(shape('Category band', -B, h - 10, w + 2 * B, 10 + B), b, o.band),
    paint(text('Category', 4, h - 9.2, o.compact ? w - 30 : w - 28, 5, '{{category}}', { weight: 700, size: o.compact ? 8 : 10, tracking: o.compact ? 20 : 60, font: b.font }), b, on),
    paint(text('Expiry', o.compact ? w - 26 : w - 25, h - 9.2, o.compact ? 22 : 21, 5, 'EXP {{expires}}', { weight: 700, size: o.compact ? 6.4 : 7, align: 'right', font: b.font }), b, on),
  ]
}

function classicLandscape(card: CardSpec, b: BrandKit, o: ClassicOpts): Element[] {
  const { w, h } = cardSize(card)
  const on = onBand(o.band)
  return [
    paint(shape('Header band', -B, -B, w + 2 * B, 13 + B), b, o.band),
    ...identity(b, { x: 4, y: 3.2, w: 7, h: 7 }, { x: 13, y: 3.6, w: w - 18, h: 6, size: 9, align: 'left' }, { x: 5, y: 3.6, w: w - 10, h: 6, size: 9, align: 'left' }, on),
    photo('Portrait', 5, 15.8, 27.75, 34),
    text('First name', 36, 17.5, w - 40, 8, '{{first_name}}', { weight: 700, size: 17, font: b.font }),
    text('Last name', 36, 25.1, w - 40, 5, '{{last_name}}', { size: 10.5, font: b.font }),
    text('Role', 36, 30.1, w - 40, 3.6, `{{${o.under}}}`, { size: 7.5, color: SOFT_INK, font: b.font }),
    paint(shape('Category band', 40, h - 12.2, w - 40 + B, 7), b, o.band),
    paint(text('Category', 42, h - 11.3, 22, 5, '{{category}}', { weight: 700, size: o.compact ? 8.5 : 10, tracking: o.compact ? 20 : 60, font: b.font }), b, on),
    paint(text('Expiry', w - 26, h - 11, 22, 5, 'EXP {{expires}}', { weight: 700, size: 7, align: 'right', font: b.font }), b, on),
  ]
}

function sidebandPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  const x = 16
  const cw = w - x - 4
  return [
    paint(shape('Side band', -B, -B, 12 + B, h + 2 * B), b, 'primary'),
    paint(text('Category', 6.6 - 30, h / 2 - 3.5, 60, 7, '{{category}}', { weight: 700, size: 13, tracking: 120, align: 'center', rot: -90, font: b.font }), b, 'on-primary'),
    ...identity(b, { x, y: 4, w: cw, h: 9 }, { x, y: 13.6, w: cw, h: 3.6, size: 6, align: 'left' }, { x, y: 6, w: cw, h: 6, size: 9, align: 'left' }, 'primary-ink'),
    photo('Portrait', x, 19.5, cw, 40.5),
    text('First name', x, 61.5, cw, 8, '{{first_name}}', { weight: 700, size: 16, font: b.font }),
    text('Last name', x, 68.6, cw, 5, '{{last_name}}', { size: 10, font: b.font }),
    text('Role', x, 73.4, cw, 3.6, '{{role}}', { size: 7.5, color: SOFT_INK, font: b.font }),
    paint(shape('Accent rule', x, 77.9, cw, 0.6), b, 'accent'),
    paint(text('Expiry', x, 78.9, cw, 3.6, 'EXP {{expires}}', { weight: 700, size: 7, font: b.font }), b, 'primary-ink'),
  ]
}

function cleanPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  return [
    ...identity(b, { x: (w - 34) / 2, y: 4, w: 34, h: 9 }, { x: 4, y: 13.4, w: w - 8, h: 3.4, size: 6, align: 'center' }, { x: 4, y: 7, w: w - 8, h: 6, size: 9.5, align: 'center' }, 'primary-ink'),
    paint(shape('Accent rule', -B, 17.6, w + 2 * B, 0.9), b, 'accent'),
    photo('Portrait', (w - 30) / 2, 21, 30, 38.4),
    text('First name', 4, 60.4, w - 8, 8, '{{first_name}}', { weight: 700, size: 17, align: 'center', font: b.font }),
    text('Last name', 4, 67.6, w - 8, 5, '{{last_name}}', { size: 10.5, align: 'center', font: b.font }),
    text('Role', 4, 72.2, w - 8, 3.6, '{{role}}', { size: 7.5, align: 'center', color: SOFT_INK, font: b.font }),
    paint(shape('Category band', -B, h - 9.4, w + 2 * B, 9.4 + B), b, 'secondary'),
    paint(text('Category', 4, h - 8.6, w - 28, 5, '{{category}}', { weight: 700, size: 10, tracking: 60, font: b.font }), b, 'on-secondary'),
    paint(text('Expiry', w - 25, h - 8.6, 21, 5, 'EXP {{expires}}', { weight: 700, size: 7, align: 'right', font: b.font }), b, 'on-secondary'),
  ]
}

function splitLandscape(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  const x = 38
  const cw = w - x - 4
  return [
    paint(shape('Side block', -B, -B, 34 + B, h + 2 * B), b, 'primary'),
    paint(photo('Portrait', 4, 4.6, 26, 34, { border: 0.6 }), b, 'on-primary'),
    paint(text('Category', 3.2, 40.4, 27.6, 5, '{{category}}', { weight: 700, size: 9, tracking: 60, align: 'center', font: b.font }), b, 'on-primary'),
    paint(text('Expiry', 3.2, 45.8, 27.6, 3.8, 'EXP {{expires}}', { weight: 700, size: 6.8, align: 'center', font: b.font }), b, 'on-primary'),
    ...identity(b, { x, y: 4, w: 30, h: 9 }, { x, y: 13.6, w: cw, h: 3.4, size: 6, align: 'left' }, { x, y: 5.5, w: cw, h: 6, size: 9.5, align: 'left' }, 'primary-ink'),
    text('First name', x, 20, cw, 8, '{{first_name}}', { weight: 700, size: 18, font: b.font }),
    text('Last name', x, 28, cw, 5.4, '{{last_name}}', { size: 11.5, font: b.font }),
    paint(shape('Accent rule', x, 35.2, 14, 0.7), b, 'accent'),
    text('Role', x, 37.4, cw, 4, '{{role}}', { size: 8, color: SOFT_INK, font: b.font }),
  ]
}

// --- Staff layouts with more character ---------------------------------------------------------
// They keep the same rules as the plain ones (large portrait, first name biggest, category in a
// word and a colour, expiry on the front) and use only shapes any card printer can reproduce.

function arcPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  return [
    // A circle far larger than the card: only its lower edge shows, as a curve under the header.
    paint(shape('Arc', -18, -46, w + 36, 84, { shape: 'ellipse' }), b, 'primary'),
    ...identity(b, { x: (w - 26) / 2, y: 4, w: 26, h: 8 }, { x: 5, y: 12.6, w: w - 10, h: 3.4, size: 6, align: 'center' }, { x: 5, y: 6.4, w: w - 10, h: 6, size: 9, align: 'center' }, 'on-primary'),
    photo('Portrait', (w - 30) / 2, 17.6, 30, 36, { shape: 'ellipse', border: 1.2, borderColor: '#ffffff' }),
    text('First name', 4, 54.6, w - 8, 8, '{{first_name}}', { weight: 700, size: 17, align: 'center', font: b.font }),
    text('Last name', 4, 61.9, w - 8, 5, '{{last_name}}', { size: 10.5, align: 'center', font: b.font }),
    text('Role', 4, 66.6, w - 8, 3.6, '{{role}}', { size: 7.5, align: 'center', color: SOFT_INK, font: b.font }),
    paint(text('Expiry', 4, 70.6, w - 8, 3.6, 'EXP {{expires}}', { weight: 700, size: 7, align: 'center', font: b.font }), b, 'primary-ink'),
    paint(shape('Category pill', 9, h - 11.1, w - 18, 6.8, { radius: 3.4 }), b, 'secondary'),
    paint(text('Category', 11, h - 10.2, w - 22, 5, '{{category}}', { weight: 700, size: 9.5, tracking: 60, align: 'center', font: b.font }), b, 'on-secondary'),
  ]
}

function slantPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  return [
    // A block turned a few degrees, so the header ends in a slope instead of a straight line.
    paint(shape('Slanted block', -20, -24, w + 40, 42, { rot: -11 }), b, 'primary'),
    paint(shape('Slanted stripe', -20, 19.3, w + 40, 1.5, { rot: -11 }), b, 'accent'),
    ...identity(b, { x: 4, y: 3.6, w: 22, h: 7.6 }, { x: 4, y: 11.8, w: 30, h: 3.4, size: 6, align: 'left' }, { x: 4, y: 5, w: w - 12, h: 6, size: 9, align: 'left' }, 'on-primary'),
    photo('Portrait', 4, 27.5, 28, 35),
    paint(text('Category', w - 8.4 - 17.5, 27.5 + 17.5 - 3.5, 35, 7, '{{category}}', { weight: 700, size: 12, tracking: 100, align: 'center', rot: -90, font: b.font }), b, 'primary-ink'),
    text('First name', 4, 64, w - 8, 8, '{{first_name}}', { weight: 700, size: 17, font: b.font }),
    text('Last name', 4, 71.2, w - 8, 5, '{{last_name}}', { size: 10.5, font: b.font }),
    paint(shape('Rule', 4, 77.2, w - 8, 0.5), b, 'primary'),
    text('Role', 4, 78.9, w - 30, 3.6, '{{role}}', { size: 7.2, color: SOFT_INK, font: b.font }),
    paint(text('Expiry', w - 26, 78.9, 22, 3.6, 'EXP {{expires}}', { weight: 700, size: 7, align: 'right', font: b.font }), b, 'primary-ink'),
  ]
}

function panelPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  // The background runs from one brand colour to the other, top to bottom. A blend is drawn
  // left to right, so the block is laid on its side and turned a quarter turn.
  const bw = h + 2 * B
  const bh = w + 2 * B
  return [
    paint(shape('Background blend', w / 2 - bw / 2, h / 2 - bh / 2, bw, bh, { rot: 90, fill2: '#000000' }), b, 'primary', 'secondary'),
    ...identity(b, { x: (w - 26) / 2, y: 4.4, w: 26, h: 8 }, { x: 5, y: 13, w: w - 10, h: 3.4, size: 6, align: 'center' }, { x: 5, y: 6.8, w: w - 10, h: 6, size: 9, align: 'center' }, 'on-primary'),
    // The details sit on a white panel, so they stay readable whatever the brand colours are.
    shape('Panel', 4, 38, w - 8, h - 42, { fill: '#ffffff', radius: 3 }),
    photo('Portrait', (w - 29) / 2, 17.6, 29, 35, { shape: 'ellipse', border: 1.2, borderColor: '#ffffff' }),
    text('First name', 6, 53, w - 12, 8, '{{first_name}}', { weight: 700, size: 17, align: 'center', font: b.font }),
    text('Last name', 6, 60.3, w - 12, 5, '{{last_name}}', { size: 10.5, align: 'center', font: b.font }),
    text('Role', 6, 65, w - 12, 3.6, '{{role}}', { size: 7.5, align: 'center', color: SOFT_INK, font: b.font }),
    paint(shape('Accent rule', (w - 12) / 2, 69.6, 12, 0.7), b, 'accent'),
    paint(text('Category', 6, 71, w - 12, 5, '{{category}}', { weight: 700, size: 10, tracking: 60, align: 'center', font: b.font }), b, 'primary-ink'),
    text('Expiry', 6, 76, w - 12, 3.6, 'EXP {{expires}}', { weight: 700, size: 7, align: 'center', layer: 'k', color: '#000000', font: b.font }),
  ]
}

function engravedPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  const frame: Element = { ...guillocheEl('Guilloche frame', 2.6, 2.6, w - 5.2, h - 5.2, { style: 'border', curves: 5, waves: 28, strokeW: 0.07, opacity: 0.9 }), tint: 'primary-soft', tint2: 'secondary-soft', feature: 'guilloche' }
  const rosette: Element = { ...guillocheEl('Guilloche rosette', (w - 46) / 2, 15, 46, 46, { style: 'rosette', curves: 10, waves: 16, strokeW: 0.07, opacity: 0.6 }), tint: 'primary-soft', tint2: 'secondary-soft', feature: 'guilloche' }
  tintElement(frame, b)
  tintElement(rosette, b)
  return [
    frame,
    rosette,
    ...identity(b, { x: (w - 26) / 2, y: 6.4, w: 26, h: 7.4 }, { x: 7, y: 14.2, w: w - 14, h: 3.2, size: 5.8, align: 'center' }, { x: 7, y: 8, w: w - 14, h: 6, size: 8.5, align: 'center' }, 'primary-ink'),
    paint(photo('Portrait', (w - 27) / 2, 20.5, 27, 34.5, { shape: 'ellipse', border: 0.5 }), b, 'primary'),
    text('First name', 7, 56.6, w - 14, 8, '{{first_name}}', { weight: 700, size: 16, align: 'center', font: b.font }),
    text('Last name', 7, 63.6, w - 14, 5, '{{last_name}}', { size: 10, align: 'center', font: b.font }),
    text('Role', 7, 68.2, w - 14, 3.6, '{{role}}', { size: 7.2, align: 'center', color: SOFT_INK, font: b.font }),
    paint(shape('Rule above', 14, 72.6, w - 28, 0.3), b, 'primary'),
    paint(text('Category', 7, 73.5, w - 14, 4.4, '{{category}}', { weight: 700, size: 8.5, tracking: 120, align: 'center', font: b.font }), b, 'primary-ink'),
    paint(shape('Rule below', 14, 78.1, w - 28, 0.3), b, 'primary'),
    text('Expiry', 7, 78.8, w - 14, 3.2, 'EXP {{expires}}', { weight: 700, size: 6.4, align: 'center', layer: 'k', color: '#000000', font: b.font }),
  ]
}

function orbitLandscape(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  const x = 46
  const cw = w - x - 4
  return [
    // A large circle running off the left edge, with the portrait and category inside it.
    paint(shape('Orbit', -30, -18, 72, h + 36, { shape: 'ellipse' }), b, 'primary'),
    paint(shape('Orbit ring', -32.6, -20.6, 77.2, h + 41.2, { shape: 'ellipse', fill: null, stroke: '#000000', strokeW: 0.5 }), b, 'accent'),
    photo('Portrait', 5, 3.6, 28, 34, { shape: 'ellipse', border: 1.1, borderColor: '#ffffff' }),
    paint(text('Category', 3.2, 38.8, 31.6, 5, '{{category}}', { weight: 700, size: 8.5, tracking: 60, align: 'center', font: b.font }), b, 'on-primary'),
    paint(text('Expiry', 3.2, 44, 31.6, 3.8, 'EXP {{expires}}', { weight: 700, size: 6.6, align: 'center', font: b.font }), b, 'on-primary'),
    ...identity(b, { x: w - 4 - 26, y: 4, w: 26, h: 8 }, { x, y: 12.8, w: cw, h: 3.4, size: 6, align: 'right' }, { x, y: 5, w: cw, h: 6, size: 9, align: 'right' }, 'primary-ink'),
    text('First name', x, 20, cw, 8, '{{first_name}}', { weight: 700, size: 18, font: b.font }),
    text('Last name', x, 28, cw, 5.4, '{{last_name}}', { size: 11.5, font: b.font }),
    paint(shape('Accent rule', x, 35.2, 14, 0.7), b, 'accent'),
    text('Role', x, 37.4, cw, 4, '{{role}}', { size: 8, color: SOFT_INK, font: b.font }),
  ]
}

function visitorDayLandscape(card: CardSpec, b: BrandKit): Element[] {
  const { w, h } = cardSize(card)
  const x = 22
  const cw = w - x - 4
  return [
    shape('Visitor band', -B, -B, 18 + B, h + 2 * B, { fill: VISITOR }),
    text('Visitor', 9 - 23.5, h / 2 - 5, 47, 10, 'VISITOR', { weight: 700, size: 22, tracking: 120, align: 'center', rot: -90, color: '#ffffff', font: b.font }),
    ...identity(b, { x: w - 30, y: 3.6, w: 26, h: 7.6 }, { x, y: 4.6, w: cw - 28, h: 4, size: 6.5, align: 'left' }, { x, y: 4.2, w: cw, h: 5, size: 8, align: 'left' }, 'primary-ink'),
    text('Visitor name', x, 12.6, cw, 9, '{{visitor_name}}', { weight: 700, size: 19, font: b.font }),
    text('Visitor organisation', x, 22.2, cw, 5, '{{company}}', { size: 10, font: b.font }),
    text('Host', x, 28.6, cw, 4.6, 'Visiting: {{host}}', { size: 8.5, color: '#2b313a', font: b.font }),
    shape('Validity box', x, 35.2, cw, 8.6, { fill: null, stroke: VISITOR, strokeW: 0.5, radius: 1.2 }),
    text('Valid date', x + 1.6, 36.9, cw - 22, 5.2, 'VALID {{valid_date}} ONLY', { weight: 700, size: 10, color: VISITOR, font: b.font }),
    text('Pass number', w - 4 - 19.5, 37.4, 18, 4.4, '{{badge_no}}', { font: 'plex-mono', size: 8, align: 'right', layer: 'k', color: '#000000' }),
    text('Escort notice', x, 45.6, cw, 4.2, 'ESCORT REQUIRED AT ALL TIMES', { weight: 700, size: 7.5, tracking: 60, color: VISITOR, font: b.font }),
  ]
}

function visitorPhotoPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w } = cardSize(card)
  const org = text('Organisation', 4, 3.4, w - 8, 3.6, b.org, { weight: 600, size: 6.5, align: 'center', color: '#ffffff', font: b.font, tracking: 30 })
  org.role = 'org'
  return [
    shape('Visitor band', -B, -B, w + 2 * B, 19 + B, { fill: VISITOR }),
    org,
    text('Visitor', 4, 8.2, w - 8, 9, 'VISITOR', { weight: 700, size: 21, tracking: 120, align: 'center', color: '#ffffff', font: b.font }),
    photo('Portrait', (w - 26) / 2, 22, 26, 32.5),
    text('Visitor name', 4, 56, w - 8, 7, '{{visitor_name}}', { weight: 700, size: 15, align: 'center', font: b.font }),
    text('Visitor organisation', 4, 62.8, w - 8, 4.5, '{{company}}', { size: 9, align: 'center', font: b.font }),
    text('Host', 4, 67.8, w - 8, 4, 'Visiting: {{host}}', { size: 7.5, align: 'center', color: '#2b313a', font: b.font }),
    shape('Validity box', 4, 73, w - 8, 9.2, { fill: null, stroke: VISITOR, strokeW: 0.5, radius: 1.2 }),
    text('Valid dates', 5, 74.2, w - 10, 3.8, 'VALID {{valid_from}} to {{valid_to}}', { weight: 700, size: 7.5, align: 'center', color: VISITOR, font: b.font }),
    text('Escort notice', 5, 78, w - 10, 3.4, 'ESCORT REQUIRED', { weight: 700, size: 6.5, tracking: 60, align: 'center', color: VISITOR, font: b.font }),
  ]
}

function visitorNumberedPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w } = cardSize(card)
  return [
    shape('Visitor band', -B, -B, w + 2 * B, 23 + B, { fill: VISITOR }),
    text('Visitor', 4, 8.9, w - 8, 10, 'VISITOR', { weight: 700, size: 22, tracking: 120, align: 'center', color: '#ffffff', font: b.font }),
    text('Pass number', 4, 28, w - 8, 17, '{{badge_no}}', { font: 'plex-mono', weight: 700, size: 34, align: 'center', color: INK }),
    text('Escort notice', 4, 48.5, w - 8, 11, 'ESCORT REQUIRED\nAT ALL TIMES', { weight: 700, size: 10, align: 'center', color: VISITOR, font: b.font }),
    ...identity(b, { x: (w - 32) / 2, y: 62.5, w: 32, h: 9 }, { x: 4, y: 72.2, w: w - 8, h: 3.6, size: 6.5, align: 'center' }, { x: 4, y: 65, w: w - 8, h: 6, size: 9, align: 'center' }, 'primary-ink'),
    text('Return notice', 4, 78.4, w - 8, 3.6, 'Hand this pass back at reception before you leave', { size: 6.2, align: 'center', color: '#2b313a', font: b.font }),
  ]
}

function temporaryPortrait(card: CardSpec, b: BrandKit): Element[] {
  const { w } = cardSize(card)
  const on = readableOn(TEMPORARY)
  const org = text('Organisation', 4, 3.4, w - 8, 3.6, b.org, { weight: 600, size: 6.5, align: 'center', color: on, font: b.font, tracking: 30 })
  org.role = 'org'
  return [
    shape('Temporary band', -B, -B, w + 2 * B, 19 + B, { fill: TEMPORARY }),
    org,
    text('Temporary', 4, 8.6, w - 8, 8, 'TEMPORARY', { weight: 700, size: 16, tracking: 100, align: 'center', color: on, font: b.font }),
    text('First name', 4, 25, w - 8, 10, '{{first_name}}', { weight: 700, size: 21, align: 'center', font: b.font }),
    text('Last name', 4, 35, w - 8, 6, '{{last_name}}', { size: 12.5, align: 'center', font: b.font }),
    shape('Validity box', 4, 45.5, w - 8, 11, { fill: null, stroke: INK, strokeW: 0.5, radius: 1.2 }),
    text('Valid date', 5, 47.1, w - 10, 4.2, 'VALID {{valid_date}} ONLY', { weight: 700, size: 8.5, align: 'center', font: b.font }),
    text('Valid note', 5, 51.6, w - 10, 3.4, 'Replaces a staff badge for one day', { size: 6.2, align: 'center', color: SOFT_INK, font: b.font }),
    text('Issued by', 4, 60, w - 8, 4, 'Issued by {{issued_by}}', { size: 8, align: 'center', color: '#2b313a', font: b.font }),
    text('Pass number', 4, 66, w - 8, 5, '{{badge_no}}', { font: 'plex-mono', size: 10, align: 'center', layer: 'k', color: '#000000' }),
    text('Return notice', 4, 78.4, w - 8, 3.6, 'Hand this pass back at the end of the day', { size: 6.2, align: 'center', color: '#2b313a', font: b.font }),
  ]
}

function staffBack(card: CardSpec, b: BrandKit, extra?: string): Element[] {
  const { w, h } = cardSize(card)
  const portrait = card.orientation === 'portrait'
  const qr = portrait ? 20 : 18
  return [
    text(
      'Return instructions',
      5,
      portrait ? 24 : 20,
      portrait ? w - 10 : w - qr - 14,
      14,
      'This card is the property of the issuer.\nIf found, please drop it in any post box\nor hand it to a member of staff.',
      { size: 6.5, shrink: false, color: '#2b313a', font: b.font },
    ),
    ...(extra ? [text('Sponsor', 5, portrait ? 14 : 10, w - 10, 4.5, extra, { size: 7.5, weight: 600, layer: 'k', color: '#000000', font: b.font })] : []),
    barcodeEl('Serial QR code', portrait ? (w - qr) / 2 : w - qr - 5, portrait ? 44 : 20, qr, qr),
    text('Serial', 5, h - 9, w - 10, 4, '{{card_id}}', { font: 'plex-mono', size: 7, align: portrait ? 'center' : 'left', layer: 'k', color: '#000000' }),
  ]
}

function passBack(card: CardSpec, b: BrandKit, lines: string): Element[] {
  const { w, h } = cardSize(card)
  const portrait = card.orientation === 'portrait'
  const logo = imageEl('Logo', (w - 30) / 2, 6, 30, portrait ? 10 : 8, { asset: b.logo ?? '', hidden: !b.logo })
  logo.role = 'logo'
  return [
    logo,
    text('Conditions', 5, portrait ? 22 : 17, w - 10, portrait ? 30 : 22, lines, { size: portrait ? 7.5 : 7.2, shrink: false, color: '#2b313a', font: b.font }),
    text('Pass number', 5, h - 9, w - 10, 4, '{{badge_no}}', { font: 'plex-mono', size: 7, align: 'center', layer: 'k', color: '#000000' }),
  ]
}

const VISITOR_CONDITIONS = 'Wear this pass where it can be seen.\nStay with your host.\nHand the pass back at reception when you leave.\nIf found, please return it to reception.'
const TEMP_CONDITIONS = 'Issued for one day in place of a staff badge.\nHand it back at the end of the day.\nIf found, please return it to reception.'

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Where a layout keeps room for security features, so that adding one never lands it on a name
 * or outside the safe area. Every staff layout has its own; passes fall back to `defaultSlots`.
 */
export interface Slots {
  /** Centre of a hologram patch. It overlaps a corner of the portrait, which protects the photo. */
  holo: { x: number; y: number }
  /** The small faded second photo. */
  ghost: Box
  /** Text items cut short so that a long name stops before the ghost photo. */
  narrow?: { names: string[]; w: number }
  /** One line of microtext. */
  micro: { x: number; y: number; w: number }
  /** The word printed in ultraviolet ink (its box is 12 mm high). */
  uv: { x: number; y: number; w: number }
  /** Fine-line artwork in a second ultraviolet ink. */
  uvArt: Box
  /** Fine-line rosette behind the details. */
  guilloche: Box
  /** Colour blend behind the details. */
  rainbow: Box & { radius?: number }
  /** Background print sits directly above the item of this name; without it, at the very back. */
  above?: string
  /** A secret dot, and where to tell a checker to look for it. */
  mark: { x: number; y: number; where: string }
}

const full = (w: number, h: number): Box => ({ x: -B, y: -B, w: w + 2 * B, h: h + 2 * B })

/** Places that suit the Classic layout, used for any design without slots of its own. */
export function defaultSlots(card: CardSpec): Slots {
  const { w, h } = cardSize(card)
  if (card.orientation === 'portrait')
    return {
      holo: { x: w - 10.5, y: 50 },
      ghost: { x: 3.2, y: 46.4, w: 8.2, h: 10.6 },
      micro: { x: 3.2, y: 17.7, w: w - 6.4 },
      uv: { x: 4, y: 30, w: w - 8 },
      uvArt: { x: 6, y: 22, w: w - 12, h: w - 12 },
      guilloche: { x: 2, y: 17, w: w - 4, h: 58 },
      rainbow: { x: -B, y: 17, w: w + 2 * B, h: 59 },
      mark: { x: (w - 30) / 2 + 0.6, y: 58.1, where: 'just under the lower left corner of the portrait' },
    }
  return {
    holo: { x: 31, y: 41 },
    ghost: { x: w - 15.2, y: 17.5, w: 11, h: 14 },
    narrow: { names: ['First name', 'Last name', 'Role'], w: w - 15.2 - 1.2 - 36 },
    micro: { x: 5, y: 13.6, w: w - 10 },
    uv: { x: 36, y: 19, w: w - 40 },
    uvArt: { x: 5, y: 18.8, w: 27.75, h: 27.75 },
    guilloche: { x: 34, y: 14.5, w: w - 37, h: 26.5 },
    rainbow: { x: -B, y: 13, w: w + 2 * B, h: h - 13 + B },
    mark: { x: 5.6, y: 50.3, where: 'just under the lower left corner of the portrait' },
  }
}

const SLOTS: Record<string, (card: CardSpec) => Slots> = {
  sideband: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 42.8, y: 52.6 },
      ghost: { x: w - 13.4, y: 63.2, w: 10, h: 12.6 },
      narrow: { names: ['First name', 'Last name', 'Role'], w: w - 13.4 - 1.2 - 16 },
      micro: { x: 16, y: 17.9, w: w - 20 },
      uv: { x: 16, y: 33, w: w - 20 },
      uvArt: { x: 18, y: 24.75, w: 30, h: 30 },
      guilloche: { x: 13.5, y: 17.5, w: w - 15.5, h: 46 },
      rainbow: full(w, h),
      mark: { x: 16.6, y: 60.5, where: 'just under the lower left corner of the portrait' },
    }
  },
  clean: (card) => {
    const { w } = cardSize(card)
    return {
      holo: { x: w - 10.8, y: 52.2 },
      ghost: { x: 3.2, y: 48.6, w: 8.2, h: 10.6 },
      micro: { x: 3.2, y: 19, w: w - 6.4 },
      uv: { x: 4, y: 32, w: w - 8 },
      uvArt: { x: 6, y: 24, w: w - 12, h: w - 12 },
      guilloche: { x: 2, y: 19.2, w: w - 4, h: 56.6 },
      rainbow: { x: -B, y: 18.5, w: w + 2 * B, h: 57.8 },
      mark: { x: (w - 30) / 2 + 0.6, y: 59.75, where: 'just under the lower left corner of the portrait' },
    }
  },
  split: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 29.4, y: 31.5 },
      ghost: { x: w - 15.2, y: h - 17.7, w: 11, h: 14 },
      narrow: { names: ['Role'], w: w - 15.2 - 1.2 - 38 },
      micro: { x: 38, y: 18.3, w: w - 42 },
      uv: { x: 38, y: 21, w: w - 42 },
      uvArt: { x: 4, y: 8.6, w: 26, h: 26 },
      guilloche: { x: 36, y: 17, w: w - 38, h: 33 },
      rainbow: full(w, h),
      mark: { x: 52.8, y: 35.4, where: 'just past the right end of the short coloured rule under the name' },
    }
  },
  arc: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 42.4, y: 46 },
      ghost: { x: 3.2, y: 43.6, w: 8.8, h: 11.4 },
      micro: { x: 9, y: 81.8, w: w - 18 },
      uv: { x: 4, y: 29, w: w - 8 },
      uvArt: { x: 6, y: 14.6, w: w - 12, h: w - 12 },
      guilloche: { x: 4, y: 13.6, w: w - 8, h: 44 },
      rainbow: full(w, h),
      mark: { x: 7.6, y: h - 7.9, where: 'level with the middle of the category pill, just to its left' },
    }
  },
  slant: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 30, y: 55.6 },
      ghost: { x: w - 13.6, y: 64.2, w: 10, h: 12.6 },
      narrow: { names: ['First name', 'Last name'], w: w - 13.6 - 1.2 - 4 },
      micro: { x: 4, y: 77.95, w: w - 8 },
      uv: { x: 4, y: 39, w: w - 8 },
      uvArt: { x: 4, y: 31, w: 28, h: 28 },
      guilloche: { x: 2, y: 24, w: 40, h: 42 },
      rainbow: full(w, h),
      mark: { x: 4.6, y: 63.05, where: 'just under the lower left corner of the portrait' },
    }
  },
  panel: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 39.6, y: 45.4 },
      ghost: { x: 5.6, y: 41.6, w: 8, h: 10.4 },
      micro: { x: 8, y: 80.1, w: w - 16 },
      uv: { x: 4, y: 29, w: w - 8 },
      uvArt: { x: 6, y: 14, w: w - 12, h: w - 12 },
      guilloche: { x: 5.5, y: 39.5, w: w - 11, h: h - 45 },
      rainbow: { x: 4, y: 38, w: w - 8, h: h - 42, radius: 3 },
      above: 'Panel',
      mark: { x: (w + 12) / 2 + 0.8, y: 69.8, where: 'just past the right end of the short coloured rule under the name' },
    }
  },
  engraved: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 40.4, y: 48.4 },
      ghost: { x: 6.6, y: 44, w: 8, h: 10.4 },
      micro: { x: 14, y: 55.45, w: w - 28 },
      uv: { x: 7, y: 31, w: w - 14 },
      uvArt: { x: (w - 34) / 2, y: 21, w: 34, h: 34 },
      guilloche: { x: (w - 46) / 2, y: 15, w: 46, h: 46 },
      rainbow: full(w, h),
      mark: { x: w - 13.2, y: 72.6, where: 'just past the right end of the rule above the category' },
    }
  },
  orbit: (card) => {
    const { w, h } = cardSize(card)
    return {
      holo: { x: 31.5, y: 31 },
      ghost: { x: w - 15.2, y: h - 17.7, w: 11, h: 14 },
      narrow: { names: ['Role'], w: w - 15.2 - 1.2 - 46 },
      micro: { x: 46, y: 18.3, w: w - 50 },
      uv: { x: 44, y: 21, w: w - 48 },
      uvArt: { x: 5, y: 6.6, w: 28, h: 28 },
      guilloche: { x: 44.5, y: 17, w: w - 47.5, h: 33 },
      rainbow: full(w, h),
      mark: { x: 60.8, y: 35.4, where: 'just past the right end of the short coloured rule under the name' },
    }
  },
}

/** The places a design's layout keeps for security features. */
export function slotsFor(templateId: string | undefined, card: CardSpec): Slots {
  return (templateId && SLOTS[templateId]?.(card)) || defaultSlots(card)
}

export interface Template {
  id: string
  label: string
  kind: BadgeKind
  /** `creative` layouts are listed apart from the plain ones. */
  style?: 'creative'
  /** Security features the layout itself supplies (their elements carry the feature id). */
  features?: string[]
  description: string
  orientations: CardSpec['orientation'][]
  /** Name given to a new design made from this template. */
  name: string
  fields: VariableField[]
  sides: 1 | 2
  front(card: CardSpec, b: BrandKit): Element[]
  back(card: CardSpec, b: BrandKit): Element[]
}

export const TEMPLATES: Template[] = [
  {
    id: 'classic',
    label: 'Classic',
    kind: 'staff',
    description: 'Brand colour band, large portrait, first name biggest, category and expiry along the bottom.',
    orientations: ['portrait', 'landscape'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: (c, b) => (c.orientation === 'portrait' ? classicPortrait(c, b, { band: 'primary', under: 'role' }) : classicLandscape(c, b, { band: 'primary', under: 'role' })),
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'sideband',
    label: 'Side band',
    kind: 'staff',
    description: 'Category runs up a coloured band on the left, so it can be read from across a room. Room for a wide logo.',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: sidebandPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'clean',
    label: 'Clean',
    kind: 'staff',
    description: 'White card with the logo on top and a thin accent line; colour is saved for the category band.',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: cleanPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'split',
    label: 'Split',
    kind: 'staff',
    description: 'Wide card: portrait on a block of brand colour, name and logo on white. Suits cards kept in a wallet or holder.',
    orientations: ['landscape'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: splitLandscape,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'arc',
    label: 'Arc',
    kind: 'staff',
    style: 'creative',
    description: 'A curved header with an oval portrait sitting across it, and the category in a pill at the foot.',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: arcPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'slant',
    label: 'Slant',
    kind: 'staff',
    style: 'creative',
    description: 'A sloping block of brand colour with an accent stripe, and the category running up the side of the portrait.',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: slantPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'panel',
    label: 'Panel',
    kind: 'staff',
    style: 'creative',
    description: 'A full-colour card that blends from one brand colour to the other, with the details on a white panel so they stay readable.',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: panelPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'engraved',
    label: 'Engraved',
    kind: 'staff',
    style: 'creative',
    description: 'A fine-line frame and rosette in the manner of a banknote, with an oval portrait. The line work is also a security feature (guilloche).',
    orientations: ['portrait'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    features: ['guilloche'],
    front: engravedPortrait,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'orbit',
    label: 'Orbit',
    kind: 'staff',
    style: 'creative',
    description: 'Wide card: a large circle of brand colour runs off one edge and holds an oval portrait, with the name on white.',
    orientations: ['landscape'],
    name: 'Staff badge',
    fields: DEFAULT_FIELDS,
    sides: 2,
    front: orbitLandscape,
    back: (c, b) => staffBack(c, b),
  },
  {
    id: 'contractor',
    label: 'Contractor',
    kind: 'contractor',
    description: 'Same shape as the staff badge in a different colour, with the employer under the name, a full expiry date and the sponsor on the back.',
    orientations: ['portrait', 'landscape'],
    name: 'Contractor badge',
    fields: CONTRACTOR_FIELDS,
    sides: 2,
    front: (c, b) => (c.orientation === 'portrait' ? classicPortrait(c, b, { band: CONTRACTOR, under: 'role', compact: true }) : classicLandscape(c, b, { band: CONTRACTOR, under: 'role', compact: true })),
    back: (c, b) => staffBack(c, b, 'Sponsor: {{sponsor}}'),
  },
  {
    id: 'visitor-day',
    label: 'Visitor, one day',
    kind: 'visitor',
    description: 'Printed at reception for each visit: name, host and the one date it is valid. Wide, with no photo, so it cannot pass for a staff badge.',
    orientations: ['landscape'],
    name: 'Visitor pass',
    fields: VISITOR_DAY_FIELDS,
    sides: 1,
    front: visitorDayLandscape,
    back: (c, b) => passBack(c, b, VISITOR_CONDITIONS),
  },
  {
    id: 'visitor-photo',
    label: 'Visitor, several days',
    kind: 'visitor',
    description: 'For a visitor who is on site for a week or two: photo, host and a from and to date.',
    orientations: ['portrait'],
    name: 'Visitor pass (multi-day)',
    fields: VISITOR_PHOTO_FIELDS,
    sides: 2,
    front: visitorPhotoPortrait,
    back: (c, b) => passBack(c, b, VISITOR_CONDITIONS),
  },
  {
    id: 'visitor-numbered',
    label: 'Visitor, reusable',
    kind: 'visitor',
    description: 'A numbered pass handed out and collected each day. No personal data on the card; the sign-in record links the number to the person.',
    orientations: ['portrait'],
    name: 'Visitor pass (reusable)',
    fields: NUMBERED_FIELDS,
    sides: 2,
    front: visitorNumberedPortrait,
    back: (c, b) => passBack(c, b, VISITOR_CONDITIONS),
  },
  {
    id: 'temporary',
    label: 'Temporary pass',
    kind: 'temporary',
    description: 'One-day replacement for a member of staff who has forgotten or lost a badge.',
    orientations: ['portrait'],
    name: 'Temporary pass',
    fields: TEMPORARY_FIELDS,
    sides: 2,
    front: temporaryPortrait,
    back: (c, b) => passBack(c, b, TEMP_CONDITIONS),
  },
]

export const template = (id: string | undefined) => TEMPLATES.find((t) => t.id === id)

export const KIND_LABEL: Record<BadgeKind, string> = { staff: 'Staff', contractor: 'Contractor', visitor: 'Visitor', temporary: 'Temporary' }

/** A new design from a template, styled with the brand kit. */
export function fromTemplate(id: string, brand: BrandKit = DEFAULT_BRAND, orientation?: CardSpec['orientation']): Design {
  const t = template(id) ?? TEMPLATES[0]
  const o = orientation && t.orientations.includes(orientation) ? orientation : t.orientations[0]
  const card: CardSpec = { size: 'CR80', orientation: o, material: 'pvc', sides: t.sides, slot: 'none' }
  const b = structuredClone(brand)
  return {
    schema: 1,
    name: t.name,
    kind: t.kind,
    template: t.id,
    brand: b,
    route: { kind: 'undecided' },
    quantity: 250,
    ownsPrinter: true,
    card,
    techs: [],
    features: [...(t.features ?? [])],
    sides: { front: t.front(card, b), back: t.back(card, b) },
    fields: structuredClone(t.fields),
    assets: {},
    swatches: [
      { name: 'Primary', hex: b.primary, pantone: b.pantone?.primary },
      { name: 'Secondary', hex: b.secondary, pantone: b.pantone?.secondary },
      { name: 'Accent', hex: b.accent, pantone: b.pantone?.accent },
    ],
    notes: '',
  }
}

export function defaultDesign(orientation: CardSpec['orientation'] = 'portrait'): Design {
  return fromTemplate('classic', DEFAULT_BRAND, orientation)
}

/**
 * Rebuild the layout for the other orientation, keeping everything else about the design. A
 * template that only exists one way round is swapped for one of the same kind that fits.
 */
export function reorient(design: Design, orientation: CardSpec['orientation']): Design {
  const kind = design.kind ?? 'staff'
  const current = template(design.template)
  const t = current?.orientations.includes(orientation) ? current : (TEMPLATES.find((x) => x.kind === kind && x.orientations.includes(orientation)) ?? TEMPLATES[0])
  const brand = design.brand ?? { ...DEFAULT_BRAND, primary: design.swatches[0]?.hex ?? DEFAULT_BRAND.primary }
  const card: CardSpec = { ...design.card, orientation }
  return {
    ...design,
    template: t.id,
    kind: t.kind,
    brand,
    card,
    fields: t === current ? design.fields : structuredClone(t.fields),
    sides: { front: t.front(card, brand), back: t.back(card, brand) },
  }
}

export type GeneratorKind = 'guilloche' | 'microtext' | 'uv' | 'ghost' | 'rainbow' | 'pattern' | 'hologram' | 'barcode' | 'repeat' | 'mark'

/**
 * A first placement for a feature the tool can draw, in the places the layout keeps for it.
 * Returned elements carry the feature id in their name so they can be found and removed if the
 * feature is deselected. A hologram is 13 mm square, centred on its slot.
 */
export function featureElements(kind: GeneratorKind, featureName: string, card: CardSpec, featureId?: string, s: Slots = defaultSlots(card)): { side: SideId; el: Element; toBack?: boolean }[] {
  const { w } = cardSize(card)
  const portrait = card.orientation === 'portrait'
  switch (kind) {
    case 'guilloche':
      return [{ side: 'front', toBack: true, el: { ...guillocheEl(featureName, s.guilloche.x, s.guilloche.y, s.guilloche.w, s.guilloche.h, { style: 'rosette', opacity: 0.55 }), tint: 'primary-soft', tint2: 'secondary-soft' } }]
    case 'microtext':
      return [{ side: 'front', el: microtextEl(featureName, s.micro.x, s.micro.y, s.micro.w, 0.7, { style: 'line' }) }]
    case 'uv':
      if (featureId === 'uv-multicolour') {
        // Two inks that glow different colours: a word in one, a fine-line rosette in another.
        return [
          { side: 'front', el: { ...guillocheEl(`${featureName}: rosette`, s.uvArt.x, s.uvArt.y, s.uvArt.w, s.uvArt.h, { style: 'rosette', strokeW: 0.12, color: '#000000', color2: '#000000' }), layer: 'uv', uvInk: 'UV-Green' } },
          { side: 'front', el: { ...text(`${featureName}: word`, s.uv.x, s.uv.y, s.uv.w, 12, 'VALID', { weight: 700, size: 26, align: 'center', tracking: 80, color: '#000000' }), layer: 'uv', uvInk: 'UV-Red' } },
        ]
      }
      return [{ side: 'front', el: { ...text(featureName, s.uv.x, s.uv.y, s.uv.w, 12, 'VALID', { weight: 700, size: 26, align: 'center', tracking: 80, color: '#000000' }), layer: 'uv', uvInk: 'UV-Blue' } }]
    case 'ghost':
      return [{ side: 'front', el: photo(featureName, s.ghost.x, s.ghost.y, s.ghost.w, s.ghost.h, { ghost: true, shape: 'rect' }) }]
    case 'rainbow':
      return [{ side: 'front', toBack: true, el: { ...shape(featureName, s.rainbow.x, s.rainbow.y, s.rainbow.w, s.rainbow.h, { fill: '#dfeaf7', fill2: '#f7e6df', radius: s.rainbow.radius ?? 0 }), tint: 'primary-pale', tint2: 'secondary-pale' } }]
    case 'pattern':
      return [{ side: 'back', toBack: true, el: patternEl(featureName, 4, 4, w - 8, 14) }]
    case 'hologram':
      return [{ side: 'front', el: hologramEl(featureName, s.holo.x - 6.5, s.holo.y - 6.5, 13, 13) }]
    case 'barcode':
      return [{ side: 'back', el: barcodeEl(featureName, portrait ? (w - 22) / 2 : 6, portrait ? 60 : 30, 22, 22, { value: 'https://example.org/verify/{{card_id}}' }) }]
    case 'repeat':
      // The holder's name and the expiry date again, on the back: change one side and they no longer agree.
      return [
        { side: 'back', el: text('Name, repeated', 5, portrait ? 66.4 : 35.4, portrait ? w - 10 : w - 37, 4.4, '{{first_name}} {{last_name}}', { size: 9, weight: 600, align: portrait ? 'center' : 'left', layer: 'k', color: '#000000' }) },
        { side: 'back', el: text('Expiry, repeated', 5, portrait ? 71 : 40, portrait ? w - 10 : w - 37, 3.6, 'EXP {{expires}}', { size: 7, align: portrait ? 'center' : 'left', layer: 'k', color: '#000000' }) },
      ]
    case 'mark':
      return [{ side: 'front', el: markEl('Secret mark', s.mark.x, s.mark.y, { note: `Find the small dot ${s.mark.where}. It looks like a printing flaw and is there on purpose.` }) }]
  }
}
