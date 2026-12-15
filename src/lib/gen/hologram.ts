// Hologram designer. A custom hologram (a diffractive image, or DOVID) is made by a specialist
// from layered artwork: each layer is given one optical effect. This module draws that artwork
// as vectors so the design can be previewed on the card, handed to the supplier as separate
// layers, and described to the people who will check it.
//
// What can be drawn here is the geometry: the background pattern, the main image, the image it
// flips to, and the ring of microtext. What cannot be drawn (the optical effect of each layer,
// nanotext, a hidden laser-readable image) is written into the brief.

import type { FontSet } from '../render/fonts'
import type { FontId, HoloArt, HoloEffect, HologramEl } from '../model/types'
import { bbox, ellipsePath, parseD, polyline, rectPath, scale, transformSegs, translate, mul, type Seg } from '../render/path'
import { rng } from '../render/prims'
import { guilloche } from './guilloche'
import { microtext, type MicrotextResult } from './microtext'

export interface HoloParts {
  /** Outline of the foil. */
  outline: Seg[]
  /** Stroked fine lines. */
  background: Seg[]
  /** Filled lettering (wallpaper background). */
  backgroundFill: Seg[]
  /** Filled, even-odd. */
  motif: Seg[]
  /** Filled. Empty when there is no second image. */
  flip: Seg[]
  /** Filled lettering. */
  ring: Seg[]
  ringInfo?: MicrotextResult
  /** Box the motif occupies, for placing a logo image. */
  motifBox: { x: number; y: number; w: number; h: number }
}

// Simple marks drawn in a 100 x 100 box. Even-odd fill, so inner shapes are holes.
const MOTIFS: Record<string, string> = {
  shield: 'M50 4 L90 17 V47 C90 72 72 89 50 97 C28 89 10 72 10 47 V17 Z M50 15 L21 24.5 V47 C21 66 34 79 50 86 C66 79 79 66 79 47 V24.5 Z M30 31 L50 24.5 L70 31 V47 C70 60 62 69 50 75 C38 69 30 60 30 47 Z',
  tick: 'M10 54 L24 40 L42 58 L78 14 L92 26 L43 86 Z',
  lock: 'M30 44 V32 A20 20 0 0 1 70 32 V44 H60 V32 A10 10 0 0 0 40 32 V44 Z M20 44 H80 V94 H20 Z M50 58 A7 7 0 0 0 45.5 70.4 L44 82 H56 L54.5 70.4 A7 7 0 0 0 50 58 Z',
}

function star(points = 5): Seg[] {
  const pts: [number, number][] = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? 20 : 48
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2
    pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)])
  }
  return polyline(pts, true)
}

/** A cleaner key than a single outline allows: head with a hole, then the shaft and teeth. */
function key(): Seg[] {
  return [
    ...ellipsePath(28, 50, 22, 22),
    ...ellipsePath(24, 50, 8, 8),
    ...parseD('M48 44 H96 V56 H90 V68 H82 V56 H76 V64 H68 V56 H48 Z'),
  ]
}

/** Scale shapes drawn in a 100 x 100 box into `box`, keeping proportions and centring. */
function fit(segs: Seg[], box: { x: number; y: number; w: number; h: number }, from?: { x: number; y: number; w: number; h: number }): Seg[] {
  const src = from ?? { x: 0, y: 0, w: 100, h: 100 }
  if (!src.w || !src.h) return []
  const k = Math.min(box.w / src.w, box.h / src.h)
  const m = mul(translate(box.x + (box.w - src.w * k) / 2, box.y + (box.h - src.h * k) / 2), mul(scale(k), translate(-src.x, -src.y)))
  return transformSegs(segs, m)
}

function textFit(fonts: FontSet, str: string, box: { x: number; y: number; w: number; h: number }, font: FontId): Seg[] {
  const t = str.trim()
  if (!t) return []
  const segs = fonts.outline(font, 700, t, 0, 0, 10, 40)
  const b = bbox(segs)
  return b ? fit(segs, box, b) : []
}

const inside = (shape: HologramEl['shape'], w: number, h: number, x: number, y: number, margin = 0) => {
  if (shape === 'ellipse') {
    const rx = w / 2 - margin
    const ry = h / 2 - margin
    return rx > 0 && ry > 0 && ((x - w / 2) / rx) ** 2 + ((y - h / 2) / ry) ** 2 <= 1
  }
  return x >= margin && y >= margin && x <= w - margin && y <= h - margin
}

/** Distance from the centre to the edge of the foil in direction `a`. */
function reach(shape: HologramEl['shape'], w: number, h: number, a: number): number {
  const c = Math.cos(a)
  const s = Math.sin(a)
  if (shape === 'ellipse') return 1 / Math.hypot(c / (w / 2), s / (h / 2))
  return Math.min(Math.abs(c) > 1e-9 ? w / 2 / Math.abs(c) : Infinity, Math.abs(s) > 1e-9 ? h / 2 / Math.abs(s) : Infinity)
}

