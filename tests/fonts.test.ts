// Typefaces: the bundled list is honest about what it is, every face draws real names, and a
// font file the user supplies is read, sorted into weights, and missed when it is not there.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import typefaces from '../src/lib/data/typefaces.json'
import { lint } from '../src/lib/engine/lint'
import { estimate } from '../src/lib/engine/pricing'
import { routeSpec } from '../src/lib/engine/routes'
import { rate } from '../src/lib/engine/security'
import { specMarkdown } from '../src/lib/export/spec'
import { applyBrand } from '../src/lib/model/brand'
import { fromTemplate, text } from '../src/lib/model/templates'
import { fontsUsed } from '../src/lib/render/elements'
import { FontFileError, pickWeights, readFontFile } from '../src/lib/render/fontfile'
import { FONT_FILES, FONT_STYLES, FONTS, FontSet, fontLabel, isCustomFont, relatedWords, type FontKey } from '../src/lib/render/fonts'
import { FONT_WEIGHTS } from '../src/lib/render/fonts.files'
import { loadFonts } from './helpers'

const file = (path: string): ArrayBuffer => {
  const buf = readFileSync(resolve('node_modules', path))
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
}

describe('bundled typefaces', () => {
  it('lists each face once, with an open licence that matches the installed package, and a source', () => {
    const ids = typefaces.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const f of typefaces) {
      const pkg = JSON.parse(readFileSync(resolve('node_modules', f.package, 'package.json'), 'utf8'))
      expect(pkg.license, f.id).toBe(f.licence)
      expect(['OFL-1.1', 'Apache-2.0'], f.id).toContain(f.licence)
      expect(f.sources.length, f.id).toBeGreaterThan(0)
      for (const s of f.sources) expect(s.url.startsWith('https://') && /^\d{4}-\d\d-\d\d$/.test(s.retrieved), `${f.id}: ${s.url}`).toBe(true)
      expect(FONT_STYLES.some((s) => s.id === f.style), f.id).toBe(true)
      expect(f.hint.endsWith('.'), `${f.id}: the hint is shown with a full stop added`).toBe(false)
    }
  })

  it('backs every claim that a face matches a well-known typeface with a quoted source', () => {
    const related = typefaces.filter((f) => 'related' in f && f.related)
    expect(related.length).toBeGreaterThan(5)
    for (const f of related) {
      const r = (f as { related: { to: string; quote: string } }).related
      expect(r.quote.length, f.id).toBeGreaterThan(20)
      // One source for the files, at least one more for the claim.
      expect(f.sources.length, f.id).toBeGreaterThan(1)
    }
    expect(relatedWords(FONTS.find((f) => f.id === 'arimo')!)).toBe('same letter widths as Arial')
    expect(relatedWords(FONTS.find((f) => f.id === 'jost')!)).toBe('in the spirit of Futura')
    expect(relatedWords(FONTS.find((f) => f.id === 'montserrat')!)).toBe('')
  })

  it('has generated file lists in step with the list (run `npm run fonts` after a change)', () => {
    expect(Object.keys(FONT_WEIGHTS).sort()).toEqual(typefaces.map((f) => f.id).sort())
    for (const [key, files] of Object.entries(FONT_FILES)) {
      expect(files[0], key).toMatch(/-latin-\d+-normal\.woff$/)
      for (const p of files) expect(existsSync(resolve('node_modules', p)), p).toBe(true)
    }
    for (const f of FONTS) expect(f.weights, f.id).toContain(400)
  })

  it('keeps the ids that designs saved before this list grew', () => {
    for (const id of ['inter', 'atkinson', 'source-sans', 'public-sans', 'plex-mono']) expect(FONTS.some((f) => f.id === id), id).toBe(true)
  })

  it('draws ordinary and accented names in every face, borrowing from Inter where a face stops', () => {
    const fonts = loadFonts()
    for (const f of FONTS) {
      for (const w of f.weights) {
        expect(fonts.missing(f.id, w, 'Jordan Avery 0123456789 & Łukasz Żółć, Zoë Müller'), `${f.id} ${w}`).toEqual([])
        expect(fonts.measure(f.id, w, 'Jordan Avery', 4), `${f.id} ${w}`).toBeGreaterThan(10)
        expect(fonts.outline(f.id, w, 'Aa', 0, 0, 4).length, `${f.id} ${w}`).toBeGreaterThan(10)
      }
    }
    // Faces really differ: a narrow face sets the same words shorter than a wide one.
    expect(fonts.measure('roboto-condensed', 400, 'Featherstonehaugh', 4)).toBeLessThan(fonts.measure('montserrat', 400, 'Featherstonehaugh', 4))
  })
})

