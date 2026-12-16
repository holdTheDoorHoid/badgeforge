// Every layout is ready to use as it comes: the tool's own checks find nothing to fix, bare or
// at any security level, and a level really delivers the rating it promises.
import { describe, expect, it } from 'vitest'
import { feature as featureById, levels } from '../src/lib/data'
import { applyLevel, levelById, levelFeatures, levelInUse, levelMinQuantity } from '../src/lib/engine/levels'
import { lint } from '../src/lib/engine/lint'
import { routeSpec } from '../src/lib/engine/routes'
import { rate } from '../src/lib/engine/security'
import { cardSize } from '../src/lib/model/card'
import { hasPlantedError, placeFeature, unplaceFeature } from '../src/lib/model/features'
import { fromTemplate, slotsFor, TEMPLATES } from '../src/lib/model/templates'
import type { Design, Element } from '../src/lib/model/types'
import { loadFonts } from './helpers'

const fonts = loadFonts()
const each = TEMPLATES.flatMap((t) => t.orientations.map((o) => ({ t, o, name: `${t.id} ${o}` })))
const staff = each.filter(({ t }) => t.kind === 'staff' || t.kind === 'contractor')
const said = (d: Design) => lint(d, fonts).map((i) => `${i.severity} ${i.rule}: ${i.message}`)
const at = (d: Design, level: string) => {
  d.quantity = levelMinQuantity(levelById(level)!)
  return applyLevel(d, level)
}

describe('layouts as they come', () => {
  it.each(each)('$name raises no check at all', ({ t, o }) => {
    expect(said(fromTemplate(t.id, undefined, o))).toEqual([])
  })

  it.each(staff)('$name has a portrait of full size and the usual shape', ({ t, o }) => {
    const photo = fromTemplate(t.id, undefined, o).sides.front.find((el) => el.type === 'photo' && !el.ghost)!
    expect(photo.w).toBeGreaterThanOrEqual(26)
    expect(photo.h).toBeGreaterThanOrEqual(32)
    expect(photo.w / photo.h).toBeGreaterThanOrEqual(0.7)
    expect(photo.w / photo.h).toBeLessThanOrEqual(0.85)
  })

  it.each(staff)('$name keeps its feature places on the card and off the portrait’s face', ({ t, o }) => {
    const d = fromTemplate(t.id, undefined, o)
    const { w, h } = cardSize(d.card)
    const s = slotsFor(t.id, d.card)
    const photo = d.sides.front.find((el) => el.type === 'photo' && !el.ghost)!
    for (const [name, b] of Object.entries({ ghost: s.ghost, micro: { ...s.micro, h: 0.7 }, mark: { ...s.mark, w: 0.35, h: 0.35 }, holo: { x: s.holo.x - 8, y: s.holo.y - 8, w: 16, h: 16 } })) {
      expect(Math.min(b.x, b.y, w - b.x - b.w, h - b.y - b.h), `${name} from the edge`).toBeGreaterThanOrEqual(name === 'holo' ? 2.4 : 3)
    }
    // The hologram overlaps the portrait, away from the middle where the face is.
    const overlapX = Math.min(s.holo.x + 6.5, photo.x + photo.w) - Math.max(s.holo.x - 6.5, photo.x)
    const overlapY = Math.min(s.holo.y + 6.5, photo.y + photo.h) - Math.max(s.holo.y - 6.5, photo.y)
    expect(overlapX, 'hologram over the portrait').toBeGreaterThan(3)
    expect(overlapY, 'hologram over the portrait').toBeGreaterThan(3)
    expect(Math.hypot(s.holo.x - (photo.x + photo.w / 2), s.holo.y - (photo.y + photo.h * 0.42)), 'hologram clear of the face').toBeGreaterThan(11)
    // The ghost photo sits clear of the portrait.
    const g = s.ghost
    expect(g.x + g.w <= photo.x + 2 || g.x >= photo.x + photo.w - 2 || g.y >= photo.y + photo.h || photo.shape === 'ellipse', 'ghost beside the portrait').toBe(true)
  })
})

