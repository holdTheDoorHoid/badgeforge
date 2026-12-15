// The brand kit: the handful of answers a brand guide gives (name, logo, colours, typeface).
// Templates are built from it, and elements that carry a `tint` or a `role` follow it when it
// changes, so a design can be restyled without being rebuilt.

import { contrast, mix, readableOn } from '../render/colour'
import type { BrandKit, Design, Element, Tint } from './types'

export const DEFAULT_BRAND: BrandKit = {
  org: 'YOUR ORGANISATION',
  primary: '#1f4e8c',
  secondary: '#0f2a4d',
  accent: '#e0a526',
  font: 'atkinson',
}

export function tintHex(brand: BrandKit, tint: Tint): string {
  switch (tint) {
    case 'primary':
      return brand.primary
    case 'secondary':
      return brand.secondary
    case 'accent':
      return brand.accent
    case 'on-primary':
      return readableOn(brand.primary)
    case 'on-secondary':
      return readableOn(brand.secondary)
    case 'on-accent':
      return readableOn(brand.accent)
    // Soft tints are for fine-line patterns; pale tints for backgrounds that text sits on.
    case 'primary-soft':
      return mix(brand.primary, '#ffffff', 0.5)
    case 'secondary-soft':
      return mix(brand.secondary === brand.primary ? brand.accent : brand.secondary, '#ffffff', 0.5)
    case 'primary-pale':
      return mix(brand.primary, '#ffffff', 0.86)
    case 'secondary-pale':
      return mix(brand.accent, '#ffffff', 0.86)
    case 'primary-ink':
      return [brand.primary, brand.secondary].find((c) => contrast(c, '#ffffff') >= 4.5) ?? '#1b1f24'
  }
}

/** Set an element's colours from its tints. Elements without tints are left alone. */
export function tintElement(el: Element, brand: BrandKit): void {
  if (el.tint) {
    const c = tintHex(brand, el.tint)
    if (el.type === 'shape') {
      if (el.fill) el.fill = c
      else if (el.stroke) el.stroke = c
    } else if (el.type === 'text' || el.type === 'barcode' || el.type === 'guilloche' || el.type === 'microtext' || el.type === 'pattern' || el.type === 'mark') el.color = c
    else if (el.type === 'photo') el.borderColor = c
  }
  if (el.tint2) {
    const c = tintHex(brand, el.tint2)
    if (el.type === 'shape') el.fill2 = c
    else if (el.type === 'guilloche') el.color2 = c
  }
}

/**
 * Make the design follow its brand kit: colours, organisation name, typeface and the logo.
 * `logoChanged` says the logo was added or removed, which moves the organisation name between
 * its two positions. `fontWas` is the brand typeface before a change: text still set in it
 * follows to the new one, and text given another face by hand (a fixed-width number, say) stays.
 */
export function applyBrand(design: Design, opts: { logoChanged?: boolean; fontWas?: string } = {}): void {
  const brand = design.brand
  if (!brand) return
  for (const side of ['front', 'back'] as const) {
    for (const el of design.sides[side]) {
      tintElement(el, brand)
      if (opts.fontWas && opts.fontWas !== brand.font && el.type === 'text' && el.font === opts.fontWas) el.font = brand.font
      if (el.role === 'org' && el.type === 'text') {
        el.text = brand.org
        el.font = brand.font
      }
      if (el.role === 'logo' && el.type === 'image') {
        el.asset = brand.logo ?? ''
        el.hidden = !brand.logo
      }
      if (opts.logoChanged && el.alt && el.role === 'org' && el.type === 'text') {
        const here = { x: el.x, y: el.y, w: el.w, h: el.h, size: el.size, align: el.align }
        el.x = el.alt.x
        el.y = el.alt.y
        el.w = el.alt.w
        el.h = el.alt.h
        if (el.alt.size) el.size = el.alt.size
        if (el.alt.align) el.align = el.alt.align
        el.alt = here
      }
    }
  }
  design.swatches = [
    { name: 'Primary', hex: brand.primary, pantone: brand.pantone?.primary },
    { name: 'Secondary', hex: brand.secondary, pantone: brand.pantone?.secondary },
    { name: 'Accent', hex: brand.accent, pantone: brand.pantone?.accent },
  ]
}

/**
 * Pick up to three distinct, reasonably saturated colours from an image's pixels, most common
 * first. Used to suggest brand colours from an uploaded logo. `data` is RGBA bytes.
 */
export function dominantColours(data: Uint8ClampedArray | number[], max = 3): string[] {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i + 3 < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 128) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const hi = Math.max(r, g, b)
    const lo = Math.min(r, g, b)
    // Skip near-white and near-black: they are backgrounds and text, not brand colours.
    if (lo > 232 || hi < 24) continue
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    // Saturated pixels count for more, so a coloured mark beats a grey strapline.
    const w = 1 + (3 * (hi - lo)) / 255
    bin.n += w
    bin.r += r * w
    bin.g += g * w
    bin.b += b * w
    bins.set(key, bin)
  }
  const ranked = [...bins.values()].sort((x, y) => y.n - x.n).map((v) => [v.r / v.n, v.g / v.n, v.b / v.n])
  const out: number[][] = []
  for (const c of ranked) {
    if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) > 70)) out.push(c)
    if (out.length === max) break
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0')
  return out.map((c) => `#${hex(c[0])}${hex(c[1])}${hex(c[2])}`)
}
