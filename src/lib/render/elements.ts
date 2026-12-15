// Turns design elements into drawing primitives in card coordinates.

import { cardSize, ptToMm, zones, techPhysical, CR80 } from '../model/card'
import type { Design, Element, HologramEl, PersonRecord, SideId, TextEl } from '../model/types'
import { barcode } from '../gen/barcode'
import { guilloche } from '../gen/guilloche'
import { hologramParts } from '../gen/hologram'
import { microtext } from '../gen/microtext'
import { pattern } from '../gen/pattern'
import type { FontSet } from './fonts'
import { ellipsePath, rectPath, rotate, transformSegs, translate, mul, type Mat, type Seg } from './path'
import type { ExportLayer, Prim } from './prims'

export interface PhotoSource {
  href: string
  w: number
  h: number
}

/** Find a photo by the name in the data file: case-insensitive, with or without extension. */
export function lookupPhoto(photos: Record<string, PhotoSource>, name: string): PhotoSource | undefined {
  const key = name.trim().toLowerCase().replace(/^.*[\\/]/, '')
  if (!key) return undefined
  return photos[key] ?? photos[key.replace(/\.\w+$/, '')] ?? Object.entries(photos).find(([k]) => k.replace(/\.\w+$/, '') === key)?.[1]
}

export interface RenderCtx {
  fonts: FontSet
  design: Design
  /** A real person's data. Without it the fields' sample values are shown. */
  record?: PersonRecord
  /** Looks up a person's photo by the value of the photo field. */
  photo?: (name: string) => PhotoSource | undefined
  /**
   * In a template proof, personal data goes on the separate Placeholder layer so a manufacturer
   * can switch it off. In a finished card it is printed on its real layer.
   */
  final?: boolean
  /**
   * Draw only part of the card: `shell` is what the factory prints, `onsite` is what is added
   * later on the organisation's own printer. Left out draws everything.
   */
  part?: 'shell' | 'onsite'
  /** Keep sample personal data on its real layer (for a black-panel image of the sample card). */
  trueLayers?: boolean
  /**
   * For files a supplier opens: a film over the whole card is drawn as an outline, so the tint
   * that stands for it on screen does not hide the artwork underneath.
   */
  filmOutline?: boolean
}

export function exportLayer(el: Element): ExportLayer {
  switch (el.layer) {
    case 'k':
      return 'Black-K'
    case 'uv':
      return el.uvInk ?? 'UV-Blue'
    case 'foil':
      return 'Hologram'
    case 'tech':
      return 'Technical'
    default:
      return 'Artwork'
  }
}

const FIELD = /\{\{\s*([\w-]+)\s*\}\}/g

const HAS_FIELD = /\{\{\s*[\w-]+\s*\}\}/

export function isVariable(el: Element): boolean {
  if (el.type === 'photo') return true
  if (el.type === 'text') return HAS_FIELD.test(el.text)
  if (el.type === 'barcode') return HAS_FIELD.test(el.value)
  return false
}

/**
 * True for anything added at the second stage when cards are made in two stages: whatever
 * changes per person, plus fixed items the designer has marked as added on site.
 */
export function addedOnSite(el: Element, design: Pick<Design, 'personalise'>): boolean {
  if (isVariable(el)) return true
  if (design.personalise !== 'onsite') return false
  return !!el.onsite || (el.type === 'hologram' && APPLIED_AFTER_PRINT.has(el.feature ?? ''))
}

/**
 * Features that go on top of a finished print: a sticker, a laminate patch, an overlay film.
 * On a card made in two stages they are applied on site, after the name and photo.
 */
export const APPLIED_AFTER_PRINT = new Set(['holographic-sticker', 'printer-watermark-overlay', 'clear-patch-laminate', 'stock-holographic-overlaminate', 'holographic-retransfer-film', 'custom-holographic-overlaminate'])

/** Field keys referenced by an element. */
export function fieldsUsed(el: Element): string[] {
  if (el.type === 'photo') return [el.field]
  const src = el.type === 'text' ? el.text : el.type === 'barcode' ? el.value : ''
  return [...src.matchAll(FIELD)].map((m) => m[1])
}

