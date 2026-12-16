// Reference datasets. The JSON files are the project's knowledge base (licensed CC BY 4.0);
// each record lists its sources. See docs/data.md for how to correct or extend them.

import type { CredentialTech, GlossaryTerm, LayoutRule, Manufacturer, Material, Money, Printer, RouteClass, SecurityFeature, Source } from '../model/types'
import techsJson from './credential-techs.json'
import featuresJson from './security-features.json'
import glossaryJson from './glossary.json'
import glossaryFeaturesJson from './glossary-features.json'
import glossaryProductionJson from './glossary-production.json'
import glossaryTechJson from './glossary-tech.json'
import guidanceJson from './guidance.json'
import rulesJson from './layout-rules.json'
import manufacturersJson from './manufacturers.json'
import levelsJson from './levels.json'
import presetsJson from './presets.json'
import pricingJson from './pricing.json'
import printersJson from './printers.json'

export interface PricePoint {
  q: number
  low: number
  high: number
}

export interface PricingData {
  /** ISO date the price research was done; shown beside every estimate. */
  asOf: string
  currency: 'USD'
  /**
   * Cost per card before technology and security extras, by production class and order size.
   * Desktop classes: ribbon and film for one card (the blank card is priced separately).
   * Others: a plain card printed in full colour by the supplier. An empty `points` list means
   * no public price was found and the line is shown as "quote only".
   */
  base: Record<RouteClass, { points: PricePoint[]; basis: Money['basis']; note: string; sources: { title: string; url: string; retrieved: string; note?: string }[] }>
  /** One plain white PVC card with no chip, bought in boxes. */
  blankCard?: Money
  /** Extra per card for printing each person's name and photo at a manufacturer. */
  personalisation?: Money
  /** Typical desktop printer purchase price by class, used when no model is chosen. */
  printerHardware: Partial<Record<RouteClass, Money>>
  /** Where the blank-card, personalisation and hardware figures came from. */
  sources: { title: string; url: string; retrieved: string; note?: string }[]
}

export const techs = techsJson as unknown as CredentialTech[]
export const features = featuresJson as unknown as SecurityFeature[]
export const printers = printersJson as unknown as Printer[]
export const manufacturers = manufacturersJson as unknown as Manufacturer[]
export const layoutRules = rulesJson as unknown as LayoutRule[]
export const glossary = [...glossaryJson, ...glossaryFeaturesJson, ...glossaryTechJson, ...glossaryProductionJson] as unknown as GlossaryTerm[]
export const pricing = pricingJson as unknown as PricingData

/** Advice on checking passes and on visitor and contractor passes, each item with its sources. */
export interface Guidance {
  id: string
  group: 'routine' | 'face' | 'tools' | 'tamper' | 'failed' | 'secrets' | 'visitor' | 'contractor' | 'hologram' | 'shell'
  title: string
  text: string
  sources: Source[]
}
export const guidance = guidanceJson as unknown as Guidance[]
export const guidanceFor = (group: Guidance['group']) => guidance.filter((g) => g.group === group)

/** Ready-made sets of features for a quick start. */
export interface FeaturePreset {
  id: string
  label: string
  description: string
  features: string[]
  /** Card body the set needs. Applying the set switches the design to it. */
  material?: Material
  /** Kinds of production route the set is meant for. */
  routes: RouteClass[]
}
export const presets = presetsJson as unknown as FeaturePreset[]

/**
 * A security level: one choice that sets how the card is made, the chip and the features, so a
 * staff badge can be set up without visiting every step. Each builds on a feature set above.
 */
export interface SecurityLevel {
  id: string
  label: string
  summary: string
  description: string
  /** The feature set it starts from, and any features added to it. */
  preset: string
  extra: string[]
  /** The card technology it adds when the design has none, or null for a card with no chip. */
  tech: string | null
  /** Kinds of production route that can make it, and the one chosen when the design has none of them. */
  routes: RouteClass[]
  route: RouteClass
}
export const levels = levelsJson as unknown as SecurityLevel[]

const byId = <T extends { id: string }>(list: T[]) => {
  const m = new Map(list.map((x) => [x.id, x]))
  return (id: string) => m.get(id)
}

export const tech = byId(techs)
export const feature = byId(features)
export const printer = byId(printers)
export const manufacturer = byId(manufacturers)
export const rule = byId(layoutRules)

export const ROUTE_CLASS_LABEL: Record<RouteClass, string> = {
  'desktop-dtc': 'Desktop printer (direct-to-card)',
  'desktop-retransfer': 'Desktop printer (retransfer)',
  'desktop-inkjet': 'Desktop printer (inkjet)',
  'desktop-laser': 'Desktop laser engraver',
  bureau: 'Online print bureau',
  commercial: 'Card manufacturer',
  'high-security': 'High-security manufacturer',
}

export const ROUTE_CLASS_HELP: Record<RouteClass, string> = {
  'desktop-dtc': 'Prints straight onto the card surface with a heated ribbon. Cheapest and most common. Leaves a thin unprinted border and struggles over the bumps of chips and antennas.',
  'desktop-retransfer': 'Prints onto a clear film, then fuses the film to the card. Covers the whole card edge to edge and copes with smart cards. Costs more per card.',
  'desktop-inkjet': 'Prints with pigment ink onto specially coated cards. Simple to run; fewer security options.',
  'desktop-laser': 'Burns the image into a polycarbonate card. Very hard to alter; usually greyscale.',
  bureau: 'You upload a design and a list of people; they print and post finished cards. No equipment to buy. Fewer security options than a manufacturer.',
  commercial: 'A factory prints the card design in bulk (offset or digital press), builds in the chip, and can add inks, foils and holograms. You then personalise cards yourself or pay them to.',
  'high-security': 'Specialist secure printers used for government and critical-site credentials. Widest range of features, highest minimum orders and longest lead times.',
}
