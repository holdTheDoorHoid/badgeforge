// The engines turn the datasets into advice. These tests pin the behaviour a user relies on:
// weak technology drags the rating down, routes filter features honestly, and the cost estimate
// never passes off an unknown price as zero.
import { describe, expect, it } from 'vitest'
import { feature, features, tech } from '../src/lib/data'
import { estimate, headline } from '../src/lib/engine/pricing'
import { allFits, featureAvailability, techAvailability } from '../src/lib/engine/routes'
import { rate } from '../src/lib/engine/security'
import { defaultDesign } from '../src/lib/model/templates'

const design = (over: Partial<ReturnType<typeof defaultDesign>> = {}) => ({ ...defaultDesign(), ...over })

describe('security rating', () => {
  it('rates the starting design as minimal', () => {
    expect(rate(design()).tier).toBe('minimal')
  })

  it('never rates a card with a cloneable chip above basic', () => {
    const d = design({ techs: ['hid-prox'], features: ['ghost-image', 'uv-ink', 'guilloche', 'kinegram'] })
    const r = rate(d)
    expect(['minimal', 'basic']).toContain(r.tier)
    expect(r.weakestTech?.id).toBe('hid-prox')
  })

  it('reaches high security with a strong chip and layered features', () => {
    const d = design({ techs: ['desfire-custom-key'], features: ['ghost-image', 'uv-multicolour', 'guilloche', 'microtext', 'kinegram'] })
    expect(rate(d).tier).toBe('high')
  })

  it('is set by the weakest chip on a dual-technology card', () => {
    const r = rate(design({ techs: ['desfire-custom-key', 'em4100'], features: ['ghost-image', 'uv-ink', 'guilloche'] }))
    expect(r.weakestTech?.id).toBe('em4100')
    expect(r.tier).not.toBe('high')
    expect(r.tier).not.toBe('enhanced')
  })

  it('does not treat a magnetic stripe as the door credential', () => {
    const r = rate(design({ techs: ['desfire-custom-key', 'magnetic-stripe'] }))
    expect(r.weakestTech?.id).toBe('desfire-custom-key')
  })
})

describe('routes', () => {
  it('offers everything while the route is undecided', () => {
    for (const f of features) expect(featureAvailability(f, { kind: 'undecided' }).state).toBe('yes')
  })

  it('does not offer factory-only features on a desktop printer', () => {
    const a = featureAvailability(feature('kinegram')!, { kind: 'generic', cls: 'desktop-dtc' })
    expect(a.state).toBe('no')
    expect(a.note).toMatch(/high-security/i)
  })

  it('says "ask" rather than yes or no for a bureau and a desktop-class feature', () => {
    expect(featureAvailability(feature('uv-ink')!, { kind: 'generic', cls: 'bureau' }).state).toBe('ask')
  })

  it('blocks features that need a different card body', () => {
    const d = design()
    const a = featureAvailability(feature('laser-engraving')!, { kind: 'undecided' }, { card: d.card, features: [] })
    expect(a.state).toBe('no')
    expect(a.note).toMatch(/polycarbonate/i)
  })

  it('warns that thick clamshell cards fit no desktop printer', () => {
    const a = techAvailability(tech('hid-prox-clamshell')!, { kind: 'generic', cls: 'desktop-retransfer' })
    expect(a.note).toMatch(/too thick/i)
  })

  it('lists every printer and supplier with a verdict', () => {
    const fits = allFits(design({ features: ['kinegram'] }))
    for (const p of fits.printers) expect(p.blockers.length).toBeGreaterThan(0)
  })
})

describe('cost estimate', () => {
  it('counts a chip card once, not on top of a plain blank card', () => {
    const d = design({ route: { kind: 'generic', cls: 'desktop-dtc' }, techs: ['mifare-desfire-ev3'], quantity: 100 })
    const e = estimate(d)
    expect(e.lines.some((l) => l.id === 'blank')).toBe(false)
    expect(e.lines.find((l) => l.id === 'tech:mifare-desfire-ev3')?.perCard).toBeTruthy()
  })

  it('includes a plain blank card on a desktop route with no chip', () => {
    const e = estimate(design({ route: { kind: 'generic', cls: 'desktop-dtc' } }))
    expect(e.lines.some((l) => l.id === 'blank')).toBe(true)
  })

  it('spreads one-off setup across the order', () => {
    const small = estimate(design({ features: ['embedded-holographic-foil'], quantity: 1000 }))
    const large = estimate(design({ features: ['embedded-holographic-foil'], quantity: 10000 }))
    expect(small.setup.low).toBeGreaterThan(0)
    expect(large.effectivePerCard.high).toBeLessThan(small.effectivePerCard.high)
  })

  it('flags quote-only items instead of pricing them at zero', () => {
    const e = estimate(design({ features: ['kinegram'] }))
    expect(e.unpriced).toBeGreaterThan(0)
    expect(headline(e)).toMatch(/quote/i)
  })

  it('keeps every range ordered', () => {
    const e = estimate(design({ techs: ['hid-seos', 'mifare-classic'], features: ['hot-stamp-hologram', 'stock-holographic-overlaminate'], quantity: 500 }))
    for (const l of e.lines) {
      if (l.perCard) expect(l.perCard.high).toBeGreaterThanOrEqual(l.perCard.low)
      if (l.setup) expect(l.setup.high).toBeGreaterThanOrEqual(l.setup.low)
    }
    expect(e.total.high).toBeGreaterThanOrEqual(e.total.low)
  })
})
