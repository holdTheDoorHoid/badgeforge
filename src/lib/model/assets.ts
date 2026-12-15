// Helpers for pictures stored with a design.

import type { Asset, Design } from './types'

function decode(dataUrl: string): string | null {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return null
  const head = dataUrl.slice(0, comma)
  const body = dataUrl.slice(comma + 1)
  try {
    if (/;base64/i.test(head)) return new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)))
    return decodeURIComponent(body)
  } catch {
    return null
  }
}

function encode(svg: string): string {
  const bytes = new TextEncoder().encode(svg)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return 'data:image/svg+xml;base64,' + btoa(bin)
}

/**
 * An SVG that states a viewBox but no width and height has no size of its own. Browsers draw
 * such a file in a web page, but not when it is placed inside another drawing, which is how
 * the card is drawn. Give it the size of its viewBox.
 */
export function sizedSvg(dataUrl: string): { dataUrl: string; w?: number; h?: number; liveText: boolean } {
  const svg = decode(dataUrl)
  if (!svg) return { dataUrl, liveText: false }
  const liveText = /<text[\s>]/i.test(svg)
  const m = /<svg\b[^>]*>/i.exec(svg)
  if (!m) return { dataUrl, liveText }
  const tag = m[0]
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1]
  const fixed = (v: string | undefined) => !!v && /^\s*[\d.]+\s*(px|pt|mm|cm|in)?\s*$/i.test(v)
  const vb = attr('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (fixed(attr('width')) && fixed(attr('height'))) return { dataUrl, liveText }
  if (!vb || vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) return { dataUrl, liveText }
  const stripped = tag.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '')
  const sized = stripped.replace(/^<svg\b/i, `<svg width="${vb[2]}" height="${vb[3]}"`)
  return { dataUrl: encode(svg.replace(tag, sized)), w: vb[2], h: vb[3], liveText }
}

export const isSvg = (a: Pick<Asset, 'mime' | 'dataUrl'>) => /svg/i.test(a.mime) || /^data:image\/svg/i.test(a.dataUrl)

/** Repair stored SVG pictures in place (designs saved before the fix above). Returns true if anything changed. */
export function repairAssets(d: Design): boolean {
  let changed = false
  for (const a of Object.values(d.assets ?? {})) {
    if (!isSvg(a)) continue
    const s = sizedSvg(a.dataUrl)
    if (s.dataUrl !== a.dataUrl) {
      a.dataUrl = s.dataUrl
      if (s.w && s.h) {
        a.w = s.w
        a.h = s.h
      }
      changed = true
    }
  }
  return changed
}
