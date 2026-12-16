// Design checks. Each check is tied to a rule in data/layout-rules.json, which holds the
// wording, the reason and the source. Checks never block; they explain and, where the fix is
// mechanical, offer to apply it.

import { rule as ruleById, tech as techById, feature as featureById } from '../data'
import { FONTS, fontLabel, isCustomFont } from '../render/fonts'
import { cardSize, techPhysical, zones } from '../model/card'
import type { Design, Element, SideId } from '../model/types'
import { barcode, SYMBOLOGIES } from '../gen/barcode'
import { addedOnSite, fieldsUsed, fillTemplate, layoutText } from '../render/elements'
import type { FontSet } from '../render/fonts'
import { contrast, luminance, mix } from '../render/colour'
import { featureAvailabilityIn, madeInCard, onsiteRoute, routeSpec, twoStage } from './routes'

export interface Issue {
  rule: string
  severity: 'error' | 'warning' | 'tip'
  message: string
  rationale: string
  side?: SideId
  elementId?: string
  /** A one-click repair. Returns the changed design. */
  fix?: { label: string; apply: (d: Design) => Design }
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Round up to two decimals, so a suggested minimum is never a hair below the limit. */
const up2 = (v: number) => Math.ceil(v * 100 - 1e-6) / 100

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** Axis-aligned bounds of an element, allowing for rotation. */
export function bounds(el: Element): Box {
  if (!el.rot) return { x: el.x, y: el.y, w: el.w, h: el.h }
  const r = (el.rot * Math.PI) / 180
  const c = Math.abs(Math.cos(r))
  const s = Math.abs(Math.sin(r))
  const w = el.w * c + el.h * s
  const h = el.w * s + el.h * c
  return { x: el.x + el.w / 2 - w / 2, y: el.y + el.h / 2 - h / 2, w, h }
}

export { contrast }

/** Clear space, in mm, between factory print and anything added on site (see rule `onsite-registration`). */
const CLEARANCE = 2
/** Foils built into the card body, below the surface, which can be printed over. */
const EMBEDDED_FOIL = new Set(['embedded-holographic-foil', 'embedded-hologram-pc'])

/** Whether a point lies inside an element's own outline (its box or ellipse, allowing for rotation). */
function covers(el: Element, px: number, py: number): boolean {
  const cx = el.x + el.w / 2
  const cy = el.y + el.h / 2
  const r = (-(el.rot || 0) * Math.PI) / 180
  const dx = (px - cx) * Math.cos(r) - (py - cy) * Math.sin(r)
  const dy = (px - cx) * Math.sin(r) + (py - cy) * Math.cos(r)
  if (el.type === 'shape' && el.shape === 'ellipse') return (dx / (el.w / 2)) ** 2 + (dy / (el.h / 2)) ** 2 <= 1
  return Math.abs(dx) <= el.w / 2 && Math.abs(dy) <= el.h / 2
}

/** Background elements may run to the edge; content elements must respect the safe area. */
function isBackground(el: Element, w: number, h: number): boolean {
  if (el.type === 'guilloche' || el.type === 'pattern' || el.type === 'hologram' || el.type === 'microtext' || el.type === 'mark') return true
  if (el.layer === 'uv') return true
  if (el.type === 'shape') return true
  if (el.type === 'image') return el.w * el.h > 0.5 * w * h
  return false
}

function update(d: Design, side: SideId, id: string, patch: Partial<Element>): Design {
  return { ...d, sides: { ...d.sides, [side]: d.sides[side].map((el) => (el.id === id ? ({ ...el, ...patch } as Element) : el)) } }
}

export function lint(design: Design, fonts: FontSet | null): Issue[] {
  const out: Issue[] = []
  const { w, h } = cardSize(design.card)
  const spec = routeSpec(design.route)
  const two = twoStage(design)
  const siteSpec = two ? routeSpec(onsiteRoute(design)) : spec
  /** The factory-printed colour under a point: the topmost solid block covering it, or white card. */
  const shellAt = (els: Element[], px: number, py: number): string => {
    let c = '#ffffff'
    for (const u of els) {
      if (u.type !== 'shape' || u.shape === 'line' || !u.fill || u.layer !== 'art' || u.opacity <= 0.5 || addedOnSite(u, design)) continue
      if (covers(u, px, py)) c = u.fill2 ? mix(u.fill, u.fill2, 0.5) : u.fill
    }
    return c
  }
  /** Factory-printed line work or tint under a point, below item `upto`, unless a solid block covers it. */
  const lineWorkAt = (els: Element[], upto: number, px: number, py: number): string | null => {
    let name: string | null = null
    for (let i = 0; i < upto; i++) {
      const u = els[i]
      if (u.layer !== 'art' || addedOnSite(u, design) || !covers(u, px, py)) continue
      if (u.type === 'shape' && u.shape !== 'line' && u.fill && u.opacity > 0.5 && !u.fill2) name = null
      else if (u.type === 'guilloche' || u.type === 'pattern' || u.type === 'microtext' || (u.type === 'shape' && u.fill && (u.fill2 || u.opacity <= 0.5) && luminance(u.fill) < 0.97)) name = u.name
    }
    return name
  }
  const push = (ruleId: string, extra: Omit<Issue, 'rule' | 'severity' | 'message' | 'rationale'> & { message?: string; severity?: Issue['severity']; rationale?: string }) => {
    const r = ruleById(ruleId)
    out.push({
      rule: ruleId,
      severity: extra.severity ?? r?.severity ?? 'warning',
      message: extra.message ?? r?.message ?? ruleId,
      rationale: extra.rationale ?? r?.rationale ?? '',
      side: extra.side,
      elementId: extra.elementId,
      fix: extra.fix,
    })
  }

  const phys = techPhysical(design, techById)
  const zs = zones(design.card, phys)
  const sides: SideId[] = design.card.sides === 2 ? ['front', 'back'] : ['front']
  const fontsUsed = new Set<string>()
  let mainPhoto: Element | null = null

  for (const side of sides) {
    const els = design.sides[side].filter((el) => !el.hidden)
    els.forEach((el, index) => {
      const b = bounds(el)
      const bg = isBackground(el, w, h)
      const label = `"${el.name}"`
      // In two-stage production, what is added on site is judged by the on-site printer.
      const site = two && addedOnSite(el, design)
      const es = site ? siteSpec : spec

      // A foil patch is meant to overlap the portrait. Over a code or a line of text it gets in the way.
      if (el.type === 'hologram' && el.shape !== 'full-face') {
        const code = els.find((o) => o.type === 'barcode' && overlap(b, bounds(o)) > 0.5)
        const words = els.find((o) => o.type === 'text' && o.layer !== 'uv' && overlap(b, bounds(o)) > 0.25 * bounds(o).w * bounds(o).h)
        if (code)
          push('hologram-over-content', {
            side,
            elementId: el.id,
            severity: 'error',
            message: `${label} covers part of "${code.name}". A scanner cannot read a code through foil; move one of them.`,
            rationale: 'Reflective foil scatters the scanner’s light, so the part of a code underneath it reads as noise.',
          })
        else if (words)
          push('hologram-over-content', {
            side,
            elementId: el.id,
            severity: 'warning',
            message: `${label} covers much of "${words.name}". Text under foil is hard to read at a glance; overlap the corner of the portrait instead.`,
            rationale: 'A hologram protects the portrait by overlapping it. Over text it hides what a checker needs to read.',
          })
      }

      // --- Edges: safe area and bleed ----------------------------------------------------
      if (!bg) {
        const edge = Math.min(b.x, b.y, w - (b.x + b.w), h - (b.y + b.h))
        if (edge < 2 - 1e-6 || edge < es.safeMm - 1e-6) {
          const hard = edge < 2 - 1e-6
          push(hard ? 'safe-margin-hard' : 'safe-margin', {
            side,
            elementId: el.id,
            message: edge < 0 ? `${label} runs off the edge of the card. Keep it at least ${es.safeMm.toFixed(1)} mm in.` : `${label} is ${edge.toFixed(1)} mm from the card edge. Keep it at least ${hard ? '2.0' : es.safeMm.toFixed(1)} mm in.`,
            fix: {
              label: 'Move it inside the safe area',
              apply: (d) => {
                const m = es.safeMm
                const nw = Math.min(el.w, w - 2 * m)
                const nh = Math.min(el.h, h - 2 * m)
                return update(d, side, el.id, { w: nw, h: nh, x: Math.min(Math.max(el.x, m), w - m - nw), y: Math.min(Math.max(el.y, m), h - m - nh), rot: 0 })
              },
            },
          })
        }
      } else if (el.type === 'shape' && el.fill && es.bleedMm > 0 && el.layer === 'art') {
        // A colour block that touches the cut line must continue into the bleed, or a white
        // sliver shows when the cutter drifts.
        const touches = (v: number, lim: number) => Math.abs(v - lim) < 0.6 || (lim === 0 ? v < 0 && v > -es.bleedMm + 0.01 : v > lim && v < lim + es.bleedMm - 0.01)
        const past = b.x < -0.6 || b.y < -0.6 || b.x + b.w > w + 0.6 || b.y + b.h > h + 0.6
        const short =
          (touches(b.x, 0) && b.x > -es.bleedMm + 0.01) ||
          (touches(b.y, 0) && b.y > -es.bleedMm + 0.01) ||
          (touches(b.x + b.w, w) && b.x + b.w < w + es.bleedMm - 0.01) ||
          (touches(b.y + b.h, h) && b.y + b.h < h + es.bleedMm - 0.01)
        // A plain block that already runs off the card is stretched to the supplier's bleed when
        // the files are made, so only a block that stops at the edge needs the owner's attention.
        const stops = Math.abs(b.x) < 0.6 && b.x > -0.01 || Math.abs(b.y) < 0.6 && b.y > -0.01 || Math.abs(b.x + b.w - w) < 0.6 && b.x + b.w < w + 0.01 || Math.abs(b.y + b.h - h) < 0.6 && b.y + b.h < h + 0.01
        if (short && !el.rot && (stops || el.shape !== 'rect')) {
          push('bleed', {
            side,
            elementId: el.id,
            message: past ? `${label} runs past the card edge, but not as far as the ${es.bleedMm} mm bleed that ${es.label} asks for.` : `${label} stops at the card edge. Extend it ${es.bleedMm} mm past the edge so no white shows after cutting.`,
            fix: {
              label: 'Extend into the bleed',
              apply: (d) => {
                const bl = es.bleedMm
                let { x, y } = el
                let x2 = el.x + el.w
                let y2 = el.y + el.h
                if (touches(x, 0)) x = -bl
                if (touches(y, 0)) y = -bl
                if (touches(x2, w)) x2 = w + bl
                if (touches(y2, h)) y2 = h + bl
                return update(d, side, el.id, { x, y, w: x2 - x, h: y2 - y })
              },
            },
          })
        }
      }

      // --- Added on site, over the factory print -----------------------------------------
      if (site && el.layer !== 'uv' && (el.type === 'text' || el.type === 'photo' || el.type === 'barcode')) {
        const colour = el.type === 'photo' ? null : el.color
        // Sample the factory print under the middle and towards the corners of the item.
        const k = el.type === 'photo' && el.shape === 'ellipse' ? 0.3 : 0.15
        const pts = [[0.5, 0.5], [k, k], [1 - k, k], [k, 1 - k], [1 - k, 1 - k]].map(([u, v]) => [b.x + b.w * u, b.y + b.h * v])
        const under = pts.map(([px, py]) => shellAt(els, px, py))
        const darkest = under.reduce((a, c) => (luminance(c) < luminance(a) ? c : a))
        const window: Issue['fix'] = {
          label: colour && luminance(colour) > 0.45 ? 'Make it black on a white window' : 'Leave a white window for it',
          apply: (d) => {
            // Thales' example keep-out between pre-printed data and dye-sublimation print.
            const g = CLEARANCE
            const win = {
              id: `w${el.id}`,
              name: `Window for ${el.name}`,
              type: 'shape',
              shape: el.type === 'photo' && el.shape === 'ellipse' ? 'ellipse' : 'rect',
              x: el.x - g,
              y: el.y - g,
              w: el.w + 2 * g,
              h: el.h + 2 * g,
              rot: el.rot,
              layer: 'art',
              opacity: 1,
              fill: '#ffffff',
              fill2: null,
              stroke: null,
              strokeW: 0.25,
              radius: el.type === 'photo' ? (el.shape === 'rounded' ? Math.min(el.w, el.h) * 0.08 + g : 0) : 0.8,
            } as Element
            const list = d.sides[side].filter((x) => x.id !== win.id)
            const at = list.findIndex((x) => x.id === el.id)
            list.splice(Math.max(0, at), 0, win)
            const recoloured = colour && luminance(colour) > 0.45 ? list.map((x) => (x.id === el.id ? ({ ...x, color: '#000000', tint: undefined } as Element) : x)) : list
            return { ...d, sides: { ...d.sides, [side]: recoloured } }
          },
        }
        if (colour && luminance(colour) > 0.45) {
          const onlyCategory = el.type === 'text' && fieldsUsed(el).every((f) => f === 'category')
          push('onsite-light-ink', {
            side,
            elementId: el.id,
            message: `${label} is light lettering that is added on site. A card printer’s colour ribbon has no white, so it cannot print a light colour on top of a darker factory colour.`,
            fix: onlyCategory
              ? { label: 'Print it at the factory as fixed wording', apply: (d) => update(d, side, el.id, { text: fillTemplate((el as { text: string }).text, { design: d }) } as Partial<Element>) }
              : window,
          })
        } else if (luminance(darkest) < 0.82 && (el.type === 'photo' || luminance(colour!) > 0.12)) {
          push('onsite-over-colour', {
            side,
            elementId: el.id,
            message: `${label} is added on site over a factory-printed colour. A card printer can only darken what is already there, so ${el.type === 'photo' ? 'the photo' : 'it'} needs a blank space.`,
            fix: window,
          })
        }
        if (el.type === 'photo' && !el.ghost && !out.some((i) => i.elementId === el.id && i.rule === 'onsite-over-colour')) {
          const lines = pts.map(([px, py]) => lineWorkAt(els, index, px, py)).find((n) => n)
          if (lines) {
            push('onsite-over-colour', {
              side,
              elementId: el.id,
              message: `${label} is added on site over the factory-printed "${lines}". A card printer can only darken what is already there, so the photo needs a blank space.`,
              fix: window,
            })
          }
        }
        const foil = els.find((u) => u.type === 'hologram' && !u.hidden && !addedOnSite(u, design) && u.shape !== 'full-face' && !EMBEDDED_FOIL.has(u.feature ?? '') && overlap(b, bounds(u)) > 1)
        if (foil) push('onsite-over-foil', { side, elementId: el.id, message: `${label} is added on site and overlaps "${foil.name}". If that is stamped onto the card surface at the factory, keep on-site printing clear of it.` })
        // Room for the two prints to drift: is there factory colour within the clearance?
        if (!out.some((i) => i.elementId === el.id && (i.rule === 'onsite-light-ink' || i.rule === 'onsite-over-colour'))) {
          const c = CLEARANCE - 0.1
          const at = (px: number, py: number) => shellAt(els, Math.min(Math.max(px, 0.2), w - 0.2), Math.min(Math.max(py, 0.2), h - 0.2))
          const here = at(b.x + b.w / 2, b.y + b.h / 2)
          const ring = [[b.x - c, b.y + b.h / 2], [b.x + b.w + c, b.y + b.h / 2], [b.x + b.w / 2, b.y - c], [b.x + b.w / 2, b.y + b.h + c], [b.x - c, b.y - c], [b.x + b.w + c, b.y - c], [b.x - c, b.y + b.h + c], [b.x + b.w + c, b.y + b.h + c]]
          if (ring.some(([px, py]) => at(px, py) !== here)) {
            push('onsite-registration', { side, elementId: el.id, message: `${label} is added on site within ${CLEARANCE} mm of a factory-printed colour. The two prints can drift apart, so leave more room if you can.` })
          }
        }
      }

      // --- Hardware zones ---------------------------------------------------------------
      for (const z of zs) {
        if (z.side !== 'both' && z.side !== side) continue
        const zx = side === 'back' && z.side === 'both' ? w - z.x - z.w : z.x
        // A factory prints and laminates the sheet before the chip cavity is milled, and the stripe
        // is part of the overlay, so backgrounds run straight under both. A card printer cannot.
        const underIsFine = bg && z.kind === 'hardware' && !es.desktop && design.route.kind !== 'undecided'
        if (overlap(b, { x: zx, y: z.y, w: z.w, h: z.h }) > 0.5 && (!bg || z.kind === 'hardware') && !underIsFine && el.type !== 'hologram') {
          push('zone-collision', { side, elementId: el.id, message: `${label} overlaps the ${z.label.toLowerCase()}. ${z.reason}` })
        }
      }

      // --- Per-type checks --------------------------------------------------------------
      if (el.type === 'text' && fonts) {
        fontsUsed.add(el.font)
        const lay = layoutText(el, fillTemplate(el.text, { design }), fonts)
        const variable = fieldsUsed(el).length > 0
        if (el.layer !== 'uv') {
          if (lay.minPt < es.minFontPt - 0.01) {
            push('text-min-size', {
              side,
              elementId: el.id,
              severity: 'error',
              message: `${label} is ${lay.minPt.toFixed(1)} pt. ${es.label === 'Not decided yet' ? 'Most processes' : es.label} cannot print text below ${es.minFontPt} pt legibly.`,
              fix: { label: `Set to ${variable ? Math.max(6, es.minFontPt) : es.minFontPt} pt`, apply: (d) => update(d, side, el.id, { size: variable ? Math.max(6, es.minFontPt) : es.minFontPt, shrink: false }) },
            })
          } else if (variable && lay.minPt < 6 - 0.01) {
            push('text-data-size', { side, elementId: el.id, message: `${label} prints at ${lay.minPt.toFixed(1)} pt. Personal data should be at least 6 pt.` })
          }
          if (fieldsUsed(el).some((k) => k === 'first_name' || k === 'last_name' || k === 'name') && lay.minPt < 7 - 0.01) {
            push('name-size', { side, elementId: el.id, message: `The name in ${label} prints at ${lay.minPt.toFixed(1)} pt. Names should be 7 pt or larger, the bigger the better.` })
          }
          // Contrast against whatever sits beneath the middle of the text.
          const cx = b.x + b.w / 2
          const cy = b.y + b.h / 2
          let under = '#ffffff'
          for (let i = 0; i < index; i++) {
            const u = els[i]
            if (u.type === 'shape' && u.fill && u.layer === 'art' && u.opacity > 0.5) {
              const ub = bounds(u)
              if (cx >= ub.x && cx <= ub.x + ub.w && cy >= ub.y && cy <= ub.y + ub.h) under = u.fill
            }
          }
          const ratio = contrast(el.color, under)
          const large = el.size >= 18 || (el.size >= 14 && el.weight >= 600)
          if (ratio < (large ? 3 : 4.5)) {
            const better = contrast('#000000', under) >= contrast('#ffffff', under) ? '#000000' : '#ffffff'
            push('text-contrast', {
              side,
              elementId: el.id,
              message: `${label} has a contrast of ${ratio.toFixed(1)}:1 against its background. Aim for ${large ? '3' : '4.5'}:1 or more.`,
              fix: { label: `Make the text ${better === '#000000' ? 'black' : 'white'}`, apply: (d) => update(d, side, el.id, { color: better }) },
            })
          }
          if (es.desktop && el.layer !== 'k' && /^#(0[0-9a-f]|1[0-9a-f]|2[0-9a-f]){3}$/i.test(el.color) && under === '#ffffff' && el.size <= 9) {
            push('k-black', {
              side,
              elementId: el.id,
              fix: { label: 'Use the black (K) panel', apply: (d) => update(d, side, el.id, { color: '#000000', layer: 'k' }) },
              message: `${label} is small dark text. Printing it with the resin black (K) panel gives sharper edges than mixing it from colour.`,
            })
          }
        }
        if (isCustomFont(el.font) && !fonts.hasFace(el.font)) {
          push('font-not-here', {
            side,
            elementId: el.id,
            severity: 'error',
            message: `${label} is set in ${fontLabel(el.font)}, a font that is not on this computer. It is drawn in Inter until you upload the font again or choose another typeface.`,
            rationale: 'A font you upload stays in the browser it was uploaded to. A design opened on another computer, or after the font was removed, records only the name.',
            fix: { label: 'Use Inter', apply: (d) => update(d, side, el.id, { font: 'inter' } as Partial<Element>) },
          })
        }
        const lost = fonts.missing(el.font, el.weight, fillTemplate(el.text, { design }))
        if (lost.length) {
          // Only a face that is loaded can be vouched for; Inter is always loaded and covers the most.
          const other = FONTS.filter((f) => fonts.hasFace(f.id)).sort((a, b) => Number(b.id === 'inter') - Number(a.id === 'inter')).find((f) => f.id !== el.font && fonts.missing(f.id, el.weight, fillTemplate(el.text, { design })).length === 0)
          push('letters-missing', {
            side,
            elementId: el.id,
            severity: 'error',
            message: `${label} uses ${lost.length === 1 ? 'a letter' : 'letters'} the typeface cannot draw: ${lost.slice(0, 8).join(' ')}. ${lost.length === 1 ? 'It' : 'They'} would print as empty boxes.`,
            rationale: 'Each typeface covers a limited set of scripts. A letter it lacks is drawn as an empty box, in the preview and in every exported file.',
            fix: other ? { label: `Use ${other.label}`, apply: (d) => update(d, side, el.id, { font: other.id } as Partial<Element>) } : undefined,
          })
        }
        if (lay.overflow) {
          push('text-overflow', { side, elementId: el.id, message: `The sample text in ${label} does not fit its box. Long names will be cut off or run into other items.` })
        }
      }

      if (el.type === 'photo' && !el.ghost) {
        if (!mainPhoto || el.w * el.h > mainPhoto.w * mainPhoto.h) mainPhoto = el
        // Anything drawn later that covers the face.
        for (let i = index + 1; i < els.length; i++) {
          const o = els[i]
          if (o.layer === 'uv' || o.type === 'hologram' || (o.type === 'photo' && o.ghost) || o.type === 'microtext' || o.opacity < 0.5) continue
          if (overlap(b, bounds(o)) > 0.08 * b.w * b.h) {
            push('photo-overlap', { side, elementId: o.id, message: `"${o.name}" covers part of the portrait. Nothing opaque should overlap the face.` })
          }
        }
      }

      if (el.type === 'barcode') {
        const value = fillTemplate(el.value, { design })
        const bc = barcode(el.symbology, value, el.w, el.h)
        const sym = SYMBOLOGIES.find((s) => s.id === el.symbology)
        if (bc.error) {
          push('barcode-invalid', { side, elementId: el.id, severity: 'error', message: `${label} cannot be generated: ${bc.error}.` })
        } else {
          const minModule = es.dpi ? (25.4 / es.dpi) * 3 : 0.25
          if (bc.moduleMm < minModule - 1e-6) {
            push('barcode-module', { side, elementId: el.id, message: `The cells of ${label} are ${bc.moduleMm.toFixed(2)} mm wide. Scanners need about ${minModule.toFixed(2)} mm or more; enlarge the code or shorten its content.` })
          }
          // Quiet zone: clear space around the symbol, measured in modules.
          const quiet = (el.symbology === 'qrcode' ? 4 : el.symbology === 'azteccode' ? 0 : sym?.twoD ? 2 : 10) * bc.moduleMm
          if (quiet > 0) {
            const sb = { x: el.x + bc.x - quiet, y: el.y + bc.y - (sym?.twoD ? quiet : 0), w: bc.w + 2 * quiet, h: bc.h + (sym?.twoD ? 2 * quiet : 0) }
            const crowd = els.find((o) => o !== el && !isBackground(o, w, h) && overlap(sb, bounds(o)) > 0.01)
            if (crowd || sb.x < 0 || sb.y < 0 || sb.x + sb.w > w || sb.y + sb.h > h) {
              push('barcode-quiet-zone', { side, elementId: el.id, message: `${label} needs ${quiet.toFixed(1)} mm of clear space around it${crowd ? `; "${crowd.name}" is too close` : ''}.` })
            }
          }
          if (el.layer !== 'k' || el.color.toLowerCase() !== '#000000') {
            push('barcode-black', {
              side,
              elementId: el.id,
              fix: { label: 'Print in pure black', apply: (d) => update(d, side, el.id, { color: '#000000', layer: 'k' }) },
            })
          }
        }
      }

      if (el.type === 'microtext' && el.heightMm < es.minMicrotextMm - 1e-6) {
        push('microtext-size', {
          side,
          elementId: el.id,
          message: `${label} is ${el.heightMm.toFixed(2)} mm high. ${es.desktop ? `At ${es.dpi} dpi a letter needs about ${up2(es.minMicrotextMm).toFixed(2)} mm to hold together` : `This process holds microtext down to about ${up2(es.minMicrotextMm).toFixed(2)} mm`}; smaller will fill in.`,
          fix: { label: `Set to ${up2(es.minMicrotextMm).toFixed(2)} mm`, apply: (d) => update(d, side, el.id, { heightMm: up2(es.minMicrotextMm), h: Math.max(el.h, es.minMicrotextMm * 2) }) },
        })
      }

      if ((el.type === 'guilloche' || el.type === 'pattern') && el.strokeW < es.minLineMm - 1e-6) {
        push('line-weight', {
          side,
          elementId: el.id,
          message: `The lines of ${label} are ${el.strokeW.toFixed(2)} mm. The thinnest reliable line here is about ${es.minLineMm.toFixed(2)} mm.`,
          fix: { label: `Set to ${up2(es.minLineMm).toFixed(2)} mm`, apply: (d) => update(d, side, el.id, { strokeW: up2(es.minLineMm) }) },
        })
      }

      // Plain lines and outlines obey the same limit as pattern lines.
      if (el.type === 'shape' && el.layer !== 'uv' && el.stroke && el.strokeW > 0 && el.strokeW < es.minLineMm - 1e-6) {
        push('line-weight', {
          side,
          elementId: el.id,
          message: `The ${el.shape === 'line' ? 'line' : 'outline of'} ${label} is ${el.strokeW.toFixed(2)} mm thick. The thinnest reliable line here is about ${up2(es.minLineMm).toFixed(2)} mm.`,
          fix: { label: `Set to ${up2(es.minLineMm).toFixed(2)} mm`, apply: (d) => update(d, side, el.id, { strokeW: up2(es.minLineMm) }) },
        })
      }

      // A placed picture with too few pixels for its printed size.
      if (el.type === 'image' && design.assets[el.asset] && !/svg/i.test(design.assets[el.asset].mime)) {
        const a = design.assets[el.asset]
        const scale = el.fit === 'cover' ? Math.max(el.w / a.w, el.h / a.h) : Math.min(el.w / a.w, el.h / a.h)
        const ppi = scale > 0 ? 25.4 / scale : Infinity
        const want = es.dpi ?? 300
        if (ppi < want * 0.6) {
          push('image-resolution', {
            side,
            elementId: el.id,
            severity: 'warning',
            message: `${label} is a ${a.w} × ${a.h} pixel picture printed ${el.w.toFixed(0)} mm wide, which is ${Math.round(ppi)} pixels per inch. ${es.dpi ? `${es.label} prints ${es.dpi} dots per inch` : 'Card printers work at 300 dots per inch and presses finer still'}, so it will look soft or blocky. Use a larger file, or the logo as an SVG.`,
            rationale: 'A picture cannot be printed sharper than the pixels it has. Vector artwork (SVG) stays sharp at any size.',
          })
        }
      }

      if (el.type === 'image' && !design.assets[el.asset]) {
        push('image-missing', { side, elementId: el.id, severity: 'error', message: `${label} has no image. Choose a file or remove it.` })
      }
    })
  }

  // --- Whole-design checks ------------------------------------------------------------------
  const front = design.sides.front
  const photo = mainPhoto as Element | null
  // A day visitor pass or a temporary pass may reasonably carry no portrait.
  const passKind = design.kind ?? 'staff'
  if (!photo) {
    if (passKind === 'staff' || passKind === 'contractor') push('photo-missing', {})
  } else {
    if (photo.w < 26 - 1e-6 || photo.h < 32 - 1e-6) {
      push('photo-min-size', {
        elementId: photo.id,
        side: 'front',
        message: `The portrait is ${photo.w.toFixed(1)} × ${photo.h.toFixed(1)} mm. Make it at least 26 × 32 mm so the wearer can be recognised.`,
      })
    }
    const ratio = photo.w / photo.h
    if (ratio < 0.7 || ratio > 0.85) {
      push('photo-aspect', { elementId: photo.id, side: 'front', message: `The portrait box is ${ratio.toFixed(2)} wide for its height. Head-and-shoulders photos fit a box of about 0.75 (3:4).` })
    }
  }
  const all = [...front, ...(design.card.sides === 2 ? design.sides.back : [])]
  const used = new Set(all.flatMap(fieldsUsed))
  // A numbered visitor pass that is handed out and collected each day carries no dates by design.
  const reusable = passKind === 'visitor' && !design.fields.some((f) => f.kind === 'date')
  if (!reusable && !['expires', 'valid_date', 'valid_to'].some((k) => used.has(k))) push('expiry-missing', {})
  if (!used.has('card_id') && !used.has('badge_no')) push('serial-missing', {})
  if (fontsUsed.size > 2) push('typefaces', { message: `The design uses ${fontsUsed.size} typefaces. Two is the most a card can carry before it looks cluttered.` })

  // Layers the chosen route cannot print.
  if (design.route.kind !== 'undecided') {
    const uvFeature = ['uv-ink', 'uv-multicolour'].map(featureById).find((f) => f)
    const hasUv = all.some((el) => el.layer === 'uv' && !el.hidden)
    if (hasUv && uvFeature) {
      const a = featureAvailabilityIn(design, uvFeature)
      if (a.state === 'no') push('layer-unsupported', { severity: 'error', message: `The design has UV ink artwork, but ${spec.label} cannot print it. ${a.note}` })
    }
  }
  if (design.route.kind !== 'undecided') {
    for (const id of design.features) {
      const f = featureById(id)
      if (!f) continue
      const a = featureAvailabilityIn(design, f)
      const drop: Issue['fix'] = { label: 'Remove this feature', apply: (d) => ({ ...d, features: d.features.filter((x) => x !== id) }) }
      if (a.state === 'no') {
        push('feature-unavailable', {
          severity: 'error',
          message: `"${f.name}" is chosen, but ${two ? `${spec.label} and ${siteSpec.label} cannot make it between them` : `${spec.label} cannot make it`}. ${a.note}`,
          rationale: 'A feature that the production route cannot make will simply be missing from the finished card. Change the route, or take the feature off.',
          fix: drop,
        })
      } else if (f.minQuantity > 1 && design.quantity < f.minQuantity && (!spec.desktop || madeInCard(f))) {
        push('feature-min-quantity', {
          severity: 'warning',
          message: `"${f.name}" is normally only offered from about ${f.minQuantity.toLocaleString('en-GB')} cards. You want ${design.quantity.toLocaleString('en-GB')}.`,
          rationale: 'Custom tooling and set-up are spread over the run, so suppliers set a minimum order for features like this. Ask before counting on it for a small order.',
          fix: drop,
        })
      }
    }
  }
  if ((spec.cls === 'desktop-dtc' || (two && siteSpec.cls === 'desktop-dtc')) && (phys.hasAntenna || phys.hasContactPad)) push('dtc-over-chip', {})
  if (two) push('shell-stock', {})
  if (design.card.slot !== 'none' && phys.hasAntenna) push('slot-on-rfid', {})

  const order = { error: 0, warning: 1, tip: 2 }
  return out.sort((a, b) => order[a.severity] - order[b.severity])
}
