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
  /**
   * How hologram artwork is drawn: `shine` imitates foil (the default), `flat` gives each layer
   * its own solid colour, as in the files for the hologram maker.
   */
  holo?: 'shine' | 'flat'
  /** Viewing angle for `shine`, 0 to 1. Shifts the colours; past the middle the second image shows. */
  tilt?: number
}

// Foil colours, cycled along the gradient. Starting further along the list imitates a tilt.
const FOIL = ['#9fb4ff', '#8ff0c0', '#fff08a', '#ff9ccb', '#b59cff', '#8fd8ff']
const FOIL_DEEP = ['#2a5bd7', '#0e9f6e', '#c98a00', '#d6308f', '#6b3fd6', '#1d8fc2']

function foilGradient(id: string, palette: string[], tilt: number, angle: number): string {
  const n = palette.length
  const shift = tilt * n
  const stops: string[] = []
  for (let i = 0; i <= n; i++) {
    const f = (i + shift) % n
    const a = palette[Math.floor(f) % n]
    stops.push(`<stop offset="${n4(i / n)}" stop-color="${a}"/>`)
  }
  const r = ((angle + tilt * 90) * Math.PI) / 180
  const x = Math.cos(r) / 2
  const y = Math.sin(r) / 2
  return `<linearGradient id="${id}" x1="${n4(0.5 - x)}" y1="${n4(0.5 - y)}" x2="${n4(0.5 + x)}" y2="${n4(0.5 + y)}">${stops.join('')}</linearGradient>`
}
const n4 = (v: number) => +v.toFixed(4)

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
  const shine = (opts.holo ?? 'shine') === 'shine' && spotMode === 'preview' && !opts.mono
  const tilt = Math.min(1, Math.max(0, opts.tilt ?? 0.25))
  // The second image replaces the first past the middle of the tilt, if the design has one.
  const hasB = prims.some((p) => p.layer === 'Holo-Image-B')
  const showB = hasB && tilt >= 0.5
  const holoFill: Partial<Record<ExportLayer, string>> = { 'Holo-Background': `${id}-hb`, 'Holo-Image-A': `${id}-hi`, 'Holo-Image-B': `${id}-hi`, 'Holo-Microtext': `${id}-hm` }
  let needHoloArt = false

  for (const p of prims) {
    if (opts.layers && !opts.layers(p.layer)) continue
    if (shine && ((p.layer === 'Holo-Image-B' && !showB) || (p.layer === 'Holo-Image-A' && showB))) continue
    const info = layerInfo(p.layer)
    const foil = shine ? holoFill[p.layer] : undefined
    if (foil) needHoloArt = true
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
      if (p.layer === 'Hologram' && spotMode === 'preview' && shine) {
        needHolo = true
        fill = `url(#${id}-holo)`
        opacity *= 0.8
      }
      if (foil) fill = `url(#${foil})`
    }
    let a = ` d="${segsToD(p.segs)}" fill="${fill}"`
    if (p.evenOdd) a += ' fill-rule="evenodd"'
    if (p.stroke !== undefined && p.strokeW) {
      a += ` stroke="${foil ? `url(#${foil})` : colour(p.stroke)}" stroke-width="${n(p.strokeW)}" stroke-linecap="round" stroke-linejoin="round"`
      if (p.dash) a += ` stroke-dasharray="${p.dash.map(n).join(' ')}"`
    }
    if (opacity < 1) a += ` opacity="${n(opacity)}"`
    if (isUv && spotMode === 'glow') a += ` filter="url(#${id}-glow)"`
    if (p.clip) {
      const cid = `${id}-c${seq++}`
      defs += `<clipPath id="${cid}"><path d="${segsToD(p.clip)}"/></clipPath>`
      body += `<g clip-path="url(#${cid})"><path${a}/></g>`
    } else body += `<path${a}/>`
  }

  if (needGrey) defs += `<filter id="${id}-grey"><feColorMatrix type="saturate" values="0"/></filter>`
  if (needHolo) {
    defs += foilGradient(`${id}-holo`, ['#c9d6ff', '#d9f7e6', '#fff3c4', '#ffd1e8', '#cfd8ff', '#e3d6ff'], tilt, 45)
  }
  if (needHoloArt) {
    defs += foilGradient(`${id}-hb`, FOIL, tilt, 20) + foilGradient(`${id}-hi`, FOIL_DEEP, 1 - tilt, 110) + `<linearGradient id="${id}-hm"><stop offset="0" stop-color="#4a5a86"/><stop offset="1" stop-color="#6b4f8c"/></linearGradient>`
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
