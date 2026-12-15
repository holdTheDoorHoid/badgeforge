// Guilloche generator. Guilloches are the interwoven fine-line patterns seen on banknotes and
// certificates. They are drawn as smooth vector curves in local coordinates (0,0)-(w,h).
//
// The curves are sums of sinusoids with a slowly varying envelope. Phase-shifting several copies
// produces the woven look; `twist` beats a second frequency against the first, which is what
// makes the pattern hard to redraw by hand or to reproduce from a scan at lower resolution.

import { rng } from '../render/prims'
import { smoothPath, type Seg } from '../render/path'

export interface GuillocheParams {
  style: 'rosette' | 'band' | 'border' | 'mesh'
  w: number
  h: number
  curves: number
  waves: number
  depth: number
  twist: number
  seed: number
}

const TAU = Math.PI * 2

/** Each entry is one continuous curve. Callers alternate colours across the list. */
export function guilloche(p: GuillocheParams): Seg[][] {
  const curves = Math.max(1, Math.min(48, Math.round(p.curves)))
  const waves = Math.max(1, Math.min(120, Math.round(p.waves)))
  const depth = Math.max(0.02, Math.min(1, p.depth))
  const twist = Math.max(0, Math.min(24, Math.round(p.twist)))
  const rand = rng(p.seed)
  const phase0 = rand() * TAU
  const phase1 = rand() * TAU
  switch (p.style) {
    case 'rosette':
      return rosette(p.w, p.h, curves, waves, depth, twist, phase0, phase1)
    case 'band':
      return band(p.w, p.h, curves, waves, depth, twist, phase0, phase1)
    case 'border':
      return border(p.w, p.h, curves, waves, depth, twist, phase0, phase1)
    case 'mesh':
      return mesh(p.w, p.h, curves, waves, depth, twist, phase0)
  }
}

function rosette(w: number, h: number, curves: number, waves: number, depth: number, twist: number, p0: number, p1: number): Seg[][] {
  const out: Seg[][] = []
  const n = Math.max(240, waves * 20)
  for (let k = 0; k < curves; k++) {
    const phi = (TAU * k) / curves
    const pts: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const t = (TAU * i) / n
      const env = 0.72 + 0.28 * Math.cos(twist * t + p1)
      const rho = 1 - depth * env * (0.5 + 0.5 * Math.sin(waves * t + phi + p0))
      pts.push([w / 2 + (w / 2) * rho * Math.cos(t), h / 2 + (h / 2) * rho * Math.sin(t)])
    }
    out.push(smoothPath(pts, true))
  }
  return out
}

function band(w: number, h: number, curves: number, waves: number, depth: number, twist: number, p0: number, p1: number): Seg[][] {
  const out: Seg[][] = []
  const n = Math.max(120, waves * 16)
  for (let k = 0; k < curves; k++) {
    const phi = (TAU * k) / curves
    const pts: [number, number][] = []
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const env = 1 - depth * 0.5 * (1 + Math.cos(TAU * twist * u + p1))
      pts.push([u * w, h / 2 + (h / 2) * env * Math.sin(TAU * waves * u + phi + p0)])
    }
    out.push(smoothPath(pts, false))
  }
  return out
}

/** Point and outward normal at distance s along a rounded rectangle's outline. */
function roundedRectAt(w: number, h: number, r: number, s: number): [number, number, number, number] {
  const sw = w - 2 * r
  const sh = h - 2 * r
  const arc = (Math.PI / 2) * r
  const per = 2 * (sw + sh) + 4 * arc
  s = ((s % per) + per) % per
  const corner = (cx: number, cy: number, a0: number, d: number): [number, number, number, number] => {
    const a = a0 + (d / arc) * (Math.PI / 2)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]
  }
  if (s < sw) return [r + s, 0, 0, -1]
  s -= sw
  if (s < arc) return corner(w - r, r, -Math.PI / 2, s)
  s -= arc
  if (s < sh) return [w, r + s, 1, 0]
  s -= sh
  if (s < arc) return corner(w - r, h - r, 0, s)
  s -= arc
  if (s < sw) return [w - r - s, h, 0, 1]
  s -= sw
  if (s < arc) return corner(r, h - r, Math.PI / 2, s)
  s -= arc
  if (s < sh) return [0, h - r - s, -1, 0]
  s -= sh
  return corner(r, r, Math.PI, s)
}

function border(w: number, h: number, curves: number, waves: number, depth: number, twist: number, p0: number, p1: number): Seg[][] {
  // The band is centred on a rounded rectangle inset by half its thickness, so the pattern
  // stays inside the element box.
  const thick = Math.min(w, h) * (0.04 + 0.14 * depth)
  const half = thick / 2
  const iw = w - thick
  const ih = h - thick
  const r = Math.min(iw, ih) * 0.12
  const per = 2 * (iw - 2 * r + ih - 2 * r) + TAU * r
  const n = Math.max(400, waves * 16)
  const out: Seg[][] = []
  for (let k = 0; k < curves; k++) {
    const phi = (TAU * k) / curves
    const pts: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const u = i / n
      const [x, y, nx, ny] = roundedRectAt(iw, ih, r, u * per)
      const env = 0.7 + 0.3 * Math.cos(TAU * twist * u + p1)
      const off = half * env * Math.sin(TAU * waves * u + phi + p0)
      pts.push([half + x + nx * off, half + y + ny * off])
    }
    out.push(smoothPath(pts, true))
  }
  return out
}

function mesh(w: number, h: number, curves: number, waves: number, depth: number, twist: number, p0: number): Seg[][] {
  // Two families of gently waving lines crossing each other: a fine-line security background.
  const out: Seg[][] = []
  const n = Math.max(80, waves * 12)
  const amp = (h / (curves + 1)) * (0.4 + depth)
  for (let fam = 0; fam < 2; fam++) {
    for (let k = 0; k < curves; k++) {
      const base = ((k + 1) * h) / (curves + 1)
      const pts: [number, number][] = []
      for (let i = 0; i <= n; i++) {
        const u = i / n
        const drift = fam === 0 ? 1 : -1
        const y =
          base +
          amp * Math.sin(TAU * waves * u * drift + p0 + (k * TAU * twist) / Math.max(1, curves)) * (fam === 0 ? 1 : 0.8)
        pts.push([u * w, Math.max(0, Math.min(h, y))])
      }
      out.push(smoothPath(pts, false))
    }
  }
  return out
}
