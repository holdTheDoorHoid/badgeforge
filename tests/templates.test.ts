// Every starting template must be a sound design in its own right, in any brand.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lint } from '../src/lib/engine/lint'
import { rate } from '../src/lib/engine/security'
import { checkpoints } from '../src/lib/export/checks'
import { applyBrand, DEFAULT_BRAND, dominantColours, tintHex } from '../src/lib/model/brand'
import { fromTemplate, reorient, TEMPLATES } from '../src/lib/model/templates'
import type { BrandKit } from '../src/lib/model/types'
import { contrast } from '../src/lib/render/colour'
import { fieldsUsed, sidePrims } from '../src/lib/render/elements'
import { cardSize } from '../src/lib/model/card'
import { buildPdf } from '../src/lib/render/pdf'
import { loadFonts } from './helpers'

const BRANDS: BrandKit[] = [
  DEFAULT_BRAND,
  { org: 'Harbourside Community Health Trust', primary: '#0b6e4f', secondary: '#073b3a', accent: '#f2c14e', font: 'inter' },
  { org: 'Ada', primary: '#ffd400', secondary: '#111111', accent: '#e4572e', font: 'atkinson' },
]

describe('templates', () => {
  const fonts = loadFonts()

  it('cover staff, contractor, visitor and temporary passes', () => {
    const kinds = new Set(TEMPLATES.map((t) => t.kind))
    for (const k of ['staff', 'contractor', 'visitor', 'temporary']) expect(kinds.has(k as never)).toBe(true)
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length)
  })

  for (const t of TEMPLATES) {
    for (const o of t.orientations) {
      it(`${t.id} (${o}) builds cleanly in every brand`, () => {
        for (const brand of BRANDS) {
          const d = fromTemplate(t.id, brand, o)
          expect(d.kind).toBe(t.kind)
          expect(d.card.orientation).toBe(o)
          const keys = new Set(d.fields.map((f) => f.key))
          const all = [...d.sides.front, ...d.sides.back]
          for (const el of all) for (const k of fieldsUsed(el)) expect(keys.has(k), `${el.name} uses unknown field ${k}`).toBe(true)
          // Nothing a new user is told to fix before they have done anything.
          const issues = lint(d, fonts)
          expect(issues.filter((i) => i.severity === 'error').map((i) => `${i.rule}: ${i.message}`), `${t.id} ${o} ${brand.org}`).toEqual([])
          // It draws, on both sides, and the checks can be worked out.
          expect(sidePrims('front', { fonts, design: d }).length).toBeGreaterThan(3)
          if (d.card.sides === 2) expect(sidePrims('back', { fonts, design: d }).length).toBeGreaterThan(0)
          expect(checkpoints(d, fonts).length).toBeGreaterThan(1)
          const r = rate(d)
          if (t.kind === 'visitor' || t.kind === 'temporary') expect(r.tier, `${t.id} rating`).not.toBe('minimal')
        }
      })
    }
  }

  it('visitor passes pass the visitor checklist, apart from the optional feature', () => {
    for (const t of TEMPLATES.filter((x) => x.kind === 'visitor' && x.id !== 'visitor-numbered')) {
      const r = rate(fromTemplate(t.id))
      const missing = r.items.filter((i) => !i.ok).map((i) => i.id)
      expect(missing, t.id).toEqual(['overt'])
    }
  })

  it('keeps the layout when the card is turned, or moves to a matching template', () => {
    const d = fromTemplate('classic', DEFAULT_BRAND, 'portrait')
    const turned = reorient(d, 'landscape')
    expect(turned.card.orientation).toBe('landscape')
    expect(turned.kind).toBe('staff')
  })
})

describe('brand kit', () => {
  it('recolours tinted elements and keeps text readable on the brand colour', () => {
    const d = fromTemplate('classic', DEFAULT_BRAND, 'portrait')
    d.brand = { ...DEFAULT_BRAND, org: 'Ada', primary: '#ffd400', secondary: '#111111' }
    applyBrand(d)
    const band = d.sides.front.find((e) => e.type === 'shape' && e.tint === 'primary')
    expect(band && band.type === 'shape' && band.fill).toBe('#ffd400')
    const org = d.sides.front.find((e) => e.role === 'org')
    expect(org && org.type === 'text' && org.text).toBe('Ada')
    // Lettering on the band switches to dark when the band is light.
    expect(contrast(tintHex(d.brand, 'on-primary'), '#ffd400')).toBeGreaterThan(4.5)
    expect(d.swatches.map((s) => s.hex)).toContain('#ffd400')
  })

  it('finds the main colours of a logo and ignores white and transparent pixels', () => {
    const px: number[] = []
    const add = (r: number, g: number, b: number, a: number, n: number) => {
      for (let i = 0; i < n; i++) px.push(r, g, b, a)
    }
    add(255, 255, 255, 255, 500)
    add(0, 0, 0, 0, 300)
    add(200, 16, 46, 255, 400)
    add(0, 48, 135, 255, 200)
    const found = dominantColours(new Uint8ClampedArray(px))
    expect(found.length).toBe(2)
    expect(found[0]).toMatch(/^#c[0-9a-f]1[0-9a-f]2[0-9a-f]$/)
  })

  it('draws every template as a proof sheet', async () => {
    const out = process.env.BF_TEST_OUT ?? join(process.cwd(), 'node_modules', '.bf-test')
    mkdirSync(out, { recursive: true })
    const fonts = loadFonts()
    const pages = []
    for (const brand of BRANDS) {
      for (const t of TEMPLATES) {
        const d = fromTemplate(t.id, brand)
        const { w, h } = cardSize(d.card)
        pages.push({ w, h, bleedMm: 3, prims: sidePrims('front', { fonts, design: d, final: true }) })
      }
    }
    const bytes = await buildPdf({ title: 'Template proofs', pages, colour: 'rgb', marks: false, layered: false, image: async () => ({ bytes: new Uint8Array(), kind: 'png' as const }) })
    writeFileSync(join(out, 'templates.pdf'), bytes)
    expect(bytes.length).toBeGreaterThan(20000)
  })
})