export function hologramParts(fonts: FontSet, art: HoloArt, w: number, h: number, shape: HologramEl['shape'], font: FontId = 'inter'): HoloParts {
  const m = Math.min(w, h)
  const cx = w / 2
  const cy = h / 2
  const corner = shape === 'full-face' ? 3.18 : 0.6
  const outline = shape === 'ellipse' ? ellipsePath(cx, cy, w / 2, h / 2) : rectPath(0, 0, w, h, corner)
  const hasRing = !!art.ringText.trim() && shape !== 'full-face'
  // Leave room for the ring of text round the edge.
  const edge = hasRing ? art.ringHeightMm * 2.6 : m * 0.03
  const rand = rng(art.seed)

  const background: Seg[] = []
  const backgroundFill: Seg[] = []
  if (art.background === 'rays') {
    const n = Math.max(24, Math.min(180, Math.round(m * 5)))
    const jitter = rand() * Math.PI
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + jitter
      const far = reach(shape, w - 2 * edge, h - 2 * edge, a)
      // Alternate long and short rays so the centre does not fill in.
      const near = m * (i % 2 ? 0.16 : 0.05)
      if (far > near) background.push(['M', cx + near * Math.cos(a), cy + near * Math.sin(a)], ['L', cx + far * Math.cos(a), cy + far * Math.sin(a)])
    }
  } else if (art.background === 'rings') {
    const n = Math.max(4, Math.min(40, Math.round(m / 0.7)))
    for (let i = 1; i <= n; i++) {
      const k = i / n
      const rw = (w / 2 - edge) * k
      const rh = (h / 2 - edge) * k
      if (rw <= 0 || rh <= 0) continue
      background.push(...(shape === 'ellipse' ? ellipsePath(cx, cy, rw, rh) : rectPath(cx - rw, cy - rh, 2 * rw, 2 * rh, Math.min(corner, rw, rh))))
    }
  } else if (art.background === 'guilloche') {
    // A rosette fits inside any of the shapes; on a full-face film a woven band reads better.
    const full = shape === 'full-face'
    const gw = w - 2 * edge
    const gh = h - 2 * edge
    const curves = guilloche({ style: full ? 'mesh' : 'rosette', w: gw, h: gh, curves: full ? 14 : 9, waves: full ? 22 : 14, depth: 0.6, twist: 4, seed: art.seed })
    for (const c of curves) background.push(...transformSegs(c, translate(edge, edge)))
  } else if (art.background === 'wallpaper') {
    const word = (art.wallpaperText.trim() || 'GENUINE').toUpperCase()
    const cap = Math.max(0.5, m / 16)
    const em = cap / fonts.capHeight(font, 700)
    const ww = fonts.measure(font, 700, word, em, 60)
    const pitchX = ww + cap * 1.6
    const pitchY = cap * 2.1
    let row = 0
    for (let y = edge + cap; y < h - edge; y += pitchY, row++) {
      for (let x = edge - (row % 2 ? pitchX / 2 : 0); x < w - edge; x += pitchX) {
        // Keep whole words only: a cut-off word looks like a fault.
        if (!inside(shape, w, h, x, y - cap, edge) || !inside(shape, w, h, x + ww, y, edge) || !inside(shape, w, h, x, y, edge) || !inside(shape, w, h, x + ww, y - cap, edge)) continue
        backgroundFill.push(...fonts.outline(font, 700, word, x, y, em, 60))
      }
    }
  }

  // The motif sits in the middle; on a film over the whole card it is kept small and central.
  const size = shape === 'full-face' ? m * 0.34 : (m - 2 * edge) * 0.62
  const motifBox = { x: cx - size / 2, y: cy - size / 2, w: size, h: size }
  let motif: Seg[] = []
  if (art.motif === 'text') motif = textFit(fonts, art.motifText, { ...motifBox, x: cx - size * 0.62, w: size * 1.24 }, font)
  else if (art.motif === 'star') motif = fit(star(), motifBox)
  else if (art.motif === 'key') motif = fit(key(), motifBox)
  else if (art.motif !== 'none' && art.motif !== 'logo') motif = fit(parseD(MOTIFS[art.motif]), motifBox)
  const flip = textFit(fonts, art.flipText, { x: cx - size * 0.62, y: cy - size * 0.3, w: size * 1.24, h: size * 0.6 }, font)

  let ring: Seg[] = []
  let ringInfo: MicrotextResult | undefined
  if (hasRing) {
    ringInfo = microtext(fonts, { text: art.ringText, heightMm: art.ringHeightMm, style: shape === 'ellipse' ? 'ring' : 'border', w, h, deliberateError: art.ringError, font })
    ring = ringInfo.segs
  }
  return { outline, background, backgroundFill, motif, flip, ring, ringInfo, motifBox }
}

