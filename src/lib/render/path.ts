// Small vector toolkit: an absolute path representation shared by the SVG, PDF and raster
// renderers, with an SVG path-data parser and affine transforms.

export type Seg =
  | ['M', number, number]
  | ['L', number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z']

export type Mat = [number, number, number, number, number, number] // a b c d e f (SVG order)

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0]

export function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

export const translate = (x: number, y: number): Mat => [1, 0, 0, 1, x, y]
export const scale = (sx: number, sy = sx): Mat => [sx, 0, 0, sy, 0, 0]
export function rotate(deg: number, cx = 0, cy = 0): Mat {
  const r = (deg * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]
}

export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

export function transformSegs(segs: Seg[], m: Mat): Seg[] {
  if (m === IDENTITY) return segs
  return segs.map((s): Seg => {
    switch (s[0]) {
      case 'M':
      case 'L': {
        const [x, y] = apply(m, s[1], s[2])
        return [s[0], x, y]
      }
      case 'C': {
        const [a, b] = apply(m, s[1], s[2])
        const [c, d] = apply(m, s[3], s[4])
        const [e, f] = apply(m, s[5], s[6])
        return ['C', a, b, c, d, e, f]
      }
      default:
        return s
    }
  })
}

const fmt = (n: number) => {
  // 4 decimals of a millimetre is 0.1 micron: far below anything a press can hold.
  const s = n.toFixed(4)
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

export function segsToD(segs: Seg[]): string {
  let out = ''
  for (const s of segs) {
    if (s[0] === 'Z') out += 'Z'
    else out += s[0] + (s.slice(1) as number[]).map(fmt).join(' ')
  }
  return out
}

/** Quadratic control point to the equivalent cubic. */
function quadToCubic(x0: number, y0: number, qx: number, qy: number, x: number, y: number): Seg {
  return [
    'C',
    x0 + (2 / 3) * (qx - x0),
    y0 + (2 / 3) * (qy - y0),
    x + (2 / 3) * (qx - x),
    y + (2 / 3) * (qy - y),
    x,
    y,
  ]
}

/** SVG elliptical arc to cubic segments (W3C implementation notes, F.6). */
function arcToCubics(
  x0: number,
  y0: number,
  rx: number,
  ry: number,
  phiDeg: number,
  large: boolean,
  sweep: boolean,
  x: number,
  y: number,
): Seg[] {
  if (rx === 0 || ry === 0) return [['L', x, y]]
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  const phi = (phiDeg * Math.PI) / 180
  const cp = Math.cos(phi)
  const sp = Math.sin(phi)
  const dx = (x0 - x) / 2
  const dy = (y0 - y) / 2
  const x1 = cp * dx + sp * dy
  const y1 = -sp * dx + cp * dy
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
  if (lam > 1) {
    const k = Math.sqrt(lam)
    rx *= k
    ry *= k
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1
  let co = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den))
  if (large === sweep) co = -co
  const cxp = (co * rx * y1) / ry
  const cyp = (-co * ry * x1) / rx
  const cx = cp * cxp - sp * cyp + (x0 + x) / 2
  const cy = sp * cxp + cp * cyp + (y0 + y) / 2
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    return a
  }
  const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry)
  let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry)
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  if (sweep && dt < 0) dt += 2 * Math.PI
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9))
  const step = dt / n
  const k = (4 / 3) * Math.tan(step / 4)
  const out: Seg[] = []
  let a = t1
  for (let i = 0; i < n; i++) {
    const b = a + step
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const cb = Math.cos(b)
    const sb = Math.sin(b)
    const p = (ux: number, uy: number): [number, number] => [
      cx + cp * rx * ux - sp * ry * uy,
      cy + sp * rx * ux + cp * ry * uy,
    ]
    const c1 = p(ca - k * sa, sa + k * ca)
    const c2 = p(cb + k * sb, sb - k * cb)
    const e = p(cb, sb)
    out.push(['C', c1[0], c1[1], c2[0], c2[1], e[0], e[1]])
    a = b
  }
  return out
}

