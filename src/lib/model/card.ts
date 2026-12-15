// Card geometry. Dimensions follow ISO/IEC 7810 ID-1 (the "CR80" credit-card size) and the
// related parts for magnetic stripe and contact positions. Values are checked against the
// research notes in docs/research; see data/layout-rules.json for the citations.

import type { CardSpec, Design } from './types'

export const MM_PER_PT = 25.4 / 72
export const MM_PER_IN = 25.4

/** ISO/IEC 7810 ID-1 nominal size, long edge first. */
export const CR80 = { long: 85.6, short: 53.98, radius: 3.18, thickness: 0.76 }

export interface Size {
  w: number
  h: number
}

export function cardSize(card: CardSpec): Size {
  return card.orientation === 'landscape'
    ? { w: CR80.long, h: CR80.short }
    : { w: CR80.short, h: CR80.long }
}

export interface Zone {
  id: string
  label: string
  /** Why nothing important should be placed here. */
  reason: string
  x: number
  y: number
  w: number
  h: number
  side: 'front' | 'back' | 'both'
  /** `hole` is physically removed; `keepout` must stay free of critical content. */
  kind: 'hole' | 'keepout' | 'hardware'
}

/**
 * Map a rectangle given on a landscape card to the same physical place on a portrait card
 * (the card turned a quarter turn clockwise, so the landscape left edge becomes the top).
 */
function orient(card: CardSpec, r: { x: number; y: number; w: number; h: number }) {
  if (card.orientation === 'landscape') return r
  return { x: CR80.short - r.y - r.h, y: r.x, w: r.h, h: r.w }
}

/**
 * `orient` works in the front view. Seen from the back the card is flipped left to right, so
 * a zone that sits on the back swaps sides. On a landscape card the stripe spans the full
 * width and is unchanged; on a portrait card it moves to the other long edge.
 */
function mirrorX(card: CardSpec, r: { x: number; y: number; w: number; h: number }) {
  return { ...r, x: cardSize(card).w - r.x - r.w }
}

/** Standard lanyard slot, about 14 x 3 mm, centred on an edge. */
export const SLOT = { w: 14, h: 3, inset: 4.5 }

export interface TechPhysical {
  hasAntenna: boolean
  hasContactPad: boolean
  hasMagStripe: boolean
}

/**
 * Zones that follow from the card build: slot, contact chip, magnetic stripe. The editor draws
 * them on the technical layer and the checker warns when artwork collides with them.
 */
export function zones(card: CardSpec, tech: TechPhysical): Zone[] {
  const size = cardSize(card)
  const out: Zone[] = []
  if (card.slot !== 'none') {
    // "short-edge" puts the slot on a short edge, the usual choice for a portrait badge.
    const onTopEdgeIsShort = card.orientation === 'portrait'
    const top = (card.slot === 'short-edge') === onTopEdgeIsShort
    const r = top
      ? { x: (size.w - SLOT.w) / 2, y: SLOT.inset, w: SLOT.w, h: SLOT.h }
      : { x: SLOT.inset, y: (size.h - SLOT.w) / 2, w: SLOT.h, h: SLOT.w }
    out.push({
      id: 'slot',
      label: 'Lanyard slot',
      reason: 'This area is punched out. Keep text and the photo clear of it.',
      side: 'both',
      kind: 'hole',
      ...r,
    })
  }
  if (tech.hasContactPad) {
    // ISO/IEC 7816-2 contact field, with a margin for the module body around the contacts.
    out.push({
      id: 'contact',
      label: 'Contact chip',
      reason: 'The gold contact module sits here (ISO/IEC 7816-2). Keep text, photos and codes clear of it.',
      side: 'front',
      kind: 'hardware',
      ...orient(card, { x: 9.0, y: 17.9, w: 13.0, h: 12.0 }),
    })
  }
  if (tech.hasMagStripe) {
    // ISO/IEC 7811: three-track stripe area between about 5.5 and 15.8 mm from the top edge.
    out.push({
      id: 'magstripe',
      label: 'Magnetic stripe',
      reason: 'The stripe runs the full length of the back (ISO/IEC 7811). Anything placed here is hidden by it.',
      side: 'back',
      kind: 'hardware',
      ...mirrorX(card, orient(card, { x: 0, y: 4.0, w: CR80.long, h: 12.7 })),
    })
  }
  return out
}

/** Physical consequences of the chosen technologies, merged. */
export function techPhysical(design: Design, lookup: (id: string) => { physical: TechPhysical } | undefined): TechPhysical {
  const out = { hasAntenna: false, hasContactPad: false, hasMagStripe: false }
  for (const id of design.techs) {
    const t = lookup(id)
    if (!t) continue
    out.hasAntenna ||= t.physical.hasAntenna
    out.hasContactPad ||= t.physical.hasContactPad
    out.hasMagStripe ||= t.physical.hasMagStripe
  }
  return out
}

export const ptToMm = (pt: number) => pt * MM_PER_PT
export const mmToPt = (mm: number) => mm / MM_PER_PT
export const mmToIn = (mm: number) => mm / MM_PER_IN