/** Every typeface a design draws with, so the files can be fetched before it is rendered. */
export function fontsUsed(d: Design): string[] {
  const out = new Set<string>()
  if (d.brand?.font) out.add(d.brand.font)
  for (const side of ['front', 'back'] as const) {
    for (const el of d.sides[side] ?? []) {
      const f = (el as { font?: unknown }).font
      if (typeof f === 'string' && f) out.add(f)
    }
  }
  return [...out]
}

export function fillTemplate(template: string, ctx: Pick<RenderCtx, 'design' | 'record'>): string {
  return template.replace(FIELD, (_, key: string) => {
    const v = ctx.record?.[key]
    if (v !== undefined && v !== '') return v
    if (ctx.record) return ''
    return ctx.design.fields.find((f) => f.key === key)?.sample ?? `{{${key}}}`
  })
}

export interface TextLayout {
  lines: { text: string; em: number; width: number; x: number; baseline: number }[]
  /** Smallest em actually used, in points; the checker compares it with the minimum size. */
  minPt: number
  overflow: boolean
}

/** Lay text out in the element box (local coordinates, before rotation). */
export function layoutText(el: TextEl, text: string, fonts: FontSet): TextLayout {
  const em0 = ptToMm(el.size)
  const cap = fonts.capHeight(el.font, el.weight)
  const src = el.upper ? text.toUpperCase() : text
  const measure = (s: string, em: number) => fonts.measure(el.font, el.weight, s, em, el.tracking)
  let rows: { text: string; em: number }[] = []
  for (const raw of src.split('\n')) {
    const w0 = measure(raw, em0)
    if (w0 <= el.w || !raw.trim()) {
      rows.push({ text: raw, em: em0 })
    } else if (el.shrink) {
      // Shrink to fit, but never below 60%: past that the checker should flag it instead.
      rows.push({ text: raw, em: em0 * Math.max(0.6, el.w / w0) })
    } else {
      let line = ''
      for (const word of raw.split(/\s+/)) {
        const tryLine = line ? line + ' ' + word : word
        if (line && measure(tryLine, em0) > el.w) {
          rows.push({ text: line, em: em0 })
          line = word
        } else line = tryLine
      }
      if (line) rows.push({ text: line, em: em0 })
    }
  }
  const lh = em0 * 1.2
  let overflow = false
  const lines = rows.map((r, i) => {
    const width = measure(r.text, r.em)
    if (width > el.w + 0.05) overflow = true
    const x = el.align === 'left' ? 0 : el.align === 'center' ? (el.w - width) / 2 : el.w - width
    return { text: r.text, em: r.em, width, x, baseline: i * lh + (lh + cap * r.em) / 2 }
  })
  if (lines.length * lh > el.h + 0.3) overflow = true
  return { lines, minPt: Math.min(...rows.map((r) => r.em)) / ptToMm(1), overflow }
}

/** Head-and-shoulders placeholder in a unit box, shown until a real photo is supplied. */
function silhouette(w: number, h: number): Seg[] {
  const cx = w / 2
  const head = Math.min(w, h) * 0.2
  const hy = h * 0.38
  const sw = w * 0.38
  const top = hy + head * 1.25
  return [
    ...ellipsePath(cx, hy, head, head * 1.15),
    ['M', cx - sw, h],
    ['C', cx - sw, top + head * 0.2, cx - sw * 0.55, top, cx, top],
    ['C', cx + sw * 0.55, top, cx + sw, top + head * 0.2, cx + sw, h],
    ['Z'],
  ]
}

const cache = new Map<string, Prim[]>()
const CACHE_MAX = 600

