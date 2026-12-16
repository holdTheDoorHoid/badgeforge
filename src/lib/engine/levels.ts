// Security levels: one choice on the Start step that sets how the card is made, the chip and
// the features, and places everything the tool can draw in the room the layout keeps for it.

import { feature as featureById, levels, presets, tech as techById, type SecurityLevel } from '../data'
import { placeFeature, unplaceFeature } from '../model/features'
import { template as templateById } from '../model/templates'
import type { Design, Material, RouteClass } from '../model/types'
import { featureAvailabilityIn, routeSpec } from './routes'

export const levelById = (id: string | undefined): SecurityLevel | undefined => levels.find((l) => l.id === id)

/** Every feature a level asks for, and the card body it needs. */
export function levelFeatures(level: SecurityLevel): { features: string[]; material?: Material } {
  const preset = presets.find((p) => p.id === level.preset)
  return { features: [...new Set([...(preset?.features ?? []), ...level.extra])], material: preset?.material }
}

/** The smallest order a supplier normally takes for the level's made-to-order features. */
export function levelMinQuantity(level: SecurityLevel): number {
  return Math.max(1, ...levelFeatures(level).features.map((id) => featureById(id)?.minQuantity ?? 1))
}

export interface LevelReport {
  /** Set when the way the cards are made had to change: the class of route chosen. */
  route?: RouteClass
  /** The chip added, if the design had none. */
  tech?: string
  /** Features taken off because the new route cannot make them. */
  dropped: string[]
  /** Features of the level this route cannot make (none, unless the data and the level disagree). */
  missing: string[]
}

const can = (design: Design, id: string) => {
  const f = featureById(id)
  return !!f && featureAvailabilityIn(design, f).state !== 'no'
}

/** True when the design has everything the level sets up. */
export function levelInUse(design: Design, level: SecurityLevel): boolean {
  const cls = routeSpec(design.route).cls
  const { features, material } = levelFeatures(level)
  const others = levels.filter((l) => l !== level).flatMap((l) => levelFeatures(l).features).filter((id) => !features.includes(id))
  const own = templateById(design.template)?.features ?? []
  return (
    !!cls &&
    level.routes.includes(cls) &&
    (!material || design.card.material === material) &&
    features.every((id) => design.features.includes(id)) &&
    // A higher level contains a lower one's features; the highest that fits is the one in use.
    !design.features.some((id) => others.includes(id) && !own.includes(id)) &&
    (level.tech ? design.techs.length > 0 : design.techs.length === 0)
  )
}

/**
 * Set a design up at a security level. The route is kept when it can make the level and changed
 * to the level's usual one when it cannot. A chip is added only if the design has none. Features
 * of a level applied before are taken off; ones the user picked by hand stay if the route can
 * still make them.
 */
export function applyLevel(design: Design, id: string): LevelReport {
  const level = levelById(id)
  const report: LevelReport = { dropped: [], missing: [] }
  if (!level) return report
  const { features, material } = levelFeatures(level)
  const before = levelById(design.level)
  const own = templateById(design.template)?.features ?? []

  const cls = routeSpec(design.route).cls
  if (!cls || !level.routes.includes(cls)) {
    design.route = { kind: 'generic', cls: level.route }
    report.route = level.route
    // Names and photos added on a desktop printer only make sense for a card a supplier makes.
    if (routeSpec(design.route).desktop) delete design.personalise
  }
  if (material) design.card.material = material
  else if (before && levelFeatures(before).material) design.card.material = 'pvc'

  if (level.tech) {
    delete design.visualOnly
    if (!design.techs.length && techById(level.tech)) {
      design.techs.push(level.tech)
      report.tech = level.tech
    }
  } else if (!design.techs.length) design.visualOnly = true

  // Off: the previous level's features that this one does not use, and anything the route cannot make.
  const was = before ? levelFeatures(before).features : []
  for (const fid of [...design.features]) {
    if (was.includes(fid) && !features.includes(fid) && !own.includes(fid)) unplaceFeature(design, fid)
    else if (!can(design, fid)) {
      // A layout's own fine lines stay in the artwork; they just stop counting as a feature.
      if (own.includes(fid)) design.features = design.features.filter((x) => x !== fid)
      else unplaceFeature(design, fid)
      report.dropped.push(fid)
    }
  }
  // On: what the layout supplies itself (its artwork is already there), then the level's features.
  for (const fid of own) if (!design.features.includes(fid) && can(design, fid)) design.features.unshift(fid)
  for (const fid of features) {
    if (can(design, fid)) placeFeature(design, fid)
    else report.missing.push(fid)
  }
  fitLines(design)
  design.level = level.id
  return report
}

/**
 * Fine lines a layout draws itself (the Engraved frame) are set as fine as the route can hold:
 * hair-thin from a press, thicker from a card printer, where they are decoration and not a
 * security feature.
 */
export function fitLines(design: Design): void {
  const t = templateById(design.template)
  if (!t?.features?.length || !design.brand) return
  const min = design.route.kind === 'undecided' ? 0 : routeSpec(design.route).minLineMm
  const fresh = t.front(design.card, design.brand)
  for (const el of design.sides.front) {
    if (el.type !== 'guilloche' || !el.feature || !t.features.includes(el.feature)) continue
    const was = fresh.find((x) => x.name === el.name && x.type === 'guilloche')
    if (was && was.type === 'guilloche') el.strokeW = Math.max(was.strokeW, Math.ceil(min * 100 - 1e-6) / 100)
  }
}
