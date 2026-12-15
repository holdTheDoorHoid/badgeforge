// What stands between one person's record and a card that prints correctly.

import type { Design, PersonRecord } from '../model/types'
import { fieldsUsed, fillTemplate, layoutText, lookupPhoto, type PhotoSource } from '../render/elements'
import type { FontSet } from '../render/fonts'

/** Problems with one person's card, in plain words. Empty when the card is ready to print. */
export function personProblems(design: Design, p: PersonRecord, photos: Record<string, PhotoSource>, fonts: FontSet | null): string[] {
  const out: string[] = []
  const sides = design.card.sides === 2 ? (['front', 'back'] as const) : (['front'] as const)
  const els = sides.flatMap((s) => design.sides[s].filter((e) => !e.hidden).map((el) => ({ el, side: s })))
  const used = new Set(els.flatMap(({ el }) => fieldsUsed(el)))
  for (const f of design.fields) {
    if (f.required && used.has(f.key) && !p[f.key]?.trim()) out.push(`${f.label} is empty`)
  }
  const photoField = design.fields.find((f) => f.kind === 'photo')
  const portrait = design.sides.front.find((e) => e.type === 'photo' && !e.ghost && !e.hidden)
  if (photoField && used.has(photoField.key) && p[photoField.key]?.trim()) {
    const ph = lookupPhoto(photos, p[photoField.key])
    if (!ph) out.push(`photo “${p[photoField.key]}” not loaded`)
    else if (portrait && ph.w / (portrait.w / 25.4) < 300) out.push(`photo is only ${Math.round(ph.w / (portrait.w / 25.4))} dpi at print size`)
  }
  if (!fonts) return out
  const lost = new Set<string>()
  for (const { el, side } of els) {
    if (el.type !== 'text' || !fieldsUsed(el).length) continue
    const text = fillTemplate(el.text, { design, record: p })
    for (const ch of fonts.missing(el.font, el.weight, el.upper ? text.toUpperCase() : text)) lost.add(ch)
    const lay = layoutText(el, text, fonts)
    if (lay.overflow) out.push(`“${el.name}” does not fit its box`)
    // Text that shrinks to fit can end up too small to read at arm's length.
    else if (lay.minPt < el.size - 0.01 && lay.minPt < 5) out.push(`“${el.name}” shrinks to ${lay.minPt.toFixed(1)} pt to fit, too small to read`)
    // A long name must not run under the faded second photo.
    const ghost = design.sides[side].find((g) => g.type === 'photo' && g.ghost && !g.hidden && g.y < el.y + el.h && g.y + g.h > el.y && g.x > el.x)
    if (ghost && !el.rot && lay.lines.some((l) => el.x + l.x + l.width > ghost.x + 0.3)) out.push(`“${el.name}” runs into the ghost image`)
  }
  if (lost.size) out.push(`${lost.size === 1 ? 'letter' : 'letters'} the typeface cannot draw: ${[...lost].slice(0, 8).join(' ')}`)
  return out
}
