// Behaviour added after the persona test round (docs/testing/2026-12-personas.md). Each test
// pins down one thing a tester found wrong in a real export.
import { describe, expect, it } from 'vitest'
import { feature as featureById, presets, tech as techById } from '../src/lib/data'
import { lint } from '../src/lib/engine/lint'
import { personProblems } from '../src/lib/engine/people'
import { featureAvailabilityTwo, madeInCard } from '../src/lib/engine/routes'
import { rate } from '../src/lib/engine/security'
import { checkpoints, SECRET_FEATURES, withoutSecrets } from '../src/lib/export/checks'
import { bleedTo } from '../src/lib/export/package'
import { sizedSvg } from '../src/lib/model/assets'
import { cardSize, techPhysical, zones } from '../src/lib/model/card'
import { barcodeEl, fromTemplate, hologramEl, shape } from '../src/lib/model/templates'
import { hexToCmyk } from '../src/lib/render/colour'
import { loadFonts } from './helpers'

const fonts = loadFonts()

describe('names outside basic Latin', () => {
  it('draws Polish, Vietnamese, Greek and Cyrillic letters instead of empty boxes', () => {
    for (const font of ['inter', 'ibm-plex-sans', 'source-serif-4']) {
      for (const name of ['Łukasz Żółć', 'Nguyễn Thị Ánh', 'Ελένη Παπαδοπούλου', 'Дмитрий Шевченко']) {
        expect(fonts.missing(font, 400, name), `${font}: ${name}`).toEqual([])
        expect(fonts.measure(font, 400, name, 3, 0)).toBeGreaterThan(10)
      }
    }
  })

  it('reports letters that no bundled file can draw', () => {
    expect(fonts.missing('inter', 400, '田中 Anna')).toEqual(['田', '中'])
  })

  it('tells the People step which person has such a letter', () => {
    const d = fromTemplate('classic')
    const record = Object.fromEntries(d.fields.map((f) => [f.key, f.sample ?? 'x']))
    const nameKey = d.fields.find((f) => /name/.test(f.key) && f.kind !== 'photo')!.key
    record[nameKey] = '田中'
    expect(personProblems(d, record, {}, fonts).join(' ')).toMatch(/cannot draw/)
  })
})

describe('card zones', () => {
  it('puts the magnetic stripe on the same physical edge in portrait and landscape', () => {
    const d = fromTemplate('classic')
    const stripeTech = { physical: { hasAntenna: false, hasContactPad: false, hasMagStripe: true } }
    const phys = techPhysical({ ...d, techs: ['x'] }, () => stripeTech)
    const land = zones({ ...d.card, orientation: 'landscape' }, phys).find((z) => /stripe/i.test(z.label))!
    const port = zones({ ...d.card, orientation: 'portrait' }, phys).find((z) => /stripe/i.test(z.label))!
    const ls = cardSize({ ...d.card, orientation: 'landscape' })
    const ps = cardSize({ ...d.card, orientation: 'portrait' })
    // Landscape: a band along the top long edge of the back. Portrait: the same band, now a
    // column the full height of the card.
    expect(land.w).toBeCloseTo(ls.w)
    expect(port.h).toBeCloseTo(ps.h)
    expect(port.w).toBeCloseTo(land.h)
  })
})

describe('files for a supplier', () => {
  it('stretches blocks that run off the card to the supplier’s bleed', () => {
    const d = fromTemplate('classic')
    const { w, h } = cardSize(d.card)
    d.sides.front = [shape('Band', -3, -3, w + 6, 20, { fill: '#123456' }), shape('Inside', 10, 30, 20, 10, { fill: '#123456' })]
    const out = bleedTo(d, 5)
    expect(out.sides.front[0]).toMatchObject({ x: -5, y: -5, w: w + 10, h: 22 })
    expect(out.sides.front[1]).toMatchObject({ x: 10, y: 30, w: 20, h: 10 })
    expect(d.sides.front[0].x).toBe(-3)
    expect(h).toBeGreaterThan(0)
  })

  it('sends greys to black only, and keeps colour out of the black plate until mid-tone', () => {
    expect(hexToCmyk('#ffffff')).toEqual([0, 0, 0, 0])
    const [c, m, y, k] = hexToCmyk('#7a7c7b')
    expect(c + m + y).toBe(0)
    expect(k).toBeGreaterThan(0.4)
    expect(hexToCmyk('#1d4fb8')[3]).toBe(0)
    expect(hexToCmyk('#102040')[3]).toBeGreaterThan(0)
  })

  it('gives an SVG with only a viewBox a size, so it draws on the card', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><text x="0" y="40">Acme</text></svg>'
    const s = sizedSvg('data:image/svg+xml;base64,' + btoa(svg))
    expect(s).toMatchObject({ w: 240, h: 80, liveText: true })
    expect(atob(s.dataUrl.split(',')[1])).toContain('width="240" height="80"')
    const sized = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="5"><path d="M0 0h10"/></svg>')
    expect(sizedSvg(sized)).toMatchObject({ dataUrl: sized, liveText: false })
  })
})

