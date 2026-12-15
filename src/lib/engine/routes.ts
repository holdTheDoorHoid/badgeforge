// Production routes and what each can do. This is the constraint engine: given a route it says
// which features and technologies are possible (and why not), and given a design it says which
// printers and suppliers can still make it.

import { manufacturers, printers, manufacturer as mfrById, printer as printerById, feature as featureById, tech as techById, ROUTE_CLASS_LABEL } from '../data'
import type { CredentialTech, Design, Manufacturer, Material, Printer, PrinterFlag, Route, RouteClass, SecurityFeature } from '../model/types'

export interface RouteSpec {
  key: string
  label: string
  cls: RouteClass | null
  desktop: boolean
  printer?: Printer
  manufacturer?: Manufacturer
  /** Artwork frame. */
  bleedMm: number
  safeMm: number
  /** Printer resolution, or null where output is vector (press). */
  dpi: number | null
  /** Unprintable border (direct-to-card). */
  marginMm: number
  minFontPt: number
  minLineMm: number
  /** Smallest capital height that will hold together as microtext. */
  minMicrotextMm: number
  colour: 'cmyk' | 'rgb'
  /** True when the numbers above are the supplier's own published figures. */
  specPublished: boolean
}

export const PRINTER_FLAG_LABEL: Record<PrinterFlag, string> = {
  'uv-panel': 'a UV (fluorescent) ribbon panel',
  lamination: 'a lamination module',
  'holo-overlay': 'a holographic overlay or laminate',
  'custom-holo-overlay': 'a custom holographic overlay',
  'tactile-impression': 'a tactile impression module',
  'laser-engraving': 'a laser engraving module',
  'dpi-600': '600 dpi printing',
  'over-the-edge': 'over-the-edge (retransfer) printing',
  'dual-sided': 'dual-sided printing',
  'k-resin': 'a resin black (K) panel',
  'mag-encoder': 'a magnetic stripe encoder',
  'contact-encoder': 'a contact chip encoder',
  'contactless-encoder': 'a contactless encoder',
  'colour-shift-ribbon': 'a colour-shifting ribbon',
}

const isDesktop = (cls: RouteClass | null) => !!cls && cls.startsWith('desktop')

export function routeKey(r: Route): string {
  return r.kind === 'undecided' ? 'undecided' : r.kind === 'generic' ? `generic:${r.cls}` : `${r.kind}:${r.id}`
}

export function routeSpec(route: Route): RouteSpec {
  let cls: RouteClass | null = null
  let label = 'Not decided yet'
  let p: Printer | undefined
  let m: Manufacturer | undefined
  if (route.kind === 'generic') {
    cls = route.cls
    label = `Any ${ROUTE_CLASS_LABEL[cls].toLowerCase()}`
  } else if (route.kind === 'printer') {
    p = printerById(route.id)
    cls = p?.cls ?? 'desktop-dtc'
    label = p ? `${p.brand} ${p.model}` : 'Unknown printer'
  } else if (route.kind === 'manufacturer') {
    m = mfrById(route.id)
    cls = m?.cls ?? 'commercial'
    label = m?.name ?? 'Unknown supplier'
  }
  const desktop = isDesktop(cls)
  const dpi = desktop ? (p?.dpi ?? (cls === 'desktop-retransfer' ? 300 : 300)) : null
  const dot = dpi ? 25.4 / dpi : 0
  const art = m?.artwork
  return {
    key: routeKey(route),
    label,
    cls,
    desktop,
    printer: p,
    manufacturer: m,
    // Desktop printers take an image at card size (retransfer film overlaps the edge a little).
    bleedMm: desktop ? (cls === 'desktop-retransfer' ? 1.5 : 0) : (art?.bleedMm ?? 3),
    safeMm: desktop ? Math.max(2.5, (p?.marginMm ?? (cls === 'desktop-dtc' ? 1 : 0)) + 2) : (art?.safeMm ?? 3),
    dpi,
    marginMm: desktop ? (p?.marginMm ?? (cls === 'desktop-dtc' ? 1 : 0)) : 0,
    // Research note rule 26: below 4 pt nothing survives 300 dpi dye-sub; presses hold 5 pt labels.
    minFontPt: art?.minFontPt ?? (desktop ? (dpi! >= 600 ? 4 : 5) : 5),
    minLineMm: art?.minLineMm ?? (desktop ? dot * 1.5 : 0.07),
    // A legible letter needs about 7 dots of height on a dot-matrix process.
    minMicrotextMm: desktop ? dot * 7 : cls === 'high-security' ? 0.15 : 0.2,
    colour: desktop ? 'rgb' : (art?.colourMode === 'RGB' ? 'rgb' : 'cmyk'),
    specPublished: !!art?.published,
  }
}

