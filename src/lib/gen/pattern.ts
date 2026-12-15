// Line-based security backgrounds, drawn in local coordinates (0,0)-(w,h).
//
//  fine-lines   Parallel hairlines. Cheap to print offset, hard for a copier to hold.
//  line-relief  Lines that step sideways inside a hidden word, so the word appears embossed.
//  anti-copy    Lines change direction inside a hidden word. At the right pitch the word is
//               barely visible on the original and stands out on a photocopy or scan, because
//               the two directions alias differently.

import type { FontSet } from '../render/fonts'
import type { Seg } from '../render/path'

export interface PatternParams {
  style: 'line-relief' | 'fine-lines' | 'anti-copy'
  w: number
  h: number
  pitch: number
  angle: number
  hidden: string
}

/** Boolean raster of a filled outline, used to ask "is this point inside the hidden word?". */
class Mask {
  private data: Uint8Array
  private cols: number
  private rows: number
  constructor(
    segs: Seg[],
    private w: number,
    private h: number,
    private cell: number,
  ) {
    this.cols = Math.max(1, Math.ceil(w / cell))
    this.rows = Math.max(1, Math.ceil(h / cell))
    this.data = new Uint8Array(this.cols * this.rows)
    const edges = flatten(segs)
    for (let r = 0; r < this.rows; r++) {
      const y = (r + 0.5) * cell
      const xs: [number, number][] = []
      for (const [x0, y0, x1, y1] of edges) {
        if (y0 <= y === y1 <= y) continue
        xs.push([x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1])
      }
      xs.sort((a, b) => a[0] - b[0])
      let wind = 0
      for (let i = 0; i < xs.length - 1; i++) {
        wind += xs[i][1]
        if (wind !== 0) {
          const c0 = Math.max(0, Math.round(xs[i][0] / cell))
          const c1 = Math.min(this.cols, Math.round(xs[i + 1][0] / cell))
          for (let c = c0; c < c1; c++) this.data[r * this.cols + c] = 1
        }
      }
    }
  }
  inside(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false
    return this.data[Math.floor(y / this.cell) * this.cols + Math.floor(x / this.cell)] === 1
  }
}

function flatten(segs: Seg[]): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  for (const s of segs) {
    if (s[0] === 'M') {
      x = sx = s[1]
      y = sy = s[2]
    } else if (s[0] === 'L') {
      out.push([x, y, s[1], s[2]])
      x = s[1]
      y = s[2]
    } else if (s[0] === 'C') {
      const n = 8
      let px = x
      let py = y
      for (let i = 1; i <= n; i++) {
        const t = i / n
        const u = 1 - t
        const qx = u * u * u * x + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5]
        const qy = u * u * u * y + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6]
        out.push([px, py, qx, qy])
        px = qx
        py = qy
      }
      x = s[5]
      y = s[6]
    } else {
      if (x !== sx || y !== sy) out.push([x, y, sx, sy])
      x = sx
      y = sy
    }
  }
  return out
}

function hiddenMask(fonts: FontSet, text: string, w: number, h: number): Mask | null {
  const word = text.trim().toUpperCase()
  if (!word) return null
  const cap = fonts.capHeight('inter', 700)
  const unitW = fonts.measure('inter', 700, word, 1)
  const em = Math.min((w * 0.86) / unitW, (h * 0.62) / cap)
  const tw = unitW * em
  const segs = fonts.outline('inter', 700, word, (w - tw) / 2, h / 2 + (cap * em) / 2, em)
  return new Mask(segs, w, h, Math.max(0.05, Math.min(w, h) / 400))
}

/** Parallel lines at `angleDeg` covering the box, each clipped to it. */
function hatch(w: number, h: number, pitch: number, angleDeg: number): [number, number, number, number][] {
  const a = (angleDeg * Math.PI) / 180
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const nx = -dy
  const ny = dx
  const cx = w / 2
  const cy = h / 2
  const reach = Math.hypot(w, h) / 2
  const out: [number, number, number, number][] = []
  const count = Math.ceil(reach / pitch)
  for (let i = -count; i <= count; i++) {
    const ox = cx + nx * i * pitch
    const oy = cy + ny * i * pitch
    // Liang-Barsky clip of the infinite line to the box.
    let t0 = -reach
    let t1 = reach
    const clip = (p: number, q: number) => {
      if (p === 0) return q >= 0
      const r = q / p
      if (p < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
      return true
    }
    if (clip(-dx, ox) && clip(dx, w - ox) && clip(-dy, oy) && clip(dy, h - oy) && t1 - t0 > 1e-6) {
      out.push([ox + dx * t0, oy + dy * t0, ox + dx * t1, oy + dy * t1])
    }
  }
  return out
}

export function pattern(fonts: FontSet, p: PatternParams): Seg[] {
  const pitch = Math.max(0.12, p.pitch)
  const out: Seg[] = []
  if (p.style === 'fine-lines') {
    for (const [x0, y0, x1, y1] of hatch(p.w, p.h, pitch, p.angle)) out.push(['M', x0, y0], ['L', x1, y1])
    return out
  }
  const mask = hiddenMask(fonts, p.hidden || 'VALID', p.w, p.h)
  const step = Math.max(0.06, pitch / 3)

  if (p.style === 'line-relief') {
    const shift = pitch * 0.45
    const rows = Math.floor(p.h / pitch)
    const n = Math.ceil(p.w / step)
    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) * pitch
      let prev = 0
      for (let i = 0; i <= n; i++) {
        const x = Math.min(p.w, i * step)
        const target = mask?.inside(x, y) ? shift : 0
        // Ease towards the target so the step is a short ramp rather than a jagged corner.
        prev += (target - prev) * 0.6
        out.push([i === 0 ? 'M' : 'L', x, Math.min(p.h, y - prev)])
      }
    }
    return out
  }

  // anti-copy: one direction outside the word, the crossing direction inside it.
  const families: [number, boolean][] = [
    [p.angle, false],
    [p.angle + 90, true],
  ]
  for (const [angle, wantInside] of families) {
    for (const [x0, y0, x1, y1] of hatch(p.w, p.h, pitch, angle)) {
      const len = Math.hypot(x1 - x0, y1 - y0)
      const n = Math.max(1, Math.ceil(len / step))
      let open = false
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const x = x0 + (x1 - x0) * t
        const y = y0 + (y1 - y0) * t
        const on = (mask?.inside(x, y) ?? false) === wantInside
        if (on && !open) {
          out.push(['M', x, y])
          open = true
        } else if (!on && open) {
          out.push(['L', x, y])
          open = false
        }
        if (on && i === n) out.push(['L', x, y])
      }
    }
  }
  return out
}
