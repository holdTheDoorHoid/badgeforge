// Design checks. Each check is tied to a rule in data/layout-rules.json, which holds the
// wording, the reason and the source. Checks never block; they explain and, where the fix is
// mechanical, offer to apply it.

import { rule as ruleById, tech as techById, feature as featureById } from '../data'
import { cardSize, techPhysical, zones } from '../model/card'
import type { Design, Element, SideId } from '../model/types'
import { barcode, SYMBOLOGIES } from '../gen/barcode'
import { fieldsUsed, fillTemplate, layoutText } from '../render/elements'
import type { FontSet } from '../render/fonts'
import { hexToRgb } from '../render/colour'
import { featureAvailability, routeSpec } from './routes'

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

function luminance(hex: string): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [r, g, b] = hexToRgb(hex).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Background elements may run to the edge; content elements must respect the safe area. */
function isBackground(el: Element, w: number, h: number): boolean {
  if (el.type === 'guilloche' || el.type === 'pattern' || el.type === 'hologram' || el.type === 'microtext') return true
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
  const push = (ruleId: string, extra: Omit<Issue, 'rule' | 'severity' | 'message' | 'rationale'> & { message?: string; severity?: Issue['severity'] }) => {
    const r = ruleById(ruleId)
    out.push({
      rule: ruleId,
      severity: extra.severity ?? r?.severity ?? 'warning',
      message: extra.message ?? r?.message ?? ruleId,
      rationale: r?.rationale ?? '',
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

      // --- Edges: safe area and bleed ----------------------------------------------------
      if (!bg) {
        const edge = Math.min(b.x, b.y, w - (b.x + b.w), h - (b.y + b.h))
        if (edge < 2 - 1e-6 || edge < spec.safeMm - 1e-6) {
          const hard = edge < 2 - 1e-6
          push(hard ? 'safe-margin-hard' : 'safe-margin', {
            side,
            elementId: el.id,
            message: `${label} is ${Math.max(0, edge).toFixed(1)} mm from the card edge. Keep it at least ${hard ? '2.0' : spec.safeMm.toFixed(1)} mm in.`,
            fix: {
              label: 'Move it inside the safe area',
              apply: (d) => {
                const m = spec.safeMm
                const nw = Math.min(el.w, w - 2 * m)
                const nh = Math.min(el.h, h - 2 * m)
                return update(d, side, el.id, { w: nw, h: nh, x: Math.min(Math.max(el.x, m), w - m - nw), y: Math.min(Math.max(el.y, m), h - m - nh), rot: 0 })
              },
            },
          })
        }
      } else if (el.type === 'shape' && el.fill && spec.bleedMm > 0 && el.layer === 'art') {
        // A colour block that touches the cut line must continue into the bleed, or a white
        // sliver shows when the cutter drifts.
        const touches = (v: number, lim: number) => Math.abs(v - lim) < 0.6
        const short =
          (touches(b.x, 0) && b.x > -spec.bleedMm + 0.01) ||
          (touches(b.y, 0) && b.y > -spec.bleedMm + 0.01) ||
          (touches(b.x + b.w, w) && b.x + b.w < w + spec.bleedMm - 0.01) ||
          (touches(b.y + b.h, h) && b.y + b.h < h + spec.bleedMm - 0.01)
        if (short && !el.rot) {
          push('bleed', {
            side,
            elementId: el.id,
            message: `${label} stops at the card edge. Extend it ${spec.bleedMm} mm past the edge so no white shows after cutting.`,
            fix: {
              label: 'Extend into the bleed',
              apply: (d) => {
                const bl = spec.bleedMm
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

      // --- Hardware zones ---------------------------------------------------------------
      for (const z of zs) {
        if (z.side !== 'both' && z.side !== side) continue
        const zx = side === 'back' && z.side === 'both' ? w - z.x - z.w : z.x
        if (overlap(b, { x: zx, y: z.y, w: z.w, h: z.h }) > 0.5 && (!bg || z.kind === 'hardware') && el.type !== 'hologram') {
          push('zone-collision', { side, elementId: el.id, message: `${label} overlaps the ${z.label.toLowerCase()}. ${z.reason}` })
        }
      }

      // --- Per-type checks --------------------------------------------------------------
      if (el.type === 'text' && fonts) {
        fontsUsed.add(el.font)
        const lay = layoutText(el, fillTemplate(el.text, { design }), fonts)
        const variable = fieldsUsed(el).length > 0
        if (el.layer !== 'uv') {
          if (lay.minPt < spec.minFontPt - 0.01) {
            push('text-min-size', {
              side,
              elementId: el.id,
              severity: 'error',
              message: `${label} is ${lay.minPt.toFixed(1)} pt. ${spec.label === 'Not decided yet' ? 'Most processes' : spec.label} cannot print text below ${spec.minFontPt} pt legibly.`,
              fix: { label: `Set to ${spec.minFontPt} pt`, apply: (d) => update(d, side, el.id, { size: spec.minFontPt, shrink: false }) },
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
          if (spec.desktop && el.layer !== 'k' && /^#(0[0-9a-f]|1[0-9a-f]|2[0-9a-f]){3}$/i.test(el.color) && under === '#ffffff' && el.size <= 9) {
            push('k-black', {
              side,
              elementId: el.id,
              fix: { label: 'Use the black (K) panel', apply: (d) => update(d, side, el.id, { color: '#000000', layer: 'k' }) },
              message: `${label} is small dark text. Printing it with the resin black (K) panel gives sharper edges than mixing it from colour.`,
            })
          }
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
          const minModule = spec.dpi ? (25.4 / spec.dpi) * 3 : 0.25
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

      if (el.type === 'microtext' && el.heightMm < spec.minMicrotextMm - 1e-6) {
        push('microtext-size', {
          side,
          elementId: el.id,
          message: `${label} is ${el.heightMm.toFixed(2)} mm high. ${spec.desktop ? `At ${spec.dpi} dpi a letter needs about ${spec.minMicrotextMm.toFixed(2)} mm to hold together` : `This process holds microtext down to about ${spec.minMicrotextMm.toFixed(2)} mm`}; smaller will fill in.`,
          fix: { label: `Set to ${spec.minMicrotextMm.toFixed(2)} mm`, apply: (d) => update(d, side, el.id, { heightMm: +spec.minMicrotextMm.toFixed(2), h: Math.max(el.h, spec.minMicrotextMm * 2) }) },
        })
      }

      if ((el.type === 'guilloche' || el.type === 'pattern') && el.strokeW < spec.minLineMm - 1e-6) {
        push('line-weight', {
          side,
          elementId: el.id,
          message: `The lines of ${label} are ${el.strokeW.toFixed(2)} mm. The thinnest reliable line here is about ${spec.minLineMm.toFixed(2)} mm.`,
          fix: { label: `Set to ${spec.minLineMm.toFixed(2)} mm`, apply: (d) => update(d, side, el.id, { strokeW: +spec.minLineMm.toFixed(2) }) },
        })
      }

      if (el.type === 'image' && !design.assets[el.asset]) {
        push('image-missing', { side, elementId: el.id, severity: 'error', message: `${label} has no image. Choose a file or remove it.` })
      }
    })
  }

  // --- Whole-design checks ------------------------------------------------------------------
  const front = design.sides.front
  const photo = mainPhoto as Element | null
  if (!photo) {
    push('photo-missing', {})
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
  if (!used.has('expires')) push('expiry-missing', {})
  if (!used.has('card_id')) push('serial-missing', {})
  if (fontsUsed.size > 2) push('typefaces', { message: `The design uses ${fontsUsed.size} typefaces. Two is the most a card can carry before it looks cluttered.` })

  // Layers the chosen route cannot print.
  if (design.route.kind !== 'undecided') {
    const uvFeature = ['uv-ink', 'uv-multicolour'].map(featureById).find((f) => f)
    const hasUv = all.some((el) => el.layer === 'uv' && !el.hidden)
    if (hasUv && uvFeature) {
      const a = featureAvailability(uvFeature, design.route)
      if (a.state === 'no') push('layer-unsupported', { severity: 'error', message: `The design has UV ink artwork, but ${spec.label} cannot print it. ${a.note}` })
    }
  }
  if (spec.cls === 'desktop-dtc' && (phys.hasAntenna || phys.hasContactPad)) push('dtc-over-chip', {})
  if (design.card.slot !== 'none' && phys.hasAntenna) push('slot-on-rfid', {})

  const order = { error: 0, warning: 1, tip: 2 }
  return out.sort((a, b) => order[a.severity] - order[b.severity])
}