export type Availability =
  | { state: 'yes'; note?: string }
  /** Possible with an add-on module for this printer. */
  | { state: 'option'; note: string }
  /** Not confirmed either way; the supplier has to be asked. */
  | { state: 'ask'; note: string }
  | { state: 'no'; note: string }

export const MATERIAL_LABEL: Record<Material, string> = {
  pvc: 'PVC',
  composite: 'composite PVC/PET',
  petg: 'PETG',
  polycarbonate: 'polycarbonate',
  teslin: 'Teslin',
  eco: 'eco / recycled',
}

export function featureAvailability(f: SecurityFeature, route: Route, design?: Pick<Design, 'card' | 'features'>): Availability {
  if (design) {
    if (f.materials.length && !f.materials.includes(design.card.material)) {
      return { state: 'no', note: `Needs a ${f.materials.map((m) => MATERIAL_LABEL[m]).join(' or ')} card body. Yours is ${MATERIAL_LABEL[design.card.material]}.` }
    }
    const clash = f.conflicts.find((id) => design.features.includes(id))
    if (clash) return { state: 'no', note: `Cannot be combined with ${featureById(clash)?.name ?? clash}.` }
  }
  if (route.kind === 'undecided') return { state: 'yes' }
  const spec = routeSpec(route)
  const cls = spec.cls!
  // A supplier that lists the feature can make it, whatever its class usually offers.
  if (route.kind === 'manufacturer' && spec.manufacturer?.features.includes(f.id)) return { state: 'yes' }
  if (!f.routes.includes(cls)) {
    // Bureaus run the same machines sold as desktop printers, but none publishes a feature list
    // we could cite. So a feature those machines can make is "ask", never a silent yes or no.
    if (cls === 'bureau' && route.kind === 'generic' && (f.routes.includes('desktop-dtc') || f.routes.includes('desktop-retransfer'))) {
      return { state: 'ask', note: 'Print bureaus use the same kind of machines as desktop card printers, so some can do this. It depends on their equipment: ask before you order.' }
    }
    const where = f.routes.map((c) => ROUTE_CLASS_LABEL[c].toLowerCase())
    return { state: 'no', note: `Not possible with ${article(ROUTE_CLASS_LABEL[cls].toLowerCase())}. Available from: ${where.join('; ') || 'specialist suppliers'}.` }
  }
  if (route.kind === 'printer' && spec.printer) {
    const p = spec.printer
    const missing = f.needsPrinterFlags.filter((fl) => !p.flags.includes(fl))
    if (!missing.length) return { state: 'yes' }
    const optional = missing.filter((fl) => p.optionalFlags.includes(fl))
    if (optional.length === missing.length) {
      return { state: 'option', note: `The ${p.model} needs ${list(optional.map((fl) => PRINTER_FLAG_LABEL[fl]))}, sold as an option.` }
    }
    return { state: 'no', note: `The ${p.model} does not have ${list(missing.map((fl) => PRINTER_FLAG_LABEL[fl]))}.` }
  }
  if (route.kind === 'generic' && spec.desktop && f.needsPrinterFlags.length) {
    const needs = f.needsPrinterFlags.filter((fl) => !impliedByClass(cls).includes(fl))
    if (needs.length) return { state: 'option', note: `Only on printers with ${list(needs.map((fl) => PRINTER_FLAG_LABEL[fl]))}.` }
  }
  if (route.kind === 'manufacturer' && spec.manufacturer) {
    const m = spec.manufacturer
    if (m.features.includes(f.id)) return { state: 'yes' }
    if (m.featuresComplete) return { state: 'no', note: `${m.name} does not list this feature.` }
    return { state: 'ask', note: `${m.name} does not say publicly whether they offer this. Ask them.` }
  }
  return { state: 'yes' }
}

/** Flags every printer of a class has by definition. */
function impliedByClass(cls: RouteClass): PrinterFlag[] {
  if (cls === 'desktop-retransfer') return ['over-the-edge', 'k-resin']
  if (cls === 'desktop-dtc') return ['k-resin']
  if (cls === 'desktop-laser') return ['laser-engraving']
  return []
}

/** Technologies that are a keying arrangement on another card, and the cards that can carry them. */
const KEY_PROGRAMME_ON: Record<string, string[]> = {
  'desfire-custom-key': ['mifare-desfire-ev3', 'mifare-desfire-ev2'],
  'hid-seos-elite': ['hid-seos'],
}