export const EFFECT_LABEL: Record<HoloEffect, string> = {
  rainbow: 'Rainbow: colours run through the spectrum as the card tilts',
  'colour-switch': 'Colour switch: one clear colour that changes to another when tilted (for example green to red)',
  kinetic: 'Movement: the pattern appears to turn or pulse as the card tilts',
  depth: 'Depth: appears to sit behind or float above the surface',
  white: 'White (achromatic): stays silver-white, with no rainbow colours',
}

/** One line a checker can follow, for the effect on a named part. */
export function effectCheck(effect: HoloEffect, what: string): string {
  switch (effect) {
    case 'rainbow':
      return `Tilt the card: ${what} runs through rainbow colours.`
    case 'colour-switch':
      return `Tilt the card: ${what} changes cleanly from one colour to another.`
    case 'kinetic':
      return `Tilt the card: ${what} appears to move.`
    case 'depth':
      return `Tilt the card: ${what} appears to sit at a different depth from the rest.`
    case 'white':
      return `Tilt the card: ${what} stays silver-white while the rest changes colour.`
  }
}

const MOTIF_LABEL: Record<HoloArt['motif'], string> = { none: 'no central image', text: 'lettering', logo: 'the organisation logo', shield: 'a shield', star: 'a five-pointed star', tick: 'a tick', lock: 'a padlock', key: 'a key' }
const BG_LABEL: Record<HoloArt['background'], string> = { none: 'plain', rays: 'fine rays from the centre', rings: 'concentric fine lines', guilloche: 'an interwoven fine-line (guilloche) pattern', wallpaper: 'a repeated word' }

export function motifName(art: HoloArt): string {
  return art.motif === 'text' ? `the lettering “${art.motifText.trim()}”` : MOTIF_LABEL[art.motif]
}

/** The written brief that goes to the hologram maker with the layered artwork. */
export function holoBrief(el: HologramEl, parts?: HoloParts): string[] {
  const a = el.art
  if (!a) return []
  const out: string[] = []
  const shape = el.shape === 'full-face' ? 'film over the whole card face' : el.shape === 'ellipse' ? `oval patch, ${el.w.toFixed(1)} × ${el.h.toFixed(1)} mm` : `rectangular patch, ${el.w.toFixed(1)} × ${el.h.toFixed(1)} mm`
  out.push(`Format: ${shape}. Finish: ${a.finish === 'metallised' ? 'metallised (mirror-like)' : 'transparent (high refractive index), so the printing beneath stays readable'}.`)
  if (a.background !== 'none') out.push(`Layer “Holo-Background”: ${BG_LABEL[a.background]}${a.background === 'wallpaper' ? ` (“${(a.wallpaperText.trim() || 'GENUINE').toUpperCase()}”)` : ''}. Effect: ${EFFECT_LABEL[a.backgroundEffect]}.`)
  if (a.motif !== 'none') out.push(`Layer “Holo-Image-A”: ${motifName(a)}${a.motif === 'logo' ? ' (vector logo to be supplied separately; the file shows its position)' : ''}. Effect: ${EFFECT_LABEL[a.motifEffect]}.`)
  if (a.flipText.trim()) out.push(`Layer “Holo-Image-B”: the lettering “${a.flipText.trim()}”, as a second channel in the same place as the main image. Tilting the card left to right switches between the two; only one is visible at a time.`)
  if (a.ringText.trim() && el.shape !== 'full-face') {
    let line = `Layer “Holo-Microtext”: “${a.ringText.trim().toUpperCase()}” repeated round the edge, capital height ${a.ringHeightMm} mm.`
    if (a.ringError.trim()) line += ` One copy is deliberately misspelt “${a.ringError.trim().toUpperCase()}”${parts?.ringInfo?.error ? ` (repeat number ${parts.ringInfo.error.index}, counting clockwise from the start of the text)` : ''}; reproduce it exactly as drawn and do not correct it.`
    out.push(line)
  }
  if (a.nanotext.trim()) out.push(`Nanotext (not drawn; too small for artwork at this scale): “${a.nanotext.trim()}”, placed where you advise. Please state the letter height you can achieve.`)
  if (a.covert.trim()) out.push(`Hidden image (not drawn): ${a.covert.trim()}. To be revealed with a laser pointer or the viewer you recommend.`)
  out.push('Please confirm: origination cost and who owns the master, minimum order, lead time, a proof before production, and that the design is exclusive to this organisation.')
  return out
}