describe('security levels', () => {
  const promised = { basic: 'basic', medium: 'enhanced', high: 'high', maximum: 'high' } as const

  it('are four, each built from a known feature set, card technology and route', () => {
    expect(levels.map((l) => l.id)).toEqual(['basic', 'medium', 'high', 'maximum'])
    for (const l of levels) {
      const { features } = levelFeatures(l)
      expect(features.length, l.id).toBeGreaterThan(1)
      for (const id of features) expect(featureById(id), `${l.id}: ${id}`).toBeTruthy()
      expect(l.routes, l.id).toContain(l.route)
      // Every feature can be made on the route the level picks by default.
      const d = fromTemplate('classic')
      expect(at(d, l.id).missing, l.id).toEqual([])
    }
    // Each level asks for at least as large an order as the one below.
    const mins = levels.map(levelMinQuantity)
    expect([...mins].sort((a, b) => a - b)).toEqual(mins)
  })

  for (const l of levels) {
    it.each(staff)(`${l.label}: $name is ready, with nothing to fix`, ({ t, o }) => {
      const d = fromTemplate(t.id, undefined, o)
      const report = at(d, l.id)
      expect(report.missing).toEqual([])
      // The one remark left is advice about a kind of printer, not about the layout.
      expect(said(d).filter((m) => !m.startsWith('tip dtc-over-chip'))).toEqual([])
      expect(rate(d).tier).toBe(promised[l.id as keyof typeof promised])
      expect(levelInUse(d, l)).toBe(true)
      expect(levels.filter((x) => levelInUse(d, x)).map((x) => x.id)).toEqual([l.id])
      expect(d.level).toBe(l.id)
    })
  }

  it('places what the tool can draw: ghost photo, hologram, details on the back, a secret mark', () => {
    const d = fromTemplate('sideband')
    at(d, 'medium')
    const front = d.sides.front
    expect(front.some((el) => el.type === 'photo' && el.ghost)).toBe(true)
    expect(front.some((el) => el.type === 'hologram')).toBe(true)
    expect(front.some((el) => el.layer === 'uv')).toBe(true)
    expect(front.filter((el) => el.type === 'mark').length).toBe(1)
    expect(hasPlantedError(d)).toBe(true)
    expect(d.sides.back.filter((el) => el.feature === 'redundant-data').map((el) => (el as { text: string }).text)).toEqual(['{{first_name}} {{last_name}}', 'EXP {{expires}}'])
    expect(d.techs).toEqual(['mifare-desfire-ev3'])
    // A long name stops before the ghost photo.
    const ghost = front.find((el) => el.type === 'photo' && el.ghost)!
    const first = front.find((el) => el.name === 'First name')!
    expect(first.x + first.w).toBeLessThan(ghost.x)

    const high = fromTemplate('classic')
    at(high, 'high')
    expect(high.sides.front.some((el) => el.type === 'microtext')).toBe(true)
    expect(high.sides.front.some((el) => el.type === 'guilloche' && el.layer !== 'uv')).toBe(true)
    expect(high.sides.front.filter((el) => el.type === 'hologram' && el.shape !== 'full-face').length).toBe(1)
  })

  it('switch cleanly: the old level’s features, card body and narrowed names are undone', () => {
    const d = fromTemplate('sideband')
    const wide = d.sides.front.find((el) => el.name === 'First name')!.w
    at(d, 'maximum')
    expect(d.card.material).toBe('polycarbonate')
    expect(routeSpec(d.route).cls).toBe('high-security')
    const report = at(d, 'basic')
    expect(report.route).toBe('desktop-dtc')
    expect(d.card.material).toBe('pvc')
    expect([...d.features].sort()).toEqual(['ghost-image', 'redundant-data'])
    expect(d.sides.front.some((el) => el.type === 'hologram' || el.type === 'microtext' || el.layer === 'uv')).toBe(false)
    expect(d.techs).toEqual(['mifare-desfire-ev3'])
    expect(said(d).filter((m) => !m.startsWith('tip dtc-over-chip'))).toEqual([])
    unplaceFeature(d, 'ghost-image')
    expect(d.sides.front.find((el) => el.name === 'First name')!.w).toBe(wide)
  })

  it('leave a chip the user chose alone, and give a card with none a photo-badge rating', () => {
    const own = fromTemplate('classic')
    own.techs = ['hid-seos-elite']
    expect(at(own, 'medium').tech).toBeUndefined()
    expect(own.techs).toEqual(['hid-seos-elite'])
    const basic = fromTemplate('classic')
    at(basic, 'basic')
    expect(basic.techs).toEqual([])
    expect(basic.visualOnly).toBe(true)
  })

  it('keep a route that can make the level, and say so when they must change it', () => {
    const d = fromTemplate('classic')
    d.route = { kind: 'generic', cls: 'desktop-retransfer' }
    expect(at(d, 'medium').route).toBeUndefined()
    expect(routeSpec(d.route).cls).toBe('desktop-retransfer')
    placeFeature(d, 'variable-microtext')
    const report = at(d, 'high')
    expect(report.route).toBe('commercial')
    expect(report.dropped).toContain('variable-microtext')
    expect(said(d).filter((m) => m.startsWith('error'))).toEqual([])
  })

  it('treat the Engraved layout’s fine lines as decoration on a card printer and as security print from a press', () => {
    const d = fromTemplate('engraved')
    const lines = () => (d.sides.front.filter((el) => el.type === 'guilloche' && el.layer !== 'uv') as (Element & { strokeW: number })[]).map((el) => el.strokeW)
    expect(lines()).toEqual([0.07, 0.07])
    at(d, 'medium')
    expect(d.features).not.toContain('guilloche')
    expect(Math.min(...lines())).toBeGreaterThanOrEqual(routeSpec(d.route).minLineMm - 1e-9)
    at(d, 'high')
    expect(d.features).toContain('guilloche')
    expect(lines()).toEqual([0.07, 0.07])
    // The layout's own rosette is the guilloche; no second one is added.
    expect(lines().length).toBe(2)
  })

  it('warn, not fail, when the order is smaller than suppliers take', () => {
    const d = fromTemplate('classic')
    d.quantity = 250
    applyLevel(d, 'high')
    const notes = said(d)
    expect(notes.some((m) => m.startsWith('warning feature-min-quantity'))).toBe(true)
    expect(notes.some((m) => m.startsWith('error'))).toBe(false)
  })
})
