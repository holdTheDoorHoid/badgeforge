// Barcodes as vector outlines. bwip-js does the encoding; its SVG output is converted into
// filled paths scaled to the element box, so bars stay crisp at any print resolution.

import bwipjs from 'bwip-js/browser'
import type { Symbology } from '../model/types'
import { parseD, type Seg } from '../render/path'

export interface BarcodeResult {
  segs: Seg[]
  /** Native size in modules (the narrowest bar or one QR cell is 1 unit). */
  unitsW: number
  unitsH: number
  /** Size of one module in mm after fitting to the box. */
  moduleMm: number
  /** Box actually occupied, in local coordinates. */
  x: number
  y: number
  w: number
  h: number
  error?: string
}

export const SYMBOLOGIES: { id: Symbology; label: string; twoD: boolean; hint: string }[] = [
  { id: 'qrcode', label: 'QR code', twoD: true, hint: 'Reads with any phone. Good for a verification link.' },
  { id: 'code128', label: 'Code 128', twoD: false, hint: 'Compact 1D barcode for letters and numbers.' },
  { id: 'code39', label: 'Code 39', twoD: false, hint: 'Older 1D barcode; wide, but read by nearly every scanner.' },
  { id: 'pdf417', label: 'PDF417', twoD: true, hint: 'Stacked barcode that holds a few hundred characters.' },
  { id: 'datamatrix', label: 'Data Matrix', twoD: true, hint: 'Very small 2D code.' },
  { id: 'azteccode', label: 'Aztec', twoD: true, hint: '2D code that needs no quiet zone.' },
]

const cache = new Map<string, { segs: Seg[]; w: number; h: number } | { error: string }>()

function encode(symbology: Symbology, value: string) {
  const key = symbology + '\n' + value
  let hit = cache.get(key)
  if (hit) return hit
  try {
    const opts: Record<string, unknown> = { bcid: symbology, text: value, scale: 1, includetext: false }
    if (symbology === 'qrcode') opts.eclevel = 'M'
    if (symbology === 'code128' || symbology === 'code39') opts.height = 10
    const svg = bwipjs.toSVG(opts as unknown as Parameters<typeof bwipjs.toSVG>[0])
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)
    if (!vb) throw new Error('Unexpected barcode output')
    const segs: Seg[] = []
    for (const m of svg.matchAll(/<path([^>]*)\/?>/g)) {
      const attrs = m[1]
      const d = /\sd="([^"]+)"/.exec(attrs)?.[1]
      if (!d) continue
      const sw = /stroke-width="([\d.]+)"/.exec(attrs)?.[1]
      const parsed = parseD(d)
      if (sw) {
        // Bars arrive as stroked centre lines; turn each into a filled rectangle.
        const half = parseFloat(sw) / 2
        for (let i = 0; i + 1 < parsed.length; i++) {
          const a = parsed[i]
          const b = parsed[i + 1]
          if (a[0] !== 'M' || b[0] !== 'L') continue
          const [x0, y0, x1, y1] = [a[1], a[2], b[1], b[2]]
          if (x0 === x1) {
            segs.push(['M', x0 - half, Math.min(y0, y1)], ['L', x0 + half, Math.min(y0, y1)], ['L', x0 + half, Math.max(y0, y1)], ['L', x0 - half, Math.max(y0, y1)], ['Z'])
          } else {
            segs.push(['M', Math.min(x0, x1), y0 - half], ['L', Math.max(x0, x1), y0 - half], ['L', Math.max(x0, x1), y0 + half], ['L', Math.min(x0, x1), y0 + half], ['Z'])
          }
        }
      } else {
        segs.push(...parsed)
      }
    }
    hit = { segs, w: parseFloat(vb[1]), h: parseFloat(vb[2]) }
  } catch (e) {
    hit = { error: e instanceof Error ? e.message.replace(/^bwipp?\.\w+#\d+:\s*/, '') : String(e) }
  }
  cache.set(key, hit)
  return hit
}

/** Fit the symbol into a w x h box. 2D codes keep square modules; 1D codes stretch in height. */
export function barcode(symbology: Symbology, value: string, w: number, h: number): BarcodeResult {
  const enc = encode(symbology, value || ' ')
  if ('error' in enc) return { segs: [], unitsW: 0, unitsH: 0, moduleMm: 0, x: 0, y: 0, w, h, error: enc.error }
  const twoD = SYMBOLOGIES.find((s) => s.id === symbology)?.twoD ?? true
  let sx = w / enc.w
  let sy = h / enc.h
  if (twoD) sx = sy = Math.min(sx, sy)
  const ow = enc.w * sx
  const oh = enc.h * sy
  const ox = (w - ow) / 2
  const oy = (h - oh) / 2
  const segs = enc.segs.map((s): Seg => {
    if (s[0] === 'Z') return s
    const o = [s[0]] as unknown as (string | number)[]
    for (let i = 1; i < s.length; i += 2) o.push(ox + (s[i] as number) * sx, oy + (s[i + 1] as number) * sy)
    return o as unknown as Seg
  })
  return { segs, unitsW: enc.w, unitsH: enc.h, moduleMm: sx, x: ox, y: oy, w: ow, h: oh }
}
