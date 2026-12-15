// Font handling. Text is always converted to outlines: the preview, the PDF and the PNG then
// match exactly, manufacturers get the "fonts converted to curves" they ask for, and microtext
// stays a true vector at any size.

import opentype from 'opentype.js'
import type { FontId } from '../model/types'
import type { Seg } from './path'

export interface FontInfo {
  id: FontId
  label: string
  /** Why you would pick it; shown in the font menu. */
  hint: string
  weights: (400 | 600 | 700)[]
}

export const FONTS: FontInfo[] = [
  { id: 'atkinson', label: 'Atkinson Hyperlegible', hint: 'Designed for maximum legibility; letters are hard to confuse', weights: [400, 700] },
  { id: 'inter', label: 'Inter', hint: 'Clean, neutral sans-serif', weights: [400, 600, 700] },
  { id: 'source-sans', label: 'Source Sans 3', hint: 'Slightly narrower; fits long names', weights: [400, 600, 700] },
  { id: 'public-sans', label: 'Public Sans', hint: 'Plain and sturdy; used on US government sites', weights: [400, 600, 700] },
  { id: 'plex-mono', label: 'IBM Plex Mono', hint: 'Fixed width, for numbers and codes', weights: [400, 600] },
]

export type FontKey = `${FontId}-${400 | 600 | 700}`

export class FontSet {
  private fonts = new Map<string, opentype.Font>()
  private glyphCache = new Map<string, { segs: Seg[]; adv: number }>()

  add(key: FontKey, data: ArrayBuffer) {
    this.fonts.set(key, opentype.parse(data))
  }

  has(key: FontKey) {
    return this.fonts.has(key)
  }

  get size() {
    return this.fonts.size
  }

  /** Nearest available weight, so a missing bold never breaks rendering. */
  get(id: FontId, weight: number): opentype.Font {
    const info = FONTS.find((f) => f.id === id) ?? FONTS[0]
    const order = [...info.weights].sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))
    for (const w of order) {
      const f = this.fonts.get(`${info.id}-${w}`)
      if (f) return f
    }
    const any = this.fonts.values().next().value
    if (!any) throw new Error('No fonts loaded')
    return any
  }

  /** Cap height as a fraction of the em, used to size microtext by letter height. */
  capHeight(id: FontId, weight: number): number {
    const f = this.get(id, weight)
    const cap = (f.tables.os2 as { sCapHeight?: number } | undefined)?.sCapHeight
    return cap ? cap / f.unitsPerEm : 0.7
  }

  /** Width of a line at `sizeMm` (the em size in millimetres). */
  measure(id: FontId, weight: number, text: string, sizeMm: number, tracking = 0): number {
    return this.get(id, weight).getAdvanceWidth(text, sizeMm, { kerning: true, tracking })
  }

  /** Outline of a line of text with its baseline starting at (x, y). */
  outline(id: FontId, weight: number, text: string, x: number, y: number, sizeMm: number, tracking = 0): Seg[] {
    const path = this.get(id, weight).getPath(text, x, y, sizeMm, { kerning: true, tracking })
    return commandsToSegs(path.commands)
  }

  /** Outline and advance of one character at em size 1, cached. Scaled by the caller. */
  glyph(id: FontId, weight: number, ch: string): { segs: Seg[]; adv: number } {
    const key = `${id}-${weight}-${ch}`
    let g = this.glyphCache.get(key)
    if (!g) {
      const f = this.get(id, weight)
      g = {
        segs: commandsToSegs(f.getPath(ch, 0, 0, 1, { kerning: false }).commands),
        adv: f.getAdvanceWidth(ch, 1, { kerning: false }),
      }
      this.glyphCache.set(key, g)
    }
    return g
  }
}

type Cmd = { type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number }

function commandsToSegs(cmds: Cmd[]): Seg[] {
  const out: Seg[] = []
  let cx = 0
  let cy = 0
  for (const c of cmds) {
    switch (c.type) {
      case 'M':
        out.push(['M', c.x!, c.y!])
        break
      case 'L':
        out.push(['L', c.x!, c.y!])
        break
      case 'C':
        out.push(['C', c.x1!, c.y1!, c.x2!, c.y2!, c.x!, c.y!])
        break
      case 'Q':
        out.push([
          'C',
          cx + (2 / 3) * (c.x1! - cx),
          cy + (2 / 3) * (c.y1! - cy),
          c.x! + (2 / 3) * (c.x1! - c.x!),
          c.y! + (2 / 3) * (c.y1! - c.y!),
          c.x!,
          c.y!,
        ])
        break
      case 'Z':
        out.push(['Z'])
        break
    }
    if (c.x !== undefined) {
      cx = c.x
      cy = c.y!
    }
  }
  return out
}

/** Font files to load, resolved by the bundler (browser) or from disk (tests). */
export const FONT_FILES: Record<FontKey, string> = {
  'atkinson-400': '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff',
  'atkinson-700': '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff',
  'inter-400': '@fontsource/inter/files/inter-latin-400-normal.woff',
  'inter-600': '@fontsource/inter/files/inter-latin-600-normal.woff',
  'inter-700': '@fontsource/inter/files/inter-latin-700-normal.woff',
  'source-sans-400': '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff',
  'source-sans-600': '@fontsource/source-sans-3/files/source-sans-3-latin-600-normal.woff',
  'source-sans-700': '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff',
  'public-sans-400': '@fontsource/public-sans/files/public-sans-latin-400-normal.woff',
  'public-sans-600': '@fontsource/public-sans/files/public-sans-latin-600-normal.woff',
  'public-sans-700': '@fontsource/public-sans/files/public-sans-latin-700-normal.woff',
  'plex-mono-400': '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff',
  'plex-mono-600': '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff',
} as Record<FontKey, string>
