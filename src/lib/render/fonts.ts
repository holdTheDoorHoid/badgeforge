// Font handling. Text is always converted to outlines: the preview, the PDF and the PNG then
// match exactly, manufacturers get the "fonts converted to curves" they ask for, and microtext
// stays a true vector at any size.

import opentype from 'opentype.js'
import typefaces from '../data/typefaces.json'
import type { FontId, Source } from '../model/types'
import { FONT_FILES, FONT_WEIGHTS } from './fonts.files'
import type { Seg } from './path'

export { FONT_FILES }

export type FontStyle = 'neutral' | 'humanist' | 'geometric' | 'condensed' | 'serif' | 'mono'

export interface FontInfo {
  id: FontId
  label: string
  style: FontStyle
  /** Why you would pick it; shown under the font menu. */
  hint: string
  weights: (400 | 600 | 700)[]
  licence: string
  /** A well-known typeface this one is tied to by its maker, with the source of the claim. */
  related?: { to: string; how: 'same-widths' | 'revival' | 'based-on' | 'spirit' | 'influenced'; quote: string; /** Worth showing in the menu: it names a typeface a brand guide might ask for. */ menu: boolean }
  sources: Source[]
}

/** The typefaces that ship with the tool. All carry an open licence. */
export const FONTS: FontInfo[] = (typefaces as unknown as Omit<FontInfo, 'weights'>[]).map((f) => ({ ...f, weights: FONT_WEIGHTS[f.id] ?? [400] }))

export const FONT_STYLES: { id: FontStyle; label: string }[] = [
  { id: 'neutral', label: 'Sans-serif: plain and neutral' },
  { id: 'humanist', label: 'Sans-serif: warm and readable' },
  { id: 'geometric', label: 'Sans-serif: round and geometric' },
  { id: 'condensed', label: 'Narrow' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Fixed width, for numbers and codes' },
]

/** A font the user supplied is known by its family name: "custom:Gotham". */
export const CUSTOM = 'custom:'
export const isCustomFont = (id: string) => id.startsWith(CUSTOM)
export const fontLabel = (id: string) => FONTS.find((f) => f.id === id)?.label ?? (isCustomFont(id) ? id.slice(CUSTOM.length) : id)
/** What a related typeface means for someone matching a brand guide. */
export const relatedWords = (f: FontInfo) =>
  f.related ? { 'same-widths': 'same letter widths as', revival: 'a revival of', 'based-on': 'based on', spirit: 'in the spirit of', influenced: 'influenced by' }[f.related.how] + ' ' + f.related.to : ''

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
    // Letters drawn with a stand-in while this face was still loading must be drawn again.
    this.glyphCache.clear()
  }

  /** True once any weight of the face is loaded. */
  hasFace(id: FontId) {
    return WEIGHTS.some((w) => this.files.has(`${id}-${w}`))
  }

  /** Forget a face (a font the user has removed or replaced). */
  removeFace(id: FontId) {
    for (const w of WEIGHTS) this.files.delete(`${id}-${w}`)
    this.glyphCache.clear()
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
    const order = [...WEIGHTS].sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))
    for (const w of order) if (this.files.has(`${id}-${w}`)) return `${id}-${w}`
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

/** The face that lends its letters when the chosen typeface lacks one, or is not loaded. */
export const FALLBACK: FontId = 'inter'
const WEIGHTS = [400, 600, 700] as const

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
