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
  /** Font files as loaded, several per face (one per script). Parsed only when first needed. */
  private files = new Map<string, (ArrayBuffer | opentype.Font)[]>()
  private glyphCache = new Map<string, { segs: Seg[]; adv: number }>()

  /** Add a file for a face. The first file added is the main (Latin) one; later ones add scripts. */
  add(key: FontKey, data: ArrayBuffer) {
    const list = this.files.get(key)
    if (list) list.push(data)
    else this.files.set(key, [data])
  }

  has(key: FontKey) {
    return this.files.has(key)
  }

  get size() {
    let n = 0
    for (const l of this.files.values()) n += l.length
    return n
  }

  private parsed(key: string): opentype.Font[] {
    const list = this.files.get(key)
    if (!list) return []
    for (let i = 0; i < list.length; i++) if (list[i] instanceof ArrayBuffer) list[i] = opentype.parse(list[i] as ArrayBuffer)
    return list as opentype.Font[]
  }

  private nearest(id: FontId, weight: number): string | null {
    const info = FONTS.find((f) => f.id === id) ?? FONTS[0]
    const order = [...info.weights].sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))
    for (const w of order) if (this.files.has(`${info.id}-${w}`)) return `${info.id}-${w}`
    return null
  }

  /**
   * Every file that may supply a letter for this face, in order of preference: the face's own
   * files, then the fallback face, which covers Greek, Cyrillic and Vietnamese.
   */
  private chain(id: FontId, weight: number): opentype.Font[] {
    const own = this.nearest(id, weight)
    const out = own ? [...this.parsed(own)] : []
    if (id !== FALLBACK) {
      const fb = this.nearest(FALLBACK, weight)
      if (fb) out.push(...this.parsed(fb))
    }
    if (!out.length) {
      const any = this.files.keys().next().value
      if (any === undefined) throw new Error('No fonts loaded')
      out.push(...this.parsed(any))
    }
    return out
  }

  /** Nearest available weight, so a missing bold never breaks rendering. */
  get(id: FontId, weight: number): opentype.Font {
    return this.chain(id, weight)[0]
  }

  /** Split a line into stretches that one font file can draw. */
  private runs(id: FontId, weight: number, text: string): { font: opentype.Font; text: string }[] {
    const chain = this.chain(id, weight)
    const main = chain[0]
    const out: { font: opentype.Font; text: string }[] = []
    for (const ch of text) {
      let font = main
      const cp = ch.codePointAt(0)!
      if (cp >= 0x300 && cp <= 0x36f && out.length) font = out[out.length - 1].font
      else if (cp > 0x7e && main.charToGlyphIndex(ch) === 0) font = chain.find((f) => f.charToGlyphIndex(ch) !== 0) ?? main
      const last = out[out.length - 1]
      if (last && last.font === font) last.text += ch
      else out.push({ font, text: ch })
    }
    return out
  }

  /** Characters of `text` that no loaded file can draw (they would print as empty boxes). */
  missing(id: FontId, weight: number, text: string): string[] {
    const chain = this.chain(id, weight)
    const out = new Set<string>()
    for (const ch of text) {
      const cp = ch.codePointAt(0)!
      if (/\s/.test(ch) || cp < 32 || (cp >= 0x300 && cp <= 0x36f)) continue
      if (!chain.some((f) => f.charToGlyphIndex(ch) !== 0)) out.add(ch)
    }
    return [...out]
  }

  /** Cap height as a fraction of the em, used to size microtext by letter height. */
  capHeight(id: FontId, weight: number): number {
    const f = this.get(id, weight)
    const cap = (f.tables.os2 as { sCapHeight?: number } | undefined)?.sCapHeight
    return cap ? cap / f.unitsPerEm : 0.7
  }

  /** Width of a line at `sizeMm` (the em size in millimetres). */
  measure(id: FontId, weight: number, text: string, sizeMm: number, tracking = 0): number {
    let w = 0
    for (const r of this.runs(id, weight, text)) w += r.font.getAdvanceWidth(r.text, sizeMm, { kerning: true, tracking })
    return w
  }

  /** Outline of a line of text with its baseline starting at (x, y). */
  outline(id: FontId, weight: number, text: string, x: number, y: number, sizeMm: number, tracking = 0): Seg[] {
    const out: Seg[] = []
    for (const r of this.runs(id, weight, text)) {
      out.push(...commandsToSegs(r.font.getPath(r.text, x, y, sizeMm, { kerning: true, tracking }).commands))
      x += r.font.getAdvanceWidth(r.text, sizeMm, { kerning: true, tracking })
    }
    return out
  }

  /** Outline and advance of one character at em size 1, cached. Scaled by the caller. */
  glyph(id: FontId, weight: number, ch: string): { segs: Seg[]; adv: number } {
    const key = `${id}-${weight}-${ch}`
    let g = this.glyphCache.get(key)
    if (!g) {
      const f = this.runs(id, weight, ch)[0]?.font ?? this.get(id, weight)
      g = {
        segs: commandsToSegs(f.getPath(ch, 0, 0, 1, { kerning: false }).commands),
        adv: f.getAdvanceWidth(ch, 1, { kerning: false }),
      }
      this.glyphCache.set(key, g)
    }
    return g
  }
}

