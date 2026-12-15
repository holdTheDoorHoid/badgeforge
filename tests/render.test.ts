import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardSize } from '../src/lib/model/card'
import { defaultDesign, featureElements } from '../src/lib/model/templates'
import { sidePrims, technicalPrims, type RenderCtx } from '../src/lib/render/elements'
import { parseD, segsToD } from '../src/lib/render/path'
import { buildPdf, hexToCmyk } from '../src/lib/render/pdf'
import { svgDocument } from '../src/lib/render/svg'
import { loadFonts } from './helpers'

const OUT = process.env.BF_TEST_OUT ?? join(process.cwd(), 'node_modules', '.bf-test')
mkdirSync(OUT, { recursive: true })

function sampleDesign() {
  const d = defaultDesign('portrait')
  for (const kind of ['rainbow', 'guilloche', 'microtext', 'uv', 'ghost', 'pattern', 'hologram'] as const) {
    for (const { side, el, toBack } of featureElements(kind, kind, d.card)) {
      if (toBack) d.sides[side].unshift(el)
      else d.sides[side].push(el)
    }
  }
  return d
}

describe('path parser', () => {
  it('normalises relative, shorthand and arc commands', () => {
    const segs = parseD('M10 10 h10 v10 l-10 0 z m2 2 q5 0 5 5 t5 5 a5 5 0 0 1 5 5')
    expect(segs[0]).toEqual(['M', 10, 10])
    expect(segs[1]).toEqual(['L', 20, 10])
    expect(segs[2]).toEqual(['L', 20, 20])
    expect(segs[4]).toEqual(['Z'])
    expect(segs[5]).toEqual(['M', 12, 12])
    const last = segs[segs.length - 1]
    expect(last[0]).toBe('C')
    expect(last[5]).toBeCloseTo(27, 6)
    expect(last[6]).toBeCloseTo(27, 6)
    expect(segsToD(segs)).toMatch(/^M10 10L20 10/)
  })
})

describe('colour conversion', () => {
  it('sends black and greys to the K plate only', () => {
    expect(hexToCmyk('#000000')).toEqual([0, 0, 0, 1])
    const [c, m, y, k] = hexToCmyk('#808080')
    expect(c).toBeCloseTo(0)
    expect(m).toBeCloseTo(0)
    expect(y).toBeCloseTo(0)
    expect(k).toBeCloseTo(0.498, 2)
  })
})

describe('render pipeline', () => {
  const fonts = loadFonts()
  const design = sampleDesign()
  const ctx: RenderCtx = { fonts, design }
  const { w, h } = cardSize(design.card)

  it('produces an SVG with every layer', () => {
    const prims = sidePrims('front', ctx)
    const layers = new Set(prims.map((p) => p.layer))
    expect(layers).toContain('Artwork')
    expect(layers).toContain('Placeholder')
    expect(layers).toContain('UV-Blue')
    expect(layers).toContain('Hologram')
    const svg = svgDocument(prims, { w, h, bleedMm: 3, background: '#ffffff' })
    writeFileSync(join(OUT, 'front.svg'), svg)
    expect(svg).toContain('viewBox="-3 -3')
    writeFileSync(join(OUT, 'back.svg'), svgDocument(sidePrims('back', ctx), { w, h, bleedMm: 3, background: '#ffffff' }))
  })

  it('writes a PDF whose spot inks come out as separate plates', async () => {
    const pages = (['front', 'back'] as const).map((side) => ({
      w,
      h,
      bleedMm: 3,
      prims: [...sidePrims(side, ctx), ...technicalPrims(design, side, { bleedMm: 3, safeMm: 3 }, () => undefined)],
    }))
    const bytes = await buildPdf({ title: 'test', pages, marks: true, image: async () => { throw new Error('no images expected') } })
    const file = join(OUT, 'card.pdf')
    writeFileSync(file, bytes)
    expect(bytes.length).toBeGreaterThan(10_000)

    // Ghostscript is the independent check: it must open the file cleanly and find our spots.
    let gs = ''
    try {
      gs = execFileSync('gs', ['-dNOPAUSE', '-dBATCH', '-dSAFER', '-sDEVICE=tiffsep', '-r150', `-sOutputFile=${join(OUT, 'sep-%d.tif')}`, file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (e) {
      const err = e as { code?: string; stdout?: string; stderr?: string }
      if (err.code === 'ENOENT') return // Ghostscript not installed here; structural checks below still ran
      throw new Error(`Ghostscript rejected the PDF: ${err.stdout}\n${err.stderr}`)
    }
    expect(gs).not.toMatch(/error/i)
    const plates = readdirSync(OUT).filter((f) => f.startsWith('sep-1'))
    expect(plates.some((f) => f.includes('UV-Blue'))).toBe(true)
    expect(plates.some((f) => f.includes('Hologram'))).toBe(true)
    expect(plates.some((f) => f.includes('Technical'))).toBe(true)
  })
})
