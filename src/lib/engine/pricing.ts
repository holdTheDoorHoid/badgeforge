// Price estimate. Every figure is a range with a stated basis; the result is a planning number
// to compare options and to sanity-check quotes, never a quotation.

import { feature as featureById, pricing, tech as techById, type PricePoint } from '../data'
import type { Basis, Design, Money } from '../model/types'
import { onsiteRoute, routeSpec, twoStage } from './routes'

export interface PriceLine {
  id: string
  label: string
  /** Per card. */
  perCard?: Money
  /** One-off, whatever the quantity. */
  setup?: Money
  note?: string
}

export interface Estimate {
  lines: PriceLine[]
  perCard: Money
  setup: Money
  /** perCard x quantity + setup. */
  total: Money
  /** total / quantity: what each card really costs once one-off charges are spread. */
  effectivePerCard: Money
  /** Printer purchase, shown separately. */
  hardware?: Money
  /** Lines with no public price. They are left out of the totals, so the totals are a floor. */
  unpriced: number
  quantity: number
  asOf: string
  /** Shown under the total: what is not included. */
  caveats: string[]
}

const WORST: Record<Basis, number> = { published: 0, derived: 1, estimate: 2 }
const worse = (a: Basis, b: Basis): Basis => (WORST[a] >= WORST[b] ? a : b)

export const zero = (): Money => ({ low: 0, high: 0, basis: 'published' })

export function add(a: Money, b: Money | undefined): Money {
  if (!b) return a
  return { low: a.low + b.low, high: a.high + b.high, basis: worse(a.basis, b.basis) }
}

export function times(a: Money, k: number): Money {
  return { low: a.low * k, high: a.high * k, basis: a.basis }
}

/** Interpolate between quantity break points on a log scale; flat beyond the ends. */
export function atQuantity(points: PricePoint[], q: number): { low: number; high: number } {
  const pts = [...points].sort((a, b) => a.q - b.q)
  if (!pts.length) return { low: 0, high: 0 }
  if (q <= pts[0].q) return pts[0]
  const last = pts[pts.length - 1]
  if (q >= last.q) return last
  const i = pts.findIndex((p) => p.q >= q)
  const a = pts[i - 1]
  const b = pts[i]
  const t = (Math.log(q) - Math.log(a.q)) / (Math.log(b.q) - Math.log(a.q))
  return { low: a.low + (b.low - a.low) * t, high: a.high + (b.high - a.high) * t }
}

function techPrice(p: { q100?: Money; q1000?: Money }, q: number): Money | undefined {
  const a = p.q100
  const b = p.q1000
  if (!a && !b) return undefined
  if (!a || !b) return (a ?? b)!
  const v = atQuantity(
    [
      { q: 100, low: a.low, high: a.high },
      { q: 1000, low: b.low, high: b.high },
    ],
    q,
  )
  return { ...v, basis: worse(a.basis, b.basis) }
}