export function techAvailability(t: CredentialTech, route: Route): Availability {
  if (route.kind === 'manufacturer') {
    const m = mfrById(route.id)
    if (m) {
      if (m.techs.includes(t.id)) return { state: 'yes' }
      // Key programmes are a service on top of a card the supplier already sells.
      const carrier = KEY_PROGRAMME_ON[t.id]?.find((id) => m.techs.includes(id))
      if (carrier) return { state: 'ask', note: `${m.name} supplies ${techById(carrier)?.name ?? carrier} cards. Ask whether they can encode them with keys that belong to your organisation.` }
      if (!m.techs.length) return { state: 'ask', note: `${m.name} does not publish which card technologies they supply. Ask them.` }
      return { state: 'ask', note: `${m.name} does not list ${t.name}. Ask whether they can source it.` }
    }
  }
  const spec = routeSpec(route)
  if (spec.desktop && t.physical.dtcPrintable === 'no' && (t.physical.thicknessMm ?? 0) > 1) {
    return { state: 'yes', note: 'This card is too thick for any desktop card printer. Print on a thin adhesive-backed card and stick it on, or choose the thin (ISO) version.' }
  }
  if (spec.cls === 'desktop-dtc' && t.physical.dtcPrintable !== 'good') {
    return {
      state: 'yes',
      note:
        t.physical.dtcPrintable === 'no'
          ? (t.physical.thicknessMm ?? 0) > 1
            ? 'This card is too thick for any desktop card printer. Print on a thin adhesive-backed card and stick it on, or choose the thin (ISO) version.'
            : 'Direct-to-card printers cannot print reliably on this card. Use a retransfer printer.'
          : 'Direct-to-card printing may show faint marks over the chip and antenna. Keep the photo and solid colours away from them, or use a retransfer printer.',
    }
  }
  return { state: 'yes' }
}

export interface RouteFit {
  route: Route
  key: string
  label: string
  cls: RouteClass
  /** Things this route cannot do, each with the reason. Empty means it can make the design. */
  blockers: string[]
  /** Things that need an optional module or a question to the supplier. */
  cautions: string[]
}

function fit(route: Route, design: Design): RouteFit {
  const spec = routeSpec(route)
  const blockers: string[] = []
  const cautions: string[] = []
  for (const id of design.features) {
    const f = featureById(id)
    if (!f) continue
    const a = featureAvailability(f, route, { card: design.card, features: design.features.filter((x) => x !== id) })
    if (a.state === 'no') blockers.push(`${f.name}: ${a.note}`)
    else if (a.state !== 'yes') cautions.push(`${f.name}: ${a.note}`)
  }
  for (const id of design.techs) {
    const t = techById(id)
    if (!t) continue
    const a = techAvailability(t, route)
    if (a.state === 'no') blockers.push(`${t.name}: ${a.note}`)
    else if (a.note) cautions.push(`${t.name}: ${a.note}`)
  }
  const mats = spec.printer?.materials ?? spec.manufacturer?.materials ?? []
  if (mats.length && !mats.includes(design.card.material)) {
    // Published material lists are rarely complete, so this is a question to ask, not a refusal.
    cautions.push(`Card body: ${MATERIAL_LABEL[design.card.material]} is not in the published list for ${spec.label}. Check before buying cards.`)
  }
  if (spec.manufacturer?.moq && design.quantity < spec.manufacturer.moq) {
    blockers.push(`Minimum order is ${spec.manufacturer.moq.toLocaleString()} cards; you want ${design.quantity.toLocaleString()}.`)
  }
  if (spec.printer && design.card.sides === 2 && !spec.printer.flags.includes('dual-sided')) {
    if (spec.printer.optionalFlags.includes('dual-sided')) cautions.push('Two-sided printing needs the dual-sided option (or flip each card by hand).')
    else cautions.push('This printer is single-sided; each card has to be turned over and fed again for the back.')
  }
  return { route, key: spec.key, label: spec.label, cls: spec.cls!, blockers, cautions }
}

/** Every known printer and supplier, with whether it can make the current design. */
export function allFits(design: Design): { printers: RouteFit[]; manufacturers: RouteFit[] } {
  return {
    printers: printers.map((p) => fit({ kind: 'printer', id: p.id }, design)),
    manufacturers: manufacturers.map((m) => fit({ kind: 'manufacturer', id: m.id }, design)),
  }
}

export function currentFit(design: Design): RouteFit | null {
  return design.route.kind === 'undecided' ? null : fit(design.route, design)
}

const list = (items: string[]) => (items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1])
const article = (s: string) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s
