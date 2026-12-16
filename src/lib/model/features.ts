// Adding a security feature to a design: the feature is recorded and, where the tool can draw
// it, its artwork is placed on the card. Pure functions, so every layout can be checked with
// every set of features in tests.

import { feature as featureById } from '../data'
import { tintElement } from './brand'
import { defaultHoloArt, featureElements, slotsFor, template as templateById } from './templates'
import type { Design, Element } from './types'

/** A secret mark, or a deliberate misspelling in microtext or in a hologram's lettering, is already on the card. */
export function hasPlantedError(design: Design): boolean {
  return [...design.sides.front, ...design.sides.back].some((el) => el.type === 'mark' || (el.type === 'microtext' && !!el.deliberateError.trim()) || (el.type === 'hologram' && !!el.art?.ringError?.trim()))
}

/** Add a feature and place whatever it draws. Does nothing if the design already has it. */
export function placeFeature(design: Design, id: string): void {
  if (design.features.includes(id)) return
  const f = featureById(id)
  if (!f) return
  design.features.push(id)
  // Details repeated on the back need a back; a hidden error already on the card needs no second one.
  if (f.generator === 'repeat' && (design.card.sides !== 2 || !['first_name', 'expires'].every((k) => design.fields.some((x) => x.key === k)))) return
  if (f.generator === 'mark' && hasPlantedError(design)) return
  if (f.generator) {
    const slots = slotsFor(design.template, design.card)
    for (const { side, el, toBack } of featureElements(f.generator, f.name, design.card, id, slots)) {
      el.feature = id
      if (f.generator === 'repeat' && el.type === 'text' && design.brand) el.font = design.brand.font
      if (design.brand) tintElement(el, design.brand)
      if (el.type === 'hologram' && f.placement === 'full-face') {
        el.shape = 'full-face'
        el.x = 0
        el.y = 0
        el.w = design.card.orientation === 'portrait' ? 53.98 : 85.6
        el.h = design.card.orientation === 'portrait' ? 85.6 : 53.98
        el.opacity = 0.35
      }
      // A custom hologram (made from a brief) starts with a design to edit; a stock one is
      // only a position, because its image is whatever the supplier's catalogue offers.
      if (el.type === 'hologram' && f.origin === 'brief') {
        const logo = !!design.brand?.logo
        if (el.shape === 'full-face') el.art = defaultHoloArt({ finish: 'transparent', background: 'wallpaper', backgroundEffect: 'rainbow', motif: 'none', flipText: '', ringText: '', wallpaperText: 'GENUINE' })
        else {
          el.art = defaultHoloArt({ motif: logo ? 'logo' : 'shield' })
          el.x -= 1.5
          el.y -= 1.5
          el.w = 16
          el.h = 16
        }
      }
      if (el.type === 'hologram' && el.shape !== 'full-face') {
        // A second patch must not land on top of the first.
        const taken = design.sides[side].filter((e) => e.type === 'hologram' && e.shape !== 'full-face')
        const hits = () => taken.some((e) => Math.abs(e.x - el.x) < Math.min(e.w, el.w) * 0.8 && Math.abs(e.y - el.y) < Math.min(e.h, el.h) * 0.8)
        for (let n = 0; n < 6 && hits(); n++) {
          if (el.x - el.w - 2 >= 3) el.x -= el.w + 2
          else el.y = Math.max(3, el.y - el.h - 2)
        }
      }
      if (f.generator === 'uv' && el.layer === 'uv' && id !== 'uv-multicolour') {
        // A second UV feature gets a different ink so the two are distinguishable.
        const used = new Set(design.sides[side].filter((e) => e.layer === 'uv').map((e) => e.uvInk))
        el.uvInk = (['UV-Blue', 'UV-Yellow', 'UV-Red', 'UV-Green'] as const).find((c) => !used.has(c)) ?? 'UV-Blue'
        if (used.size) el.y += 14
      }
      const list = design.sides[side]
      // Backgrounds are locked so they are not dragged by accident; select them in the list.
      if (toBack || (el.type === 'hologram' && el.shape === 'full-face')) el.locked = true
      if (toBack) {
        // At the very back, or directly above the item the layout names (a white panel, say).
        // Fine lines go above colour blends, a blend below everything else.
        const blend = (e: Element) => e.type === 'shape' && !!(e as Element & { fill2?: string | null }).fill2
        const at = slots.above ? list.findIndex((e) => e.name === slots.above) : -1
        let i = at + 1
        if (f.generator !== 'rainbow') while (i < list.length && blend(list[i]) && (at < 0 || !!list[i].feature)) i++
        list.splice(i, 0, el)
      } else list.push(el)
      // A long name must stop before the ghost photo, not run under it.
      if (f.generator === 'ghost' && slots.narrow) {
        for (const t of list) if (t.type === 'text' && slots.narrow.names.includes(t.name) && t.x < el.x) t.w = Math.min(t.w, slots.narrow.w)
      }
    }
  }
}

/** Take a feature off the design, with whatever it drew, and give back any room made for it. */
export function unplaceFeature(design: Design, id: string): void {
  const f = featureById(id)
  design.features = design.features.filter((x) => x !== id)
  for (const side of ['front', 'back'] as const) design.sides[side] = design.sides[side].filter((el) => el.feature !== id)
  const slots = slotsFor(design.template, design.card)
  const t = templateById(design.template)
  if (f?.generator === 'ghost' && slots.narrow && t && design.brand && !design.sides.front.some((el) => el.type === 'photo' && el.ghost)) {
    const fresh = t.front(design.card, design.brand)
    for (const el of design.sides.front) {
      const was = fresh.find((x) => x.name === el.name && x.type === 'text')
      // Only a width that still stands at the narrowed value is put back; one set by hand is left.
      if (was && el.type === 'text' && slots.narrow.names.includes(el.name) && Math.abs(el.w - slots.narrow.w) < 0.01) el.w = was.w
    }
  }
}