export function estimate(design: Design): Estimate {
  const spec = routeSpec(design.route)
  const q = Math.max(1, design.quantity)
  const lines: PriceLine[] = []
  const caveats: string[] = []
  // With no route chosen, price as a commercial manufacturer run: the middle of the range.
  const cls = spec.cls ?? 'commercial'
  const two = twoStage(design)

  const base = pricing.base[cls]
  const priced = base.points.length > 0
  let baseMoney: Money | undefined = priced ? { ...atQuantity(base.points, q), basis: base.basis } : undefined
  let baseNote = base.note
  if (spec.printer?.costPerCard) {
    // A known printer: its own ribbon cost replaces the class average.
    baseMoney = spec.printer.costPerCard
    baseNote = spec.printer.costPerCard.note ?? `Ribbon${spec.cls === 'desktop-retransfer' ? ' and film' : ''} for the ${spec.printer.model}.`
  }
  lines.push({
    id: 'base',
    label: spec.desktop ? (cls === 'desktop-retransfer' ? 'Ribbon and film' : cls === 'desktop-laser' ? 'Running cost' : 'Ribbon or ink') : `${two ? 'Pre-printed card without names,' : 'Card'} printed ${design.card.sides === 2 ? 'both sides' : 'one side'}`,
    perCard: baseMoney,
    note: baseNote,
  })

  // The card itself. A card with a chip replaces the plain blank card rather than adding to it.
  const blank = pricing.blankCard
  const chips = design.techs
    .map((id) => techById(id))
    .filter((t): t is NonNullable<typeof t> => !!t)
    .map((t) => ({ t, price: techPrice(t.cardPrice, q) }))
  const firstPriced = chips.findIndex((c) => c.price)
  if (spec.desktop && firstPriced < 0) {
    lines.push({ id: 'blank', label: 'Blank card', perCard: blank, note: blank ? blank.note : 'No published price found.' })
  }
  chips.forEach(({ t, price }, i) => {
    if (!price) {
      lines.push({ id: `tech:${t.id}`, label: t.name, note: 'No published price found; ask for a quote.' })
      return
    }
    const replacesBlank = spec.desktop && i === firstPriced
    if (replacesBlank) {
      lines.push({ id: `tech:${t.id}`, label: `${t.name} blank card`, perCard: price, note: price.note })
      return
    }
    // Elsewhere the plain card is already in the price, so only the difference is added.
    const extra: Money = blank ? { low: Math.max(0, price.low - blank.high), high: Math.max(0, price.high - blank.low), basis: worse(price.basis, 'derived') } : price
    lines.push({
      id: `tech:${t.id}`,
      label: `${t.name} (extra over a plain card)`,
      perCard: extra,
      note: `Worked out from reseller prices for blank ${t.name} cards${blank ? ' less a plain card' : ''}. Factory prices for chip cards in volume are usually lower; ask for a quote.`,
    })
  })

  for (const id of design.features) {
    const f = featureById(id)
    if (!f) continue
    const line: PriceLine = { id: `feature:${id}`, label: f.name, perCard: f.cost.perCard, setup: f.cost.setup, note: f.cost.note }
    if (!f.cost.perCard && !f.cost.setup) line.note = f.cost.note ?? 'Quote only: suppliers do not publish a price for this.'
    if (q < f.minQuantity) line.note = `${line.note ? line.note + ' ' : ''}Normally only offered from about ${f.minQuantity.toLocaleString()} cards.`
    lines.push(line)
  }

  const site = two ? routeSpec(onsiteRoute(design)) : null
  if (site) {
    // Second stage: the organisation's own printer adds the names and photos.
    const siteCls = site.cls!
    const sb = pricing.base[siteCls]
    const money: Money | undefined = site.printer?.costPerCard ?? (sb.points.length ? { ...atQuantity(sb.points, q), basis: sb.basis } : undefined)
    lines.push({
      id: 'onsite',
      label: `Adding names and photos on site (${siteCls === 'desktop-retransfer' ? 'ribbon and film' : 'ribbon or ink'})`,
      perCard: money,
      note: `${site.printer?.costPerCard?.note ?? sb.note} The figure is the supplies cost for one full-colour side.`,
    })
  } else if (!spec.desktop && cls !== 'bureau') {
    const pz = pricing.personalisation
    lines.push({ id: 'personalisation', label: 'Printing each person’s name and photo', perCard: pz, note: pz ? pz.note : 'Quote only. Many organisations buy pre-printed cards and add names and photos on their own desktop printer.' })
  }

  let perCard = zero()
  let setup = zero()
  for (const l of lines) {
    perCard = add(perCard, l.perCard)
    setup = add(setup, l.setup)
  }
  const total = add(times(perCard, q), setup)
  const effectivePerCard = times(total, 1 / q)

  let hardware: Money | undefined
  if (spec.desktop && !design.ownsPrinter) {
    hardware = spec.printer?.price ?? pricing.printerHardware[cls]
  }
  if (site && !design.ownsPrinter) hardware = site.printer?.price ?? pricing.printerHardware[site.cls!]

  caveats.push('Shipping, taxes and reader or software costs are not included.')
  if (lines.some((l) => !l.perCard && !l.setup)) caveats.push('Items marked "quote only" have no public price and are not in the total, so the real cost is higher.')
  if (two) caveats.push('Cards are made in two stages: the supplier’s price is for cards without names, and the on-site line is your own printing.')
  if (design.route.kind === 'undecided') caveats.push('No production route chosen yet, so this assumes a card manufacturer.')

  const unpriced = lines.filter((l) => !l.perCard && !l.setup).length
  return { lines, perCard, setup, total, effectivePerCard, hardware, unpriced, quantity: q, asOf: pricing.asOf, caveats }
}

/** The one-line cost shown in summaries: says so when part or all of the cost is unknown. */
export function headline(e: Estimate): string {
  if (e.total.high === 0) return e.unpriced ? 'Quote only' : '$0.00'
  // With most of the lines unpriced, a figure would read as the price when it is a small part of it.
  if (e.unpriced > e.lines.length - e.unpriced) return 'Quote only'
  return formatMoney(e.effectivePerCard, { perCard: true }) + (e.unpriced ? ' + quotes' : '')
}

export function formatMoney(m: Money | undefined, opts: { perCard?: boolean } = {}): string {
  if (!m) return 'Quote only'
  const digits = opts.perCard ? 2 : 0
  const fmt = (v: number) =>
    v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: v < 10 && opts.perCard ? 2 : digits, maximumFractionDigits: v < 10 && opts.perCard ? 2 : digits })
  if (m.low === 0 && m.high === 0) return 'No extra cost'
  if (Math.abs(m.high - m.low) < (opts.perCard ? 0.005 : 0.5)) return fmt(m.low)
  return `${fmt(m.low)}–${fmt(m.high)}`
}

export const BASIS_LABEL: Record<Basis, string> = {
  published: 'From published price lists',
  derived: 'Worked out from published prices',
  estimate: 'Industry estimate; expect quotes to vary',
}