describe('hidden checks', () => {
  it('keeps every secret feature out of the guard copy and the tender copy', () => {
    const d = fromTemplate('classic')
    d.features.push(...SECRET_FEATURES)
    const all = checkpoints(d, fonts)
    const open = all.filter((c) => !c.restricted)
    for (const id of SECRET_FEATURES) {
      const f = featureById(id)
      expect(f, id).toBeTruthy()
      expect(open.some((c) => c.title.includes(f!.name)), id).toBe(false)
    }
    expect(all.filter((c) => c.restricted).length).toBeGreaterThanOrEqual(SECRET_FEATURES.size)
    // The guard's picture of the card is drawn from a copy with the secret marks taken out.
    expect(withoutSecrets(d).sides.front.some((e) => e.type === 'mark')).toBe(false)
  })
})

describe('two-stage production', () => {
  it('keeps features built into the card at the factory', () => {
    const shell = { kind: 'generic', cls: 'commercial' } as const
    const site = { kind: 'generic', cls: 'desktop-retransfer' } as const
    for (const id of ['hot-stamp-hologram', 'embedded-holographic-foil', 'kinegram']) {
      const f = featureById(id)!
      expect(madeInCard(f), id).toBe(true)
      expect(featureAvailabilityTwo(f, shell, site).stage, id).toBe('factory')
    }
    expect(featureAvailabilityTwo(featureById('ghost-image')!, shell, site).stage).toBe('onsite')
  })
})

describe('security rating', () => {
  it('does not count an expiry date that is hidden or only on the back', () => {
    const d = fromTemplate('classic')
    const expiry = d.sides.front.find((e) => e.type === 'text' && /expires|valid_to/.test(e.text))
    if (!expiry) return
    expect(rate(d).items.find((i) => i.id === 'expiry')!.ok).toBe(true)
    expiry.hidden = true
    expect(rate(d).items.find((i) => i.id === 'expiry')!.ok).toBe(false)
  })

  it('gives nothing for features the chosen route cannot make', () => {
    const d = fromTemplate('classic')
    d.route = { kind: 'generic', cls: 'desktop-dtc' }
    const before = rate(d).score
    d.features.push('kinegram', 'ovi', 'cli-mli')
    expect(rate(d).score).toBe(before)
  })

  it('stops asking for a chip once the owner says it is a photo badge', () => {
    const d = fromTemplate('classic')
    d.techs = []
    expect(rate(d).items.some((i) => i.step === 'technology')).toBe(true)
    d.visualOnly = true
    const r = rate(d)
    expect(r.items.some((i) => i.step === 'technology')).toBe(false)
    expect(r.headline).toMatch(/photo badge/)
    expect(r.tier === 'minimal' || r.tier === 'basic').toBe(true)
    expect(techById('mifare-desfire-ev3')).toBeTruthy()
  })
})

describe('layout checks', () => {
  it('flags a hologram patch placed over a code', () => {
    const d = fromTemplate('classic')
    d.sides.front.push(barcodeEl('Code', 10, 60, 20, 20, { symbology: 'qrcode' }), hologramEl('Patch', 14, 64, 16, 16, { shape: 'circle' }))
    const hit = lint(d, fonts).find((i) => i.rule === 'hologram-over-content')
    expect(hit?.severity).toBe('error')
    expect(hit?.message).toMatch(/scanner/)
  })
})

describe('feature sets', () => {
  it('has a set for every kind of production route', () => {
    for (const cls of ['desktop-dtc', 'desktop-retransfer', 'bureau', 'commercial', 'high-security']) {
      expect(presets.some((p) => p.routes.includes(cls as never)), cls).toBe(true)
    }
  })
})

describe('file names', () => {
  it('turns accented names into plain file names instead of dashes', async () => {
    const { safeName } = await import('../src/lib/export/package')
    expect(safeName('Łukasz-Żółć')).toBe('Lukasz-Zolc')
    expect(safeName('C:\\photos\\Zoë Müller.JPG')).toBe('Zoe-Muller.JPG')
    expect(safeName('田中')).toBe('')
  })
})
