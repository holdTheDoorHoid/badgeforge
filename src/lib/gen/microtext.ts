// Microtext generator. Microtext is lettering so small that it reads as a thin line to the eye
// and only resolves into words under a loupe. Copiers and desktop printers blur it.
//
// Text is repeated along a guide (a straight line, a wave, or the outline of the box) as real
// vector outlines. One occurrence can carry a deliberate misspelling: a covert check that only
// the issuer knows to look for.

import type { FontSet } from '../render/fonts'
import type { FontId } from '../model/types'
import { transformSegs, type Mat, type Seg } from '../render/path'

export interface MicrotextParams {
  text: string
  /** Capital-letter height in mm. */
  heightMm: number
  /** `ring` runs the text round an ellipse fitted in the box; used inside holograms. */
  style: 'line' | 'border' | 'wave' | 'ring'
  w: number
  h: number
  deliberateError: string
  /** Which repeat is misspelt, counting from 1. 0 or missing: about a third of the way along. */
  errorAt?: number
  font?: FontId
  weight?: 400 | 600 | 700
}

type Guide = { length: number; at(s: number): [number, number, number] } // x, y, angle (radians)

function lineGuide(w: number, y: number): Guide {
  return { length: w, at: (s) => [s, y, 0] }
}

function waveGuide(w: number, h: number, em: number): Guide {
  const amp = Math.max(0, (h - em) / 2)
  const waves = Math.max(1, Math.round(w / 18))
  const k = (Math.PI * 2 * waves) / w
  // Arc length is close to x for these shallow waves; exact length would not change the look.
  return {
    length: w,
    at: (s) => [s, h / 2 + amp * Math.sin(k * s), Math.atan(amp * k * Math.cos(k * s))],
  }
}

function boxGuide(w: number, h: number, inset: number): Guide {
  const iw = w - 2 * inset
  const ih = h - 2 * inset
  const per = 2 * (iw + ih)
  return {
    length: per,
    at: (s) => {
      if (s < iw) return [inset + s, inset, 0]
      s -= iw
      if (s < ih) return [inset + iw, inset + s, Math.PI / 2]
      s -= ih
      if (s < iw) return [inset + iw - s, inset + ih, Math.PI]
      s -= iw
      return [inset, inset + ih - s, -Math.PI / 2]
    },
  }
}

function ringGuide(w: number, h: number, inset: number): Guide {
  const rx = Math.max(0.1, w / 2 - inset)
  const ry = Math.max(0.1, h / 2 - inset)
  // Arc-length table, so letters are evenly spaced on an ellipse as well as on a circle.
  const N = 720
  const table: number[] = [0]
  let px = rx
  let py = 0
  for (let i = 1; i <= N; i++) {
    const a = (i / N) * Math.PI * 2
    const x = rx * Math.cos(a)
    const y = ry * Math.sin(a)
    table.push(table[i - 1] + Math.hypot(x - px, y - py))
    px = x
    py = y
  }
  const length = table[N]
  return {
    length,
    at: (s) => {
      let lo = 0
      let hi = N
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (table[mid] <= s) lo = mid
        else hi = mid
      }
      const f = (s - table[lo]) / (table[hi] - table[lo] || 1)
      // Start at the top and run clockwise, so the text reads the right way up along the top.
      const a = ((lo + f) / N) * Math.PI * 2 - Math.PI / 2
      return [w / 2 + rx * Math.cos(a), h / 2 + ry * Math.sin(a), Math.atan2(ry * Math.cos(a), -rx * Math.sin(a))]
    },
  }
}

export interface MicrotextResult {
  segs: Seg[]
  chars: number
  repeats: number
  /** Where the misspelt copy starts (local coordinates) and which repeat it is, if there is one. */
  /** Where the misspelt copy starts, which repeat it is, and `at`: the first letter that differs. */
  error?: { x: number; y: number; index: number; lengthMm: number; at: { x: number; y: number } }
}

/** Returns outlines in local coordinates (0,0)-(w,h), plus how many characters were set. */
export function microtext(fonts: FontSet, p: MicrotextParams): MicrotextResult {
  const font = p.font ?? 'inter'
  const weight = p.weight ?? 600
  const cap = fonts.capHeight(font, weight)
  const em = p.heightMm / cap // em size in mm that gives the requested capital height
  const phrase = (p.text.trim() || 'SECURE').toUpperCase() + ' • '
  const errorPhrase = p.deliberateError.trim() ? p.deliberateError.trim().toUpperCase() + ' • ' : ''

  let guide: Guide
  if (p.style === 'line') guide = lineGuide(p.w, p.h / 2 + p.heightMm / 2)
  else if (p.style === 'wave') guide = waveGuide(p.w, p.h, p.heightMm)
  else if (p.style === 'ring') guide = ringGuide(p.w, p.h, p.heightMm * 1.3)
  else guide = boxGuide(p.w, p.h, p.heightMm * 0.2)

  const out: Seg[] = []
  let s = 0
  let chars = 0
  let repeats = 0
  // The misspelt copy goes where the issuer chose, or roughly a third of the way along; never
  // first unless asked for, and never past the last repeat that fits.
  const fits = Math.max(1, Math.floor(guide.length / (measure(phrase) || 1)))
  const chosen = Math.round(p.errorAt ?? 0)
  const errorAt = errorPhrase ? (chosen >= 1 ? Math.min(chosen, fits) - 1 : Math.min(fits - 1, Math.max(1, Math.floor(fits / 3)))) : -1
  let error: MicrotextResult['error']

  function measure(str: string) {
    let wsum = 0
    for (const ch of str) wsum += fonts.glyph(font, weight, ch).adv * em
    return wsum
  }

  outer: for (let guard = 0; guard < 5000; guard++) {
    const str = repeats === errorAt ? errorPhrase : phrase
    if (s + measure(str) > guide.length) break
    if (repeats === errorAt) {
      const [ex, ey] = guide.at(s)
      let i = 0
      while (i < errorPhrase.length && errorPhrase[i] === phrase[i]) i++
      const [ax, ay] = guide.at(Math.min(guide.length, s + measure(errorPhrase.slice(0, i)) + measure(errorPhrase.slice(i, i + 1)) / 2))
      error = { x: ex, y: ey, index: repeats + 1, lengthMm: measure(errorPhrase), at: { x: ax, y: ay } }
    }
    for (const ch of str) {
      const g = fonts.glyph(font, weight, ch)
      const adv = g.adv * em
      if (s + adv > guide.length) break outer
      if (g.segs.length) {
        // For the outline of a box the text sits just inside the edge, reading clockwise.
        const [x, y, a] = guide.at(s)
        const c = Math.cos(a)
        const sn = Math.sin(a)
        const base = p.style === 'border' || p.style === 'ring' ? p.heightMm : 0
        const m: Mat = [c * em, sn * em, -sn * em, c * em, x - sn * base, y + c * base]
        out.push(...transformSegs(g.segs, m))
      }
      s += adv
      chars++
    }
    repeats++
  }
  return { segs: out, chars, repeats, error }
}
