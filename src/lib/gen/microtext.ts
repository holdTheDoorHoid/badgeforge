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
  style: 'line' | 'border' | 'wave'
  w: number
  h: number
  deliberateError: string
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

/** Returns outlines in local coordinates (0,0)-(w,h), plus how many characters were set. */
export function microtext(fonts: FontSet, p: MicrotextParams): { segs: Seg[]; chars: number; repeats: number } {
  const font = p.font ?? 'inter'
  const weight = p.weight ?? 600
  const cap = fonts.capHeight(font, weight)
  const em = p.heightMm / cap // em size in mm that gives the requested capital height
  const phrase = (p.text.trim() || 'SECURE').toUpperCase() + ' • '
  const errorPhrase = p.deliberateError.trim() ? p.deliberateError.trim().toUpperCase() + ' • ' : ''

  let guide: Guide
  if (p.style === 'line') guide = lineGuide(p.w, p.h / 2 + p.heightMm / 2)
  else if (p.style === 'wave') guide = waveGuide(p.w, p.h, p.heightMm)
  else guide = boxGuide(p.w, p.h, p.heightMm * 0.2)

  const out: Seg[] = []
  let s = 0
  let chars = 0
  let repeats = 0
  // The misspelt copy goes roughly a third of the way along, never first.
  const errorAt = errorPhrase ? Math.max(1, Math.floor(guide.length / (measure(phrase) || 1) / 3)) : -1

  function measure(str: string) {
    let wsum = 0
    for (const ch of str) wsum += fonts.glyph(font, weight, ch).adv * em
    return wsum
  }

  outer: for (let guard = 0; guard < 5000; guard++) {
    const str = repeats === errorAt ? errorPhrase : phrase
    if (s + measure(str) > guide.length) break
    for (const ch of str) {
      const g = fonts.glyph(font, weight, ch)
      const adv = g.adv * em
      if (s + adv > guide.length) break outer
      if (g.segs.length) {
        // For the outline of a box the text sits just inside the edge, reading clockwise.
        const [x, y, a] = guide.at(s)
        const c = Math.cos(a)
        const sn = Math.sin(a)
        const base = p.style === 'border' ? p.heightMm : 0
        const m: Mat = [c * em, sn * em, -sn * em, c * em, x - sn * base, y + c * base]
        out.push(...transformSegs(g.segs, m))
      }
      s += adv
      chars++
    }
    repeats++
  }
  return { segs: out, chars, repeats }
}