function localPrims(el: Element, ctx: RenderCtx, layer: ExportLayer): Prim[] {
  switch (el.type) {
    case 'text': {
      const lay = layoutText(el, fillTemplate(el.text, ctx), ctx.fonts)
      const segs: Seg[] = []
      for (const l of lay.lines) {
        if (l.text) segs.push(...ctx.fonts.outline(el.font, el.weight, l.text, l.x, l.baseline, l.em, el.tracking))
      }
      return segs.length ? [{ t: 'path', layer, segs, fill: el.color }] : []
    }
    case 'photo': {
      const clip =
        el.shape === 'ellipse'
          ? ellipsePath(el.w / 2, el.h / 2, el.w / 2, el.h / 2)
          : rectPath(0, 0, el.w, el.h, el.shape === 'rounded' ? Math.min(el.w, el.h) * 0.08 : 0)
      const out: Prim[] = []
      const name = ctx.record?.[el.field]
      const src = name ? ctx.photo?.(name) : undefined
      const opacity = el.ghost ? 0.3 : 1
      if (src) {
        // Cover the box; bias the crop towards the top, where faces are.
        const s = Math.max(el.w / src.w, el.h / src.h)
        const iw = src.w * s
        const ih = src.h * s
        const m: Mat = [iw, 0, 0, ih, (el.w - iw) / 2, (el.h - ih) * 0.25]
        out.push({ t: 'image', layer, href: src.href, m, clip, opacity, grey: el.ghost })
      } else {
        out.push({ t: 'path', layer, segs: clip, fill: '#dde1e7', opacity })
        out.push({ t: 'path', layer, segs: silhouette(el.w, el.h), fill: '#aab2bd', opacity, clip: el.shape === 'ellipse' ? clip : undefined })
      }
      if (el.border > 0 && !el.ghost) out.push({ t: 'path', layer, segs: clip, stroke: el.borderColor, strokeW: el.border })
      return out
    }
    case 'image': {
      const a = ctx.design.assets[el.asset]
      if (!a) return [{ t: 'path', layer: 'Technical', segs: rectPath(0, 0, el.w, el.h), stroke: '#e6007e', strokeW: 0.15, dash: [1, 1] }]
      const s = el.fit === 'cover' ? Math.max(el.w / a.w, el.h / a.h) : Math.min(el.w / a.w, el.h / a.h)
      const iw = a.w * s
      const ih = a.h * s
      return [{ t: 'image', layer, href: a.dataUrl, m: [iw, 0, 0, ih, (el.w - iw) / 2, (el.h - ih) / 2], clip: el.fit === 'cover' ? rectPath(0, 0, el.w, el.h) : undefined }]
    }
    case 'shape': {
      if (el.shape === 'line') {
        return [{ t: 'path', layer, segs: [['M', 0, el.h / 2], ['L', el.w, el.h / 2]], stroke: el.stroke ?? '#000000', strokeW: Math.max(0.05, el.strokeW) }]
      }
      const segs = el.shape === 'ellipse' ? ellipsePath(el.w / 2, el.h / 2, el.w / 2, el.h / 2) : rectPath(0, 0, el.w, el.h, el.radius)
      const out: Prim[] = []
      if (el.fill && el.fill2) out.push({ t: 'path', layer, segs, gradient: { from: el.fill, to: el.fill2, x0: 0, y0: 0, x1: el.w, y1: 0 } })
      else if (el.fill) out.push({ t: 'path', layer, segs, fill: el.fill })
      if (el.stroke && el.strokeW > 0) out.push({ t: 'path', layer, segs, stroke: el.stroke, strokeW: el.strokeW })
      return out
    }
    case 'barcode': {
      const b = barcode(el.symbology, fillTemplate(el.value, ctx), el.w, el.h)
      if (b.error) return [{ t: 'path', layer: 'Technical', segs: rectPath(0, 0, el.w, el.h), stroke: '#e6007e', strokeW: 0.15, dash: [1, 1] }]
      return [{ t: 'path', layer, segs: b.segs, fill: el.color }]
    }
    case 'guilloche': {
      const curves = guilloche({ style: el.style, w: el.w, h: el.h, curves: el.curves, waves: el.waves, depth: el.depth, twist: el.twist, seed: el.seed })
      const a: Seg[] = []
      const b: Seg[] = []
      curves.forEach((c, i) => (el.color2 && i % 2 ? b : a).push(...c))
      const out: Prim[] = [{ t: 'path', layer, segs: a, stroke: el.color, strokeW: el.strokeW }]
      if (b.length) out.push({ t: 'path', layer, segs: b, stroke: el.color2!, strokeW: el.strokeW })
      return out
    }
    case 'microtext': {
      const m = microtext(ctx.fonts, { text: el.text, heightMm: el.heightMm, style: el.style, w: el.w, h: el.h, deliberateError: el.deliberateError, errorAt: el.errorAt })
      return m.segs.length ? [{ t: 'path', layer, segs: m.segs, fill: el.color }] : []
    }
    case 'pattern': {
      const segs = pattern(ctx.fonts, { style: el.style, w: el.w, h: el.h, pitch: el.pitch, angle: el.angle, hidden: el.word })
      return segs.length ? [{ t: 'path', layer, segs, stroke: el.color, strokeW: el.strokeW }] : []
    }
    case 'hologram': {
      if (!el.art) {
        const segs = el.shape === 'ellipse' ? ellipsePath(el.w / 2, el.h / 2, el.w / 2, el.h / 2) : rectPath(0, 0, el.w, el.h, el.shape === 'full-face' ? CR80.radius : 0.6)
        return ctx.filmOutline && el.shape === 'full-face' ? [filmOutline(el)] : [{ t: 'path', layer: 'Hologram', segs, fill: '#b9c4d6' }]
      }
      return ctx.filmOutline && el.shape === 'full-face' ? [filmOutline(el), ...holoPrims(el, ctx).slice(1)] : holoPrims(el, ctx)
    }
    case 'mark': {
      if (el.style === 'letter') {
        const font = 'inter' as const
        const em = el.h / ctx.fonts.capHeight(font, 600)
        const segs = ctx.fonts.outline(font, 600, (el.char || 'X').slice(0, 1), 0, el.h, em)
        return segs.length ? [{ t: 'path', layer, segs, fill: el.color }] : []
      }
      // A dot is a speck of ink; a gap is a speck of card colour that breaks whatever it sits on.
      const segs = el.style === 'dot' ? ellipsePath(el.w / 2, el.h / 2, el.w / 2, el.h / 2) : rectPath(0, 0, el.w, el.h)
      return [{ t: 'path', layer, segs, fill: el.color }]
    }
  }
}

