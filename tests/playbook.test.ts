// The checking playbook: the checks come out of the design, the guard copy holds no secrets,
// and the PDF is a readable document.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { checkpoints } from '../src/lib/export/checks'
import { playbookPdf, withoutSecrets } from '../src/lib/export/playbook'
import { microtext } from '../src/lib/gen/microtext'
import { features as securityFeatures } from '../src/lib/data'
import { DEFAULT_BRAND } from '../src/lib/model/brand'
import { defaultHoloArt, featureElements, fromTemplate, hologramEl, markEl } from '../src/lib/model/templates'
import type { Design } from '../src/lib/model/types'
import { loadFonts } from './helpers'

const OUT = process.env.BF_TEST_OUT ?? join(process.cwd(), 'node_modules', '.bf-test')
mkdirSync(OUT, { recursive: true })

// A 1 × 1 white PNG, standing in for any raster image.
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))
const image = async () => ({ bytes: PNG, kind: 'png' as const })

export function richDesign(): Design {
  const d = fromTemplate('classic', { ...DEFAULT_BRAND, org: 'Northwind Logistics' }, 'portrait')
  d.name = 'Northwind staff badge'
  d.techs = ['mifare-desfire-ev3']
  for (const kind of ['rainbow', 'guilloche', 'microtext', 'uv', 'ghost'] as const) {
    d.features.push(kind === 'uv' ? 'uv-ink' : kind === 'ghost' ? 'ghost-image' : kind === 'rainbow' ? 'rainbow-printing' : kind)
    for (const { side, el, toBack } of featureElements(kind, kind, d.card)) {
      el.feature = kind === 'uv' ? 'uv-ink' : kind === 'ghost' ? 'ghost-image' : kind === 'rainbow' ? 'rainbow-printing' : kind
      if (toBack) d.sides[side].unshift(el)
      else d.sides[side].push(el)
    }
  }
  const micro = d.sides.front.find((e) => e.type === 'microtext')
  if (micro?.type !== 'microtext') throw new Error('no microtext')
  micro.text = 'NORTHWIND LOGISTICS AUTHORISED STAFF'
  micro.deliberateError = 'NORTHWIND LOGISTICS AUTHORISED STAFE'
  micro.errorAt = 3
  d.sides.front.push(hologramEl('Hologram', 35, 30, 16, 16, { art: defaultHoloArt({ motif: 'shield', flipText: 'VALID', ringText: 'GENUINE', ringError: 'GENIUNE', covert: 'The letters NWL', nanotext: 'NORTHWIND' }) }))
  d.sides.front.push(markEl('Secret mark', 20.2, 79.1))
  d.features.push('deliberate-error')
  return d
}

/** The words written on the pages (not the outlined lettering inside the card pictures). */
async function text(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes)
  const out: string[] = []
  for (const page of doc.getPages()) {
    const c = page.node.Contents()
    const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c]
    for (const s of streams) {
      if (!(s instanceof PDFRawStream)) continue
      const ops = new TextDecoder('latin1').decode(decodePDFRawStream(s).decode())
      for (const m of ops.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)) out.push(m[1].replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))))
    }
  }
  return out.join(' ')
}

describe('microtext with a deliberate error', () => {
  const fonts = loadFonts()
  it('puts the error in the repeat that was asked for and reports where it is', () => {
    const m = microtext(fonts, { text: 'AUTHORISED STAFF', heightMm: 0.25, style: 'line', w: 46, h: 1, deliberateError: 'AUTHORISED STAFE', errorAt: 4 })
    expect(m.repeats).toBeGreaterThan(4)
    expect(m.error?.index).toBe(4)
    expect(m.error!.x).toBeGreaterThan(0)
    expect(m.error!.x).toBeLessThan(46)
    // Asking for a repeat past the end still gives exactly one error, inside the run.
    const far = microtext(fonts, { text: 'AUTHORISED STAFF', heightMm: 0.25, style: 'line', w: 46, h: 1, deliberateError: 'AUTHORISED STAFE', errorAt: 999 })
    expect(far.error!.index).toBeLessThanOrEqual(far.repeats)
  })
})

