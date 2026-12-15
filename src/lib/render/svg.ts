// Display list to SVG. Used for the on-screen preview, for SVG export, and as the source for
// PNG rasterisation.

import { segsToD } from './path'
import { layerInfo, type ExportLayer, type Prim } from './prims'

export type SpotMode =
  /** Spot inks drawn in their on-screen stand-in colour (default). */
  | 'preview'
  /** Spot inks drawn solid black: one separation per file, as card printers expect. */
  | 'black'
  /** Spot inks glow as they would under a UV lamp. */
  | 'glow'

export interface SvgOpts {
  /** Which layers to draw. Defaults to every layer. */
  layers?: (layer: ExportLayer) => boolean
  spot?: SpotMode
  /** Opacity for invisible (UV) inks in the normal preview, so they can still be edited. */
  uvOpacity?: number
  /** Prefix for generated ids, unique per SVG on the page. */
  id?: string
  /** Draw everything in black, for single-ink (K panel) images. */
  mono?: boolean
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const n = (v: number) => +v.toFixed(4)

export function primsToSvg(prims: Prim[], opts: SvgOpts = {}): string {
  const id = opts.id ?? 'bf'
  const spotMode = opts.spot ?? 'preview'
  let defs = ''
  let body = ''
  let seq = 0
  let needGrey = false
  let needHolo = false

  for (const p of prims) {
    if (opts.layers && !opts.layers(p.layer)) continue
    const info = layerInfo(p.layer)
    const isUv = p.layer.startsWith('UV-')
    let opacity = p.opacity ?? 1
    const colour = (hex: string | undefined): string | undefined => {
      if (hex === undefined) return undefined
      if (opts.mono) return '#000000'
      if (!info.spot) return hex
      if (spotMode === 'black') return '#000000'
      return info.preview
    }
    if (isUv && spotMode === 'preview') opacity *= opts.uvOpacity ?? 0.45

    if (p.t === 'image') {
      let attrs = ` href="${esc(p.href)}" width="1" height="1" preserveAspectRatio="none" transform="matrix(${p.m.map(n).join(' ')})"`
      let wrapOpen = ''
      let wrapClose = ''
      if (p.clip) {
        const cid = `${id}-c${seq++}`
        defs += `<clipPath id="${cid}"><path d="${segsToD(p.clip)}"/></clipPath>`
        wrapOpen = `<g clip-path="url(#${cid})">`
        wrapClose = '</g>'
      }
      if (p.grey || opts.mono) {
        needGrey = true
        attrs += ` filter="url(#${id}-grey)"`
      }
      if (opacity < 1) attrs += ` opacity="${n(opacity)}"`
      body += `${wrapOpen}<image${attrs}/>${wrapClose}`
      continue
    }

    let fill = 'none'
    if (p.gradient && !opts.mono && !(info.spot && spotMode === 'black')) {
      const gid = `${id}-g${seq++}`
      const g = p.gradient
      defs += `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${n(g.x0)}" y1="${n(g.y0)}" x2="${n(g.x1)}" y2="${n(g.y1)}"><stop offset="0" stop-color="${g.from}"/><stop offset="1" stop-color="${g.to}"/></linearGradient>`
      fill = `url(#${gid})`
    } else if (p.gradient) {
      fill = '#000000'
    } else if (p.fill !== undefined) {
      fill = colour(p.fill)!
      if (p.layer === 'Hologram' && spotMode === 'preview') {
        needHolo = true
        fill = `url(#${id}-holo)`
        opacity *= 0.8
      }
    }
    let a = ` d="${segsToD(p.segs)}" fill="${fill}"`
    if (p.evenOdd) a += ' fill-rule="evenodd"'
    if (p.stroke !== undefined && p.strokeW) {
      a += ` stroke="${colour(p.stroke)}" stroke-width="${n(p.strokeW)}" stroke-linecap="round" stroke-linejoin="round"`
      if (p.dash) a += ` stroke-dasharray="${p.dash.map(n).join(' ')}"`
    }
    if (opacity < 1) a += ` opacity="${n(opacity)}"`
    if (isUv && spotMode === 'glow') a += ` filter="url(#${id}-glow)"`
    body += `<path${a}/>`
  }

  if (needGrey) defs += `<filter id="${id}-grey"><feColorMatrix type="saturate" values="0"/></filter>`
  if (needHolo) {
    defs += `<linearGradient id="${id}-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9d6ff"/><stop offset=".25" stop-color="#d9f7e6"/><stop offset=".5" stop-color="#fff3c4"/><stop offset=".75" stop-color="#ffd1e8"/><stop offset="1" stop-color="#cfd8ff"/></linearGradient>`
  }
  if (spotMode === 'glow') {
    defs += `<filter id="${id}-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.35" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
  }
  return (defs ? `<defs>${defs}</defs>` : '') + body
}

export interface SvgDocOpts extends SvgOpts {
  w: number
  h: number
  bleedMm?: number
  /** Page background; card printers want white, proofs may leave it transparent. */
  background?: string
}

export function svgDocument(prims: Prim[], o: SvgDocOpts): string {
  const b = o.bleedMm ?? 0
  const W = o.w + 2 * b
  const H = o.h + 2 * b
  const bg = o.background ? `<rect x="${-b}" y="${-b}" width="${n(W)}" height="${n(H)}" fill="${o.background}"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}mm" height="${n(H)}mm" viewBox="${-b} ${-b} ${n(W)} ${n(H)}">${bg}${primsToSvg(prims, o)}</svg>`
}