/** Parse SVG path data into absolute M/L/C/Z segments. */
export function parseD(d: string): Seg[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const out: Seg[] = []
  let i = 0
  let cmd = ''
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  let px = 0 // previous control point, for S and T
  let py = 0
  let prev = ''
  const num = () => parseFloat(tokens[i++])
  const flag = () => {
    // Arc flags may be written without separators ("a1 1 0 01 2 2").
    const t = tokens[i]
    if (t.length > 1 && /^[01]/.test(t)) {
      tokens[i] = t.slice(1)
      return t[0] === '1'
    }
    i++
    return t === '1'
  }
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++]
    else if (cmd === 'M') cmd = 'L'
    else if (cmd === 'm') cmd = 'l'
    const rel = cmd === cmd.toLowerCase()
    const ox = rel ? x : 0
    const oy = rel ? y : 0
    switch (cmd.toUpperCase()) {
      case 'M':
        x = ox + num()
        y = oy + num()
        sx = x
        sy = y
        out.push(['M', x, y])
        break
      case 'L':
        x = ox + num()
        y = oy + num()
        out.push(['L', x, y])
        break
      case 'H':
        x = ox + num()
        out.push(['L', x, y])
        break
      case 'V':
        y = oy + num()
        out.push(['L', x, y])
        break
      case 'C': {
        const a = ox + num()
        const b = oy + num()
        px = ox + num()
        py = oy + num()
        x = ox + num()
        y = oy + num()
        out.push(['C', a, b, px, py, x, y])
        break
      }
      case 'S': {
        const a = prev === 'C' || prev === 'S' ? 2 * x - px : x
        const b = prev === 'C' || prev === 'S' ? 2 * y - py : y
        px = ox + num()
        py = oy + num()
        x = ox + num()
        y = oy + num()
        out.push(['C', a, b, px, py, x, y])
        break
      }
      case 'Q': {
        px = ox + num()
        py = oy + num()
        const ex = ox + num()
        const ey = oy + num()
        out.push(quadToCubic(x, y, px, py, ex, ey))
        x = ex
        y = ey
        break
      }
      case 'T': {
        px = prev === 'Q' || prev === 'T' ? 2 * x - px : x
        py = prev === 'Q' || prev === 'T' ? 2 * y - py : y
        const ex = ox + num()
        const ey = oy + num()
        out.push(quadToCubic(x, y, px, py, ex, ey))
        x = ex
        y = ey
        break
      }
      case 'A': {
        const rx = num()
        const ry = num()
        const phi = num()
        const large = flag()
        const sweep = flag()
        const ex = ox + num()
        const ey = oy + num()
        out.push(...arcToCubics(x, y, rx, ry, phi, large, sweep, ex, ey))
        x = ex
        y = ey
        break
      }
      case 'Z':
        out.push(['Z'])
        x = sx
        y = sy
        break
      default:
        throw new Error(`Unsupported path command "${cmd}"`)
    }
    prev = cmd.toUpperCase()
  }
  return out
}

// --- Shape builders -------------------------------------------------------------------------

const KAPPA = 0.5522847498307936

export function rectPath(x: number, y: number, w: number, h: number, r = 0): Seg[] {
  r = Math.max(0, Math.min(r, w / 2, h / 2))
  if (r === 0) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]
  const k = r * KAPPA
  return [
    ['M', x + r, y],
    ['L', x + w - r, y],
    ['C', x + w - r + k, y, x + w, y + r - k, x + w, y + r],
    ['L', x + w, y + h - r],
    ['C', x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h],
    ['L', x + r, y + h],
    ['C', x + r - k, y + h, x, y + h - r + k, x, y + h - r],
    ['L', x, y + r],
    ['C', x, y + r - k, x + r - k, y, x + r, y],
    ['Z'],
  ]
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): Seg[] {
  const kx = rx * KAPPA
  const ky = ry * KAPPA
  return [
    ['M', cx + rx, cy],
    ['C', cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry],
    ['C', cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy],
    ['C', cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry],
    ['C', cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy],
    ['Z'],
  ]
}

export function polyline(points: [number, number][], close = false): Seg[] {
  const out: Seg[] = points.map((p, i): Seg => [i === 0 ? 'M' : 'L', p[0], p[1]])
  if (close) out.push(['Z'])
  return out
}

/**
 * Smooth open or closed curve through points (Catmull-Rom converted to cubic Béziers). Used by
 * the guilloche generator so that fine lines stay smooth at any magnification.
 */
export function smoothPath(pts: [number, number][], close = false): Seg[] {
  const n = pts.length
  if (n < 3) return polyline(pts, close)
  const at = (i: number) => (close ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  const out: Seg[] = [['M', pts[0][0], pts[0][1]]]
  const last = close ? n : n - 1
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    out.push([
      'C',
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1],
    ])
  }
  if (close) out.push(['Z'])
  return out
}

export function bbox(segs: Seg[]): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of segs) {
    for (let i = 1; i < s.length; i += 2) {
      const x = s[i] as number
      const y = s[i + 1] as number
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