describe('the brand typeface', () => {
  it('carries to all text still set in the old one, and leaves text set by hand alone', () => {
    const d = fromTemplate('classic')
    const was = d.brand!.font
    const texts = () => d.sides.front.concat(d.sides.back).filter((e) => e.type === 'text') as { font: string; name: string }[]
    const followed = texts().filter((t) => t.font === was).length
    const fixed = texts().filter((t) => t.font !== was).map((t) => t.font)
    expect(followed).toBeGreaterThan(3)
    d.brand!.font = 'eb-garamond'
    applyBrand(d, { fontWas: was })
    expect(texts().filter((t) => t.font === 'eb-garamond').length).toBe(followed)
    expect(texts().filter((t) => t.font !== 'eb-garamond').map((t) => t.font)).toEqual(fixed)
  })
})

describe('a font the user uploads', () => {
  const bold = file('@fontsource/montserrat/files/montserrat-latin-700-normal.woff')
  const regular = file('@fontsource/montserrat/files/montserrat-latin-400-normal.woff')

  it('is named by its family and sorted into one of the three weights', () => {
    const b = readFontFile(bold, 'montserrat-bold.woff')
    expect(b).toMatchObject({ id: 'custom:Montserrat', family: 'Montserrat', slot: 700, italic: false, latin: true })
    expect(readFontFile(regular)).toMatchObject({ id: 'custom:Montserrat', slot: 400 })
    expect(isCustomFont(b.id)).toBe(true)
    expect(fontLabel(b.id)).toBe('Montserrat')
  })

  it('turns away files it cannot read, saying why', () => {
    const woff2 = new TextEncoder().encode('wOF2 and then the rest of a font file').buffer as ArrayBuffer
    expect(() => readFontFile(woff2, 'brand.woff2')).toThrow(/WOFF2.*TTF, OTF or WOFF/)
    const junk = new TextEncoder().encode('This is a text file, not a font at all.').buffer as ArrayBuffer
    expect(() => readFontFile(junk, 'notes.ttf')).toThrow(FontFileError)
    expect(() => readFontFile(new ArrayBuffer(0), 'empty.ttf')).toThrow(FontFileError)
  })

  it('picks one file per weight: upright before italic, nearest weight first', () => {
    const f = (rawWeight: number, italic = false) => ({ info: { ...readFontFile(regular), rawWeight, slot: (rawWeight <= 500 ? 400 : rawWeight < 650 ? 600 : 700) as 400 | 600 | 700, italic } })
    const light = f(300)
    const book = f(400)
    const bookItalic = f(400, true)
    const black = f(900)
    const picked = pickWeights([light, bookItalic, book, black])
    expect(picked[400]).toBe(book)
    expect(picked[600]).toBeUndefined()
    expect(picked[700]).toBe(black)
  })

  it('draws text once loaded, and is reported when the design asks for it and it is not there', () => {
    const fonts = new FontSet()
    for (const key of ['inter-400', 'inter-700'] as FontKey[]) for (const p of FONT_FILES[key]) fonts.add(key, file(p))
    const d = fromTemplate('classic')
    d.sides.front.push(text('Motto', 6, 40, 40, 6, 'Built to last', { font: 'custom:Montserrat', weight: 700 }))
    expect(fontsUsed(d)).toContain('custom:Montserrat')

    // Not loaded: drawn in Inter, and the checks say so.
    const inInter = fonts.measure('custom:Montserrat', 700, 'Built to last', 4)
    expect(inInter).toBeCloseTo(fonts.measure('inter', 700, 'Built to last', 4), 6)
    const issue = lint(d, fonts).find((i) => i.rule === 'font-not-here')
    expect(issue?.severity).toBe('error')
    expect(issue?.message).toContain('Montserrat')
    expect(issue!.fix!.apply(d).sides.front.at(-1)).toMatchObject({ font: 'inter' })

    // Loaded: drawn in its own letters, wider than Inter, and the check is gone.
    fonts.add('custom:Montserrat-700' as FontKey, bold)
    expect(fonts.hasFace('custom:Montserrat')).toBe(true)
    expect(fonts.measure('custom:Montserrat', 700, 'Built to last', 4)).toBeGreaterThan(inInter)
    expect(lint(d, fonts).some((i) => i.rule === 'font-not-here')).toBe(false)
    // A letter the uploaded file lacks is borrowed, not dropped.
    expect(fonts.missing('custom:Montserrat', 700, 'Ελένη')).toEqual([])

    fonts.removeFace('custom:Montserrat')
    expect(fonts.hasFace('custom:Montserrat')).toBe(false)
  })

  it('is named in the specification as the organisation’s own, never as a free typeface', () => {
    const d = fromTemplate('classic')
    d.route = { kind: 'generic', cls: 'desktop-retransfer' }
    for (const el of d.sides.front) if (el.type === 'text' && el.role !== 'org') el.font = 'custom:Gotham'
    const md = specMarkdown({ design: d, spec: routeSpec(d.route), rating: rate(d), price: estimate(d), issues: [], files: [], date: '2026-12-15' })
    const row = md.split('\n').find((l) => l.startsWith('| Fonts'))!
    expect(row).toMatch(/Gotham \(your organisation’s own font: install from your licensed copy; it is not included here\)/)
    expect(row).toMatch(/Atkinson Hyperlegible, IBM Plex Mono \(free, open-licensed typefaces\)/)
  })
})
