// Cards made in two stages: a supplier prints the fixed design, the organisation adds names
// and photos later on its own printer.
import { describe, expect, it } from 'vitest'
import { feature as featureById, manufacturers, printers } from '../src/lib/data'
import { lint } from '../src/lib/engine/lint'
import { estimate } from '../src/lib/engine/pricing'
import { allFits, featureAvailability, featureAvailabilityTwo, onsiteRoute, twoStage } from '../src/lib/engine/routes'
import { fromTemplate, TEMPLATES } from '../src/lib/model/templates'
import type { Design } from '../src/lib/model/types'
import { addedOnSite, isVariable, sidePrims } from '../src/lib/render/elements'
import { loadFonts } from './helpers'

function shellDesign(id = 'classic'): Design {
  const d = fromTemplate(id)
  d.route = { kind: 'generic', cls: 'commercial' }
  d.personalise = 'onsite'
  d.onsite = { kind: 'generic', cls: 'desktop-dtc' }
  return d
}

describe('two-stage production', () => {
  const fonts = loadFonts()

  it('only applies when a supplier makes the cards', () => {
    const d = shellDesign()
    expect(twoStage(d)).toBe(true)
    expect(twoStage({ ...d, route: { kind: 'generic', cls: 'desktop-dtc' } })).toBe(false)
    expect(twoStage({ ...d, route: { kind: 'undecided' } })).toBe(false)
    expect(twoStage({ ...d, personalise: 'supplier' })).toBe(false)
    // A missing or unusable on-site printer falls back to a generic one.
    expect(onsiteRoute({ onsite: undefined })).toEqual({ kind: 'generic', cls: 'desktop-dtc' })
    expect(onsiteRoute({ onsite: { kind: 'generic', cls: 'commercial' } })).toEqual({ kind: 'generic', cls: 'desktop-dtc' })
  })

  it('splits every item between the factory print and the on-site print', () => {
    for (const t of TEMPLATES) {
      const d = shellDesign(t.id)
      for (const side of ['front', 'back'] as const) {
        const shell = sidePrims(side, { fonts, design: d, part: 'shell' })
        const site = sidePrims(side, { fonts, design: d, part: 'onsite' })
        const whole = sidePrims(side, { fonts, design: d, final: true })
        expect(shell.length + site.length, `${t.id} ${side}`).toBe(whole.length)
        // Nothing in either part is left on the sample-data layer.
        expect([...shell, ...site].some((p) => p.layer === 'Placeholder')).toBe(false)
      }
      // No personal field reaches the factory.
      const shellEls = [...d.sides.front, ...d.sides.back].filter((el) => !addedOnSite(el, d))
      expect(shellEls.some(isVariable), t.id).toBe(false)
    }
  })

  it('lets a fixed item be moved to the on-site print', () => {
    const d = shellDesign()
    const fixed = d.sides.front.find((el) => el.type === 'text' && !isVariable(el))!
    expect(addedOnSite(fixed, d)).toBe(false)
    fixed.onsite = true
    expect(addedOnSite(fixed, d)).toBe(true)
    // The flag means nothing when the supplier personalises.
    expect(addedOnSite(fixed, { ...d, personalise: 'supplier' })).toBe(false)
  })

  it('flags on-site printing that a card printer cannot do, and the repairs clear it', () => {
    let flagged = 0
    for (const t of TEMPLATES) {
      let d = shellDesign(t.id)
      const before = lint(d, fonts).filter((i) => i.rule.startsWith('onsite-'))
      flagged += before.length
      for (let n = 0; n < 12; n++) {
        const next = lint(d, fonts).find((i) => i.rule.startsWith('onsite-') && i.fix)
        if (!next) break
        d = next.fix!.apply(d)
      }
      const after = lint(d, fonts).filter((i) => (i.rule === 'onsite-light-ink' || i.rule === 'onsite-over-colour'))
      expect(after.map((i) => `${t.id}: ${i.message}`)).toEqual([])
    }
    expect(flagged).toBeGreaterThan(0)
    // The same designs raise none of these when the supplier personalises.
    const d = fromTemplate('classic')
    d.route = { kind: 'generic', cls: 'commercial' }
    expect(lint(d, fonts).some((i) => i.rule.startsWith('onsite-') || i.rule === 'shell-stock')).toBe(false)
  })

  it('judges features across both stages', () => {
    const shell = { kind: 'generic', cls: 'commercial' } as const
    const site = { kind: 'generic', cls: 'desktop-dtc' } as const
    for (const id of ['guilloche', 'microtext', 'ghost-image']) {
      const f = featureById(id)
      if (!f) continue
      const two = featureAvailabilityTwo(f, shell, site)
      const a = featureAvailability(f, shell)
      const b = featureAvailability(f, site)
      const rank = { yes: 0, option: 1, ask: 2, no: 3 }
      if (two.stage === 'factory') expect(two.state).toBe(a.state)
      else expect(rank[two.state]).toBeLessThanOrEqual(Math.max(rank[a.state], rank[b.state]))
    }
    const ghost = featureById('ghost-image')
    if (ghost) expect(featureAvailabilityTwo(ghost, shell, site).stage).toBe('onsite')
  })

  it('prices the supplier and the on-site printing together', () => {
    const d = shellDesign()
    d.quantity = 2000
    d.ownsPrinter = false
    const two = estimate(d)
    const one = estimate({ ...d, personalise: 'supplier' })
    expect(two.lines.some((l) => l.id === 'onsite')).toBe(true)
    expect(one.lines.some((l) => l.id === 'onsite')).toBe(false)
    expect(two.hardware).toBeTruthy()
    expect(estimate({ ...d, ownsPrinter: true }).hardware).toBeFalsy()
  })

  it('rates every supplier and printer as a pair', () => {
    const d = shellDesign()
    const fits = allFits(d)
    expect(fits.manufacturers.length).toBe(manufacturers.length)
    expect(fits.printers.length).toBe(printers.length)
    // A printer that cannot make an offset-only feature is not blocked by it: the supplier makes it.
    d.features = ['guilloche']
    const alone = allFits({ ...d, route: { kind: 'generic', cls: 'desktop-dtc' } }).printers
    const paired = allFits(d).printers
    expect(paired.reduce((n, f) => n + f.blockers.length, 0)).toBeLessThanOrEqual(alone.reduce((n, f) => n + f.blockers.length, 0))
  })
})
