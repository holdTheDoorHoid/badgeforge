// Starting designs and element factories. The defaults encode the layout guidance from the
// research notes: a large portrait, the name as the biggest text, role coded by colour AND
// word, an expiry date on the front, and nothing on the card that helps a finder misuse it.

import { cardSize } from './card'
import type {
  BarcodeEl,
  CardSpec,
  Design,
  Element,
  GuillocheEl,
  HologramEl,
  MicrotextEl,
  PatternEl,
  PhotoEl,
  ShapeEl,
  SideId,
  TextEl,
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

export const DEFAULT_FIELDS: VariableField[] = [
  { key: 'photo', label: 'Photo file name', sample: 'jordan-avery.jpg', kind: 'photo', required: true },
  { key: 'first_name', label: 'First name', sample: 'Jordan', kind: 'text', required: true },
  { key: 'last_name', label: 'Last name', sample: 'Avery', kind: 'text', required: true },
  { key: 'role', label: 'Role or department', sample: 'Facilities', kind: 'text', required: false },
  { key: 'category', label: 'Badge category', sample: 'EMPLOYEE', kind: 'text', required: true },
  { key: 'expires', label: 'Expiry (month and year)', sample: 'DEC 2029', kind: 'date', required: true },
  { key: 'card_id', label: 'Printed card serial', sample: 'BF-000123', kind: 'text', required: true },
]

/** Bleed used for full-bleed blocks in templates; matches the most common supplier request. */
const B = 3

function portraitFront(card: CardSpec, brand: string): Element[] {
  const { w, h } = cardSize(card)
  return [
    shape('Header band', -B, -B, w + 2 * B, 17 + B, { fill: brand }),
    text('Organisation', 5, 8.6, w - 10, 6, 'YOUR ORGANISATION', { weight: 700, size: 9, color: '#ffffff', align: 'center', tracking: 40 }),
    photo('Portrait', (w - 30) / 2, 19.5, 30, 38),
    text('First name', 4, 59, w - 8, 8, '{{first_name}}', { weight: 700, size: 17, align: 'center' }),
    text('Last name', 4, 66.4, w - 8, 5, '{{last_name}}', { size: 10.5, align: 'center' }),
    text('Role', 4, 71.2, w - 8, 3.6, '{{role}}', { size: 7.5, align: 'center', color: '#4a5563' }),
    shape('Category band', -B, h - 10, w + 2 * B, 10 + B, { fill: brand }),
    text('Category', 4, h - 9.2, w - 26, 5, '{{category}}', { weight: 700, size: 10, color: '#ffffff', tracking: 60 }),
    text('Expiry', w - 24, h - 9.2, 20, 5, 'EXP {{expires}}', { weight: 700, size: 7, color: '#ffffff', align: 'right' }),
  ]
}

function landscapeFront(card: CardSpec, brand: string): Element[] {
  const { w, h } = cardSize(card)
  return [
    shape('Header band', -B, -B, w + 2 * B, 11 + B, { fill: brand }),
    text('Organisation', 5, 2.8, w - 10, 6, 'YOUR ORGANISATION', { weight: 700, size: 9, color: '#ffffff', tracking: 40 }),
    photo('Portrait', 5, 14, 27.75, 34),
    text('First name', 36, 16, w - 40, 8, '{{first_name}}', { weight: 700, size: 17 }),
    text('Last name', 36, 23.6, w - 40, 5, '{{last_name}}', { size: 10.5 }),
    text('Role', 36, 28.6, w - 40, 3.6, '{{role}}', { size: 7.5, color: '#4a5563' }),
    shape('Category band', 36, h - 12.5, w - 36 + B, 7, { fill: brand }),
    text('Category', 38, h - 11.6, 26, 5, '{{category}}', { weight: 700, size: 10, color: '#ffffff', tracking: 60 }),
    text('Expiry', w - 24, h - 11.3, 20, 5, 'EXP {{expires}}', { weight: 700, size: 7, color: '#ffffff', align: 'right' }),
  ]
}

function back(card: CardSpec): Element[] {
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
      { size: 6.5, shrink: false, color: '#2b313a' },
    ),
    barcodeEl('Serial QR code', portrait ? (w - qr) / 2 : w - qr - 5, portrait ? 44 : 20, qr, qr),
    text('Serial', 5, h - 9, w - 10, 4, '{{card_id}}', { font: 'plex-mono', size: 7, align: portrait ? 'center' : 'left', layer: 'k', color: '#000000' }),
  ]
}