describe('checking playbook', () => {
  const fonts = loadFonts()
  const design = richDesign()

  it('derives the checks from the design', () => {
    const checks = checkpoints(design, fonts)
    const titles = checks.map((c) => c.title)
    for (const t of ['Portrait matches the wearer', 'Expiry date', 'Hologram', 'Microtext', 'Ultraviolet artwork', 'Ghost image', 'One solid card', 'The card works on a reader']) expect(titles).toContain(t)
    const secret = checks.filter((c) => c.restricted)
    expect(secret.map((c) => c.title)).toEqual(expect.arrayContaining(['Deliberate error in the microtext', 'Deliberate error in the hologram text', 'Secret mark', 'Hidden image in the hologram']))
    const err = secret.find((c) => c.title === 'Deliberate error in the microtext')!
    expect(err.how.join(' ')).toContain('number 3 of')
    expect(err.mark).toBeDefined()
    // Every located check sits on the card.
    for (const c of checks) if (c.box) expect(c.box.x + c.box.w).toBeLessThan(60)
  })

  it('removes every secret from the guard artwork', () => {
    const clean = withoutSecrets(design)
    expect(JSON.stringify(clean)).not.toMatch(/STAFE|GENIUNE|NWL|"mark"/)
    expect(checkpoints(clean, fonts).filter((c) => c.restricted && c.featureId !== 'deliberate-error')).toHaveLength(0)
    // The original is untouched.
    expect(JSON.stringify(design)).toMatch(/STAFE/)
  })

  it('writes a guard copy with no secrets and a supervisor copy with all of them', async () => {
    const visitor = fromTemplate('visitor-day', design.brand)
    const guard = await playbookPdf({ design, others: [visitor], fonts, image, edition: 'guard', date: '2026-12-14' })
    const sup = await playbookPdf({ design, others: [visitor], fonts, image, edition: 'supervisor', date: '2026-12-14', paper: 'letter' })
    const gf = join(OUT, 'playbook-guard.pdf')
    const sf = join(OUT, 'playbook-supervisor.pdf')
    writeFileSync(gf, guard)
    writeFileSync(sf, sup)

    const g = await PDFDocument.load(guard)
    const s = await PDFDocument.load(sup)
    expect(g.getPageCount()).toBeGreaterThanOrEqual(6)
    expect(s.getPageCount()).toBeGreaterThan(g.getPageCount())
    expect(g.getPage(0).getWidth()).toBeCloseTo(595.28, 1)
    expect(s.getPage(0).getWidth()).toBe(612)

    const gt = await text(guard)
    const st = await text(sup)
    for (const t of [gt, st]) {
      expect(t).toContain('Cheat sheet')
      expect(t).toContain('Northwind staff badge')
      expect(t).toContain('Portrait matches the wearer')
      expect(t).toContain('What to do when a check fails')
      expect(t).toContain('Where the advice comes from')
      expect(t).not.toMatch(/undefined|NaN|\[object/)
    }
    expect(gt).not.toMatch(/STAFE|GENIUNE|Secret mark|NWL|SUPERVISORS ONLY/)
    expect(gt).toContain('further checks that are not printed in this copy')
    expect(st).toContain('SUPERVISORS ONLY')
    expect(st).toContain('STAFE')
    expect(st).toContain('GENIUNE')
    expect(st).toContain('Secret mark')
    expect(st).toMatch(/mm from the (left|right) edge/)
    // Vector artwork keeps the files small enough to email.
    expect(guard.length).toBeLessThan(6_000_000)
  }, 120_000)

  /** The lowest and highest baseline of any text on each page, in points from the bottom. */
  async function textExtent(bytes: Uint8Array): Promise<{ low: number; high: number; height: number }[]> {
    const doc = await PDFDocument.load(bytes)
    return doc.getPages().map((page) => {
      const c = page.node.Contents()
      const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c]
      let low = Infinity
      let high = -Infinity
      for (const st of streams) {
        if (!(st instanceof PDFRawStream)) continue
        const ops = new TextDecoder('latin1').decode(decodePDFRawStream(st).decode())
        for (const m of ops.matchAll(/1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm/g)) {
          low = Math.min(low, +m[2])
          high = Math.max(high, +m[2])
        }
      }
      return { low, high, height: page.getHeight() }
    })
  }

  it('keeps the cheat sheet on the page however many checks there are', async () => {
    for (const load of ['normal', 'heavy', 'extreme'] as const) {
      const d = richDesign()
      // A pale brand colour and a logo, to exercise the brand handling as well.
      d.brand = { ...d.brand!, primary: '#f2c94c', accent: '#1d6fa5', logo: 'logo1' }
      d.assets.logo1 = { id: 'logo1', name: 'logo.png', mime: 'image/png', dataUrl: 'data:image/png;base64,AAAA', w: 300, h: 120 }
      if (load !== 'normal') {
        for (const f of securityFeatures) if (!d.features.includes(f.id) && (load === 'extreme' || f.level === 1)) d.features.push(f.id)
        for (let i = 0; i < 3; i++) d.sides.front.push(hologramEl('Hologram', 6 + i * 14, 50, 10, 10))
      }
      for (const paper of ['a4', 'letter'] as const) {
        const bytes = await playbookPdf({ design: d, fonts, image, edition: 'supervisor', date: '2026-12-15', paper })
        writeFileSync(join(OUT, `playbook-${load}-${paper}.pdf`), bytes)
        const pages = await textExtent(bytes)
        // Nothing may be written below the footer line or above the header line.
        for (const [i, pg] of pages.entries()) {
          expect(pg.low, `${load} ${paper} page ${i + 1}`).toBeGreaterThanOrEqual(26)
          expect(pg.high, `${load} ${paper} page ${i + 1}`).toBeLessThanOrEqual(pg.height - 20)
        }
        const t = await text(bytes)
        if (load !== 'extreme') expect(t).not.toContain('Cheat sheet, continued')
      }
    }
  }, 60_000)
})