/**
 * A designed hologram: the foil outline on the Hologram layer (which marks the position, as for
 * an undesigned one) and each part of the artwork on its own layer, so the supplier receives
 * them as separate plates.
 */
/** A film over the whole card, as a line just inside its edge. */
const filmOutline = (el: HologramEl): Prim => ({ t: 'path', layer: 'Hologram', segs: rectPath(0.6, 0.6, el.w - 1.2, el.h - 1.2, Math.max(0, CR80.radius - 0.6)), stroke: '#b9c4d6', strokeW: 0.3, dash: [3, 1.5] })

export function holoPrims(el: HologramEl, ctx: Pick<RenderCtx, 'fonts' | 'design'>): Prim[] {
  const art = el.art!
  const parts = hologramParts(ctx.fonts, art, el.w, el.h, el.shape, ctx.design.brand?.font ?? 'inter')
  const out: Prim[] = [{ t: 'path', layer: 'Hologram', segs: parts.outline, fill: '#b9c4d6', opacity: art.finish === 'transparent' ? 0.55 : 1 }]
  const line = Math.max(0.03, Math.min(0.09, Math.min(el.w, el.h) / 220))
  if (parts.background.length) out.push({ t: 'path', layer: 'Holo-Background', segs: parts.background, stroke: '#2f9bd6', strokeW: line })
  if (parts.backgroundFill.length) out.push({ t: 'path', layer: 'Holo-Background', segs: parts.backgroundFill, fill: '#2f9bd6' })
  if (art.motif === 'logo') {
    const a = ctx.design.brand?.logo ? ctx.design.assets[ctx.design.brand.logo] : undefined
    if (a) {
      const b = parts.motifBox
      const s = Math.min(b.w / a.w, b.h / a.h)
      out.push({ t: 'image', layer: 'Holo-Image-A', href: a.dataUrl, m: [a.w * s, 0, 0, a.h * s, b.x + (b.w - a.w * s) / 2, b.y + (b.h - a.h * s) / 2], grey: true })
    }
  } else if (parts.motif.length) out.push({ t: 'path', layer: 'Holo-Image-A', segs: parts.motif, fill: '#d6308f', evenOdd: true })
  if (parts.flip.length) out.push({ t: 'path', layer: 'Holo-Image-B', segs: parts.flip, fill: '#2fb36a' })
  if (parts.ring.length) out.push({ t: 'path', layer: 'Holo-Microtext', segs: parts.ring, fill: '#6b4fd6' })
  return out
}