export function defaultDesign(orientation: CardSpec['orientation'] = 'portrait'): Design {
  const card: CardSpec = { size: 'CR80', orientation, material: 'pvc', sides: 2, slot: 'none' }
  const brand = '#1f4e8c'
  return {
    schema: 1,
    name: 'Staff badge',
    route: { kind: 'undecided' },
    quantity: 250,
    ownsPrinter: true,
    card,
    techs: [],
    features: [],
    sides: {
      front: orientation === 'portrait' ? portraitFront(card, brand) : landscapeFront(card, brand),
      back: back(card),
    },
    fields: structuredClone(DEFAULT_FIELDS),
    assets: {},
    swatches: [{ name: 'Brand', hex: brand }],
    notes: '',
  }
}

/** Rebuild the layout for the other orientation, keeping everything else about the design. */
export function reorient(design: Design, orientation: CardSpec['orientation']): Design {
  const fresh = defaultDesign(orientation)
  const brand = design.swatches[0]?.hex ?? '#1f4e8c'
  const recolour = (els: Element[]) =>
    els.map((el) => (el.type === 'shape' && el.fill === '#1f4e8c' ? { ...el, fill: brand } : el))
  return {
    ...design,
    card: { ...design.card, orientation },
    sides: { front: recolour(fresh.sides.front), back: recolour(fresh.sides.back) },
  }
}

export type GeneratorKind = 'guilloche' | 'microtext' | 'uv' | 'ghost' | 'rainbow' | 'pattern' | 'hologram' | 'barcode'

/**
 * A sensible first placement for a feature the tool can draw. Returned elements carry the
 * feature id in their name so they can be found and removed if the feature is deselected.
 */
export function featureElements(kind: GeneratorKind, featureName: string, card: CardSpec, featureId?: string): { side: SideId; el: Element; toBack?: boolean }[] {
  const { w, h } = cardSize(card)
  const portrait = card.orientation === 'portrait'
  switch (kind) {
    case 'guilloche':
      return [
        { side: 'front', toBack: true, el: guillocheEl(featureName, portrait ? 2 : 34, portrait ? 17 : 12, portrait ? w - 4 : w - 37, portrait ? 58 : 30, { style: 'rosette', opacity: 0.55 }) },
      ]
    case 'microtext':
      return [
        { side: 'front', el: microtextEl(featureName, 3, portrait ? 74.5 : h - 4.6, w - 6, 0.7, { style: 'line' }) },
      ]
    case 'uv':
      if (featureId === 'uv-multicolour') {
        // Two inks that glow different colours: a word in one, a fine-line rosette in another.
        return [
          { side: 'front', el: { ...guillocheEl(`${featureName}: rosette`, portrait ? 6 : 30, portrait ? 22 : 13, portrait ? w - 12 : 28, portrait ? w - 12 : 28, { style: 'rosette', strokeW: 0.12, color: '#000000', color2: '#000000' }), layer: 'uv', uvInk: 'UV-Green' } },
          { side: 'front', el: { ...text(`${featureName}: word`, 4, portrait ? 37 : 22, w - 8, 12, 'VALID', { weight: 700, size: 26, align: 'center', tracking: 80, color: '#000000' }), layer: 'uv', uvInk: 'UV-Red' } },
        ]
      }
      return [
        { side: 'front', el: { ...text(featureName, 4, portrait ? 30 : 20, w - 8, 12, 'VALID', { weight: 700, size: 26, align: 'center', tracking: 80, color: '#000000' }), layer: 'uv', uvInk: 'UV-Blue' } },
      ]
    case 'ghost':
      return [
        { side: 'front', el: photo(featureName, portrait ? w - 14.5 : w - 19, portrait ? 59.8 : 14, portrait ? 11 : 13, portrait ? 14 : 16.5, { ghost: true, shape: 'rect' }) },
      ]
    case 'rainbow':
      return [
        { side: 'front', toBack: true, el: shape(featureName, -B, portrait ? 17 : 11, w + 2 * B, portrait ? 59 : 31, { fill: '#dfeaf7', fill2: '#f7e6df' }) },
      ]
    case 'pattern':
      return [
        { side: 'back', toBack: true, el: patternEl(featureName, 4, 4, w - 8, 14) },
      ]
    case 'hologram':
      return [
        { side: 'front', el: hologramEl(featureName, portrait ? w - 16 : w - 18, portrait ? 44 : 32, 13, 13) },
      ]
    case 'barcode':
      return [
        { side: 'back', el: barcodeEl(featureName, portrait ? (w - 22) / 2 : 6, portrait ? 60 : 30, 22, 22, { value: 'https://example.org/verify/{{card_id}}' }) },
      ]
  }
}