/** The face that lends its letters when the chosen typeface lacks one. */
const FALLBACK: FontId = 'inter'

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

/**
 * Font files to load, resolved by the bundler (browser) or from disk (tests). Each face has its
 * Latin file first, then the files that add accented Latin, Vietnamese, Greek and Cyrillic
 * letters where the typeface has them. Generated together with fonts.browser.ts.
 */
export const FONT_FILES: Record<FontKey, string[]> = {
  'atkinson-400': [
    '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff',
    '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-normal.woff',
  ],
  'atkinson-700': [
    '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff',
    '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-700-normal.woff',
  ],
  'inter-400': [
    '@fontsource/inter/files/inter-latin-400-normal.woff',
    '@fontsource/inter/files/inter-latin-ext-400-normal.woff',
    '@fontsource/inter/files/inter-vietnamese-400-normal.woff',
    '@fontsource/inter/files/inter-greek-400-normal.woff',
    '@fontsource/inter/files/inter-cyrillic-400-normal.woff',
  ],
  'inter-600': [
    '@fontsource/inter/files/inter-latin-600-normal.woff',
    '@fontsource/inter/files/inter-latin-ext-600-normal.woff',
    '@fontsource/inter/files/inter-vietnamese-600-normal.woff',
    '@fontsource/inter/files/inter-greek-600-normal.woff',
    '@fontsource/inter/files/inter-cyrillic-600-normal.woff',
  ],
  'inter-700': [
    '@fontsource/inter/files/inter-latin-700-normal.woff',
    '@fontsource/inter/files/inter-latin-ext-700-normal.woff',
    '@fontsource/inter/files/inter-vietnamese-700-normal.woff',
    '@fontsource/inter/files/inter-greek-700-normal.woff',
    '@fontsource/inter/files/inter-cyrillic-700-normal.woff',
  ],
  'source-sans-400': [
    '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-latin-ext-400-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-vietnamese-400-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-greek-400-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-cyrillic-400-normal.woff',
  ],
  'source-sans-600': [
    '@fontsource/source-sans-3/files/source-sans-3-latin-600-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-latin-ext-600-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-vietnamese-600-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-greek-600-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-cyrillic-600-normal.woff',
  ],
  'source-sans-700': [
    '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-latin-ext-700-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-vietnamese-700-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-greek-700-normal.woff',
    '@fontsource/source-sans-3/files/source-sans-3-cyrillic-700-normal.woff',
  ],
  'public-sans-400': [
    '@fontsource/public-sans/files/public-sans-latin-400-normal.woff',
    '@fontsource/public-sans/files/public-sans-latin-ext-400-normal.woff',
    '@fontsource/public-sans/files/public-sans-vietnamese-400-normal.woff',
  ],
  'public-sans-600': [
    '@fontsource/public-sans/files/public-sans-latin-600-normal.woff',
    '@fontsource/public-sans/files/public-sans-latin-ext-600-normal.woff',
    '@fontsource/public-sans/files/public-sans-vietnamese-600-normal.woff',
  ],
  'public-sans-700': [
    '@fontsource/public-sans/files/public-sans-latin-700-normal.woff',
    '@fontsource/public-sans/files/public-sans-latin-ext-700-normal.woff',
    '@fontsource/public-sans/files/public-sans-vietnamese-700-normal.woff',
  ],
  'plex-mono-400': [
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-400-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-400-normal.woff',
  ],
  'plex-mono-600': [
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-600-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-600-normal.woff',
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-600-normal.woff',
  ],
} as Record<FontKey, string[]>