/** Primitives for one element, positioned and rotated on the card. */
export function elementPrims(el: Element, ctx: RenderCtx): Prim[] {
  if (el.hidden) return []
  const variable = isVariable(el)
  const later = variable || addedOnSite(el, ctx.design)
  const layer: ExportLayer = later && !ctx.final && !ctx.part && !ctx.trueLayers && el.layer !== 'uv' && el.type !== 'hologram' ? 'Placeholder' : exportLayer(el)

  // Position and rotation are applied after generation, so dragging does not regenerate.
  const { x, y, rot, ...shapeOnly } = el
  let key = JSON.stringify(shapeOnly) + '|' + layer + '|' + ctx.fonts.size
  if (variable) {
    const used = fieldsUsed(el)
    key += '|' + used.map((k) => ctx.record?.[k] ?? ctx.design.fields.find((f) => f.key === k)?.sample ?? '').join('\u0001')
    if (el.type === 'photo') key += '|' + (ctx.record ? (ctx.photo?.(ctx.record[el.field] ?? '')?.href.length ?? 0) : 'sample')
  }
  if (el.type === 'image') key += '|' + (ctx.design.assets[el.asset]?.dataUrl.length ?? 0)
  if (el.type === 'hologram' && el.art) key += '|' + (ctx.design.brand?.font ?? '') + '|' + (el.art.motif === 'logo' ? (ctx.design.assets[ctx.design.brand?.logo ?? '']?.dataUrl.length ?? 0) : '')
  let local = cache.get(key)
  if (!local) {
    local = localPrims(el, ctx, layer)
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
    cache.set(key, local)
  }

  const m = rot ? mul(rotate(rot, x + el.w / 2, y + el.h / 2), translate(x, y)) : translate(x, y)
  return local.map((p): Prim => {
    const opacity = (p.opacity ?? 1) * el.opacity
    if (p.t === 'image') return { ...p, m: mul(m, p.m), clip: p.clip && transformSegs(p.clip, m), opacity }
    const g = p.gradient
    let gradient = g
    if (g) {
      const a = [m[0] * g.x0 + m[2] * g.y0 + m[4], m[1] * g.x0 + m[3] * g.y0 + m[5]]
      const b = [m[0] * g.x1 + m[2] * g.y1 + m[4], m[1] * g.x1 + m[3] * g.y1 + m[5]]
      gradient = { ...g, x0: a[0], y0: a[1], x1: b[0], y1: b[1] }
    }
    return { ...p, segs: transformSegs(p.segs, m), clip: p.clip && transformSegs(p.clip, m), gradient, opacity }
  })
}

export function sidePrims(side: SideId, ctx: RenderCtx): Prim[] {
  const els = ctx.part ? ctx.design.sides[side].filter((el) => addedOnSite(el, ctx.design) === (ctx.part === 'onsite')) : ctx.design.sides[side]
  return els.flatMap((el) => elementPrims(el, ctx))
}

export interface FrameSpec {
  bleedMm: number
  safeMm: number
}

/**
 * Cut line, bleed, safe area and hardware keep-outs on the Technical layer. Included in the
 * manufacturer PDF (as a non-printing spot colour) and never in printer-ready images.
 */
export function technicalPrims(design: Design, side: SideId, frame: FrameSpec, lookup: Parameters<typeof techPhysical>[1]): Prim[] {
  const { w, h } = cardSize(design.card)
  const layer: ExportLayer = 'Technical'
  const out: Prim[] = [
    { t: 'path', layer, segs: rectPath(0, 0, w, h, CR80.radius), stroke: '#e6007e', strokeW: 0.1 },
    { t: 'path', layer, segs: rectPath(frame.safeMm, frame.safeMm, w - 2 * frame.safeMm, h - 2 * frame.safeMm, Math.max(0, CR80.radius - frame.safeMm)), stroke: '#e6007e', strokeW: 0.08, dash: [0.8, 0.8] },
  ]
  if (frame.bleedMm > 0) {
    out.push({ t: 'path', layer, segs: rectPath(-frame.bleedMm, -frame.bleedMm, w + 2 * frame.bleedMm, h + 2 * frame.bleedMm), stroke: '#e6007e', strokeW: 0.08, dash: [2, 1] })
  }
  for (const z of zones(design.card, techPhysical(design, lookup))) {
    if (z.side !== 'both' && z.side !== side) continue
    // A back-side view is mirrored left to right relative to the front.
    const x = side === 'back' && z.side === 'both' ? w - z.x - z.w : z.x
    out.push({ t: 'path', layer, segs: rectPath(x, z.y, z.w, z.h, z.kind === 'hole' ? Math.min(z.w, z.h) / 2 : 0.8), stroke: '#e6007e', strokeW: 0.12 })
  }
  return out
}
