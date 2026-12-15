// Display list to press-ready PDF.
//
// What makes the file usable by a card manufacturer:
//  - true vector output in millimetre-accurate coordinates, text already converted to outlines
//  - TrimBox and BleedBox set, optional crop marks in the slug
//  - process colour written as DeviceCMYK, black as K only
//  - every special feature (each UV ink, hologram position, technical guides) on its own named
//    layer AND in its own spot colour (a /Separation colour space), set to overprint, so it comes
//    out as a separate plate and never knocks a hole in the artwork beneath
//  - the technical layer flagged as non-printing
//
// The content stream is written directly; pdf-lib is used for the file container and for
// embedding images.

import { PDFDocument, PDFName, PDFRef, PDFString, type PDFDict } from 'pdf-lib'
import { hexToCmyk, hexToRgb, rgbToCmyk } from './colour'
import type { Seg } from './path'
import { LAYERS, layerInfo, type ExportLayer, type Prim } from './prims'

const K = 72 / 25.4 // points per millimetre

export interface PdfPage {
  /** Finished (trim) size in mm. */
  w: number
  h: number
  bleedMm: number
  prims: Prim[]
}

export type ResolvedImage =
  | { bytes: Uint8Array; kind: 'jpg' | 'png' }
  /** Plain pixels, four bytes each (red, green, blue, opacity). Asked for with `raw`. */
  | { bytes: Uint8Array; kind: 'rgba'; w: number; h: number }

export interface PdfOpts {
  title: string
  pages: PdfPage[]
  /** Crop marks and a slug margin around the bleed. Off for print-at-size files. */
  marks?: boolean
  /** `cmyk` for manufacturers; `rgb` for desktop card printer drivers, which expect RGB. */
  colour?: 'cmyk' | 'rgb'
  layers?: (layer: ExportLayer) => boolean
  /**
   * Draw a special layer as ordinary colour instead of a spot plate: return the colour to use.
   * For documents meant to be read (the checking playbook), not for print files.
   */
  spotAs?: (layer: ExportLayer) => string | undefined
  /** Set to false to leave out the named layers (optional content), for pages embedded elsewhere. */
  layered?: boolean
  /** Supplies image bytes as JPEG or PNG. Other formats must be converted by the caller. */
  /**
   * Supplies image bytes as JPEG or PNG. Other formats must be converted by the caller. For a
   * CMYK document `raw` is set: a supplier that can return plain pixels should, so the picture
   * is converted to press inks the same way as the flat colours around it.
   */
  image: (href: string, opts: { grey: boolean; raw?: boolean }) => Promise<ResolvedImage>
}

const f = (v: number) => {
  const s = v.toFixed(4)
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

function pathOps(segs: Seg[]): string {
  let s = ''
  for (const g of segs) {
    if (g[0] === 'M') s += `${f(g[1])} ${f(g[2])} m\n`
    else if (g[0] === 'L') s += `${f(g[1])} ${f(g[2])} l\n`
    else if (g[0] === 'C') s += `${f(g[1])} ${f(g[2])} ${f(g[3])} ${f(g[4])} ${f(g[5])} ${f(g[6])} c\n`
    else s += 'h\n'
  }
  return s
}

export { hexToCmyk, hexToRgb }

const safeName = (s: string) => s.replace(/[^A-Za-z0-9]/g, '')

export async function buildPdf(opts: PdfOpts): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const ctx = doc.context
  const cmyk = (opts.colour ?? 'cmyk') === 'cmyk'
  doc.setTitle(opts.title)
  doc.setCreator('badgeforge')
  doc.setProducer('badgeforge (pdf-lib)')
  doc.setCreationDate(new Date())
  ;(doc as unknown as { getInfoDict(): PDFDict }).getInfoDict().set(PDFName.of('Trapped'), PDFName.of('False'))

  const used = new Set<ExportLayer>()
  for (const p of opts.pages) for (const prim of p.prims) if (!opts.layers || opts.layers(prim.layer)) used.add(prim.layer)
  const layered = opts.layered !== false
  const layerList = layered ? LAYERS.filter((l) => used.has(l.id)) : []

  // --- Shared objects: layers (optional content groups), spot colours, graphics states ------
  const ocg = new Map<ExportLayer, PDFRef>()
  for (const l of layerList) {
    const d: Record<string, unknown> = { Type: 'OCG', Name: PDFString.of(l.label) }
    if (!l.printing) d.Usage = { Print: { PrintState: 'OFF' }, Export: { ExportState: 'OFF' } }
    ocg.set(l.id, ctx.register(ctx.obj(d as never)))
  }
  const ocgRefs = [...ocg.values()]
  const nonPrinting = layerList.filter((l) => !l.printing).map((l) => ocg.get(l.id)!)
  if (layered) doc.catalog.set(
    PDFName.of('OCProperties'),
    ctx.obj({
      OCGs: ocgRefs,
      D: {
        Name: PDFString.of('Layers'),
        Order: ocgRefs,
        ON: ocgRefs,
        AS: nonPrinting.length ? [{ Event: 'Print', Category: ['Print'], OCGs: nonPrinting }] : [],
      },
    } as never),
  )

  const colourSpaces = new Map<string, PDFRef>()
  const spotSpace = (name: string, alt: [number, number, number, number]) => {
    let ref = colourSpaces.get(name)
    if (!ref) {
      const fn = ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: alt, N: 1 })
      ref = ctx.register(ctx.obj([PDFName.of('Separation'), PDFName.of(name), PDFName.of('DeviceCMYK'), fn]))
      colourSpaces.set(name, ref)
    }
    return ref
  }

  const overprint = ctx.register(ctx.obj({ Type: 'ExtGState', OP: true, op: true, OPM: 1 }))
  const alphaStates = new Map<number, PDFRef>()
  const alphaState = (a: number) => {
    const key = Math.round(a * 100)
    let ref = alphaStates.get(key)
    if (!ref) {
      ref = ctx.register(ctx.obj({ Type: 'ExtGState', ca: key / 100, CA: key / 100 }))
      alphaStates.set(key, ref)
    }
    return { ref, name: `GA${key}` }
  }

  const images = new Map<string, PDFRef>()
  const imageFor = async (href: string, grey: boolean): Promise<PDFRef> => {
    const key = (grey ? 'g:' : 'c:') + href
    let ref = images.get(key)
    if (!ref) {
      const r = await opts.image(href, { grey, raw: cmyk })
      if (r.kind === 'rgba') {
        // Pixel by pixel into the same inks as the vector colours, with opacity as a soft mask.
        const n = r.w * r.h
        const inks = new Uint8Array(n * 4)
        const alpha = new Uint8Array(n)
        let seeThrough = false
        let last = -1
        let c: number[] = [0, 0, 0, 0]
        for (let i = 0; i < n; i++) {
          const o = i * 4
          const packed = (r.bytes[o] << 16) | (r.bytes[o + 1] << 8) | r.bytes[o + 2]
          if (packed !== last) {
            c = rgbToCmyk(r.bytes[o] / 255, r.bytes[o + 1] / 255, r.bytes[o + 2] / 255)
            last = packed
          }
          inks[o] = Math.round(c[0] * 255)
          inks[o + 1] = Math.round(c[1] * 255)
          inks[o + 2] = Math.round(c[2] * 255)
          inks[o + 3] = Math.round(c[3] * 255)
          alpha[i] = r.bytes[o + 3]
          if (alpha[i] < 255) seeThrough = true
        }
        const dict: Record<string, unknown> = { Type: 'XObject', Subtype: 'Image', Width: r.w, Height: r.h, ColorSpace: 'DeviceCMYK', BitsPerComponent: 8 }
        if (seeThrough) dict.SMask = ctx.register(ctx.flateStream(alpha, { Type: 'XObject', Subtype: 'Image', Width: r.w, Height: r.h, ColorSpace: 'DeviceGray', BitsPerComponent: 8 }))
        ref = ctx.register(ctx.flateStream(inks, dict as Parameters<typeof ctx.flateStream>[1]))
      } else ref = (r.kind === 'jpg' ? await doc.embedJpg(r.bytes) : await doc.embedPng(r.bytes)).ref
      images.set(key, ref)
    }
    return ref
  }

  for (const pg of opts.pages) {
    const slug = opts.marks ? 6 : 0
    const off = pg.bleedMm + slug
    const W = (pg.w + 2 * off) * K
    const H = (pg.h + 2 * off) * K
    const page = doc.addPage([W, H])
    page.setTrimBox(off * K, off * K, pg.w * K, pg.h * K)
    page.setBleedBox(slug * K, slug * K, (pg.w + 2 * pg.bleedMm) * K, (pg.h + 2 * pg.bleedMm) * K)

    const res = {
      ColorSpace: ctx.obj({}),
      ExtGState: ctx.obj({ GSop: overprint }),
      XObject: ctx.obj({}),
      Properties: ctx.obj({}),
      Shading: ctx.obj({}),
    }
    let shadeSeq = 0
    let imgSeq = 0
    const imgNames = new Map<PDFRef, string>()

    // Millimetres, origin at the top-left corner of the trimmed card, y down.
    let s = `q\n${f(K)} 0 0 ${f(-K)} ${f(off * K)} ${f((pg.h + off) * K)} cm\n1 J 1 j\n`
    let open: ExportLayer | null = null
    const switchLayer = (layer: ExportLayer | null) => {
      if (!layered || layer === open) return
      if (open) s += 'EMC\n'
      if (layer) {
        const name = 'OC' + safeName(layer)
        res.Properties.set(PDFName.of(name), ocg.get(layer)!)
        s += `/OC /${name} BDC\n`
      }
      open = layer
    }

    for (const p of pg.prims) {
      if (opts.layers && !opts.layers(p.layer)) continue
      switchLayer(p.layer)
      const flat = opts.spotAs?.(p.layer)
      const info = flat === undefined ? layerInfo(p.layer) : { ...layerInfo(p.layer), spot: null }
      const opacity = p.opacity ?? 1
      s += 'q\n'
      // Artwork may run far past the card (a large circle, a turned block); it stops at the bleed.
      if (p.layer !== 'Technical' && p.layer !== 'Reserved') s += `${f(-pg.bleedMm)} ${f(-pg.bleedMm)} ${f(pg.w + 2 * pg.bleedMm)} ${f(pg.h + 2 * pg.bleedMm)} re W n\n`

      // Colour setup. `stroking` picks the upper-case (stroke) or lower-case (fill) operator.
      const setColour = (hex: string, stroking: boolean) => {
        if (info.spot) {
          const csName = 'CS' + safeName(info.spot)
          res.ColorSpace.set(PDFName.of(csName), spotSpace(info.spot, info.alt))
          // Transparency on a spot plate is expressed as a tint of that ink.
          return `/${csName} ${stroking ? 'CS' : 'cs'} ${f(opacity)} ${stroking ? 'SCN' : 'scn'}\n`
        }
        if (!cmyk) {
          const [r, g, b] = hexToRgb(flat ?? hex)
          return `${f(r)} ${f(g)} ${f(b)} ${stroking ? 'RG' : 'rg'}\n`
        }
        let c = hexToCmyk(hex)
        if (p.layer === 'Black-K') {
          const [r, g, b] = hexToRgb(hex)
          c = [0, 0, 0, 1 - (0.299 * r + 0.587 * g + 0.114 * b)]
        }
        return `${c.map(f).join(' ')} ${stroking ? 'K' : 'k'}\n`
      }
      if (info.spot) s += '/GSop gs\n'
      else if (opacity < 1) {
        const a = alphaState(opacity)
        res.ExtGState.set(PDFName.of(a.name), a.ref)
        s += `/${a.name} gs\n`
      }

      if (p.clip) s += pathOps(p.clip) + 'W n\n'
      if (p.t === 'image') {
        const img = await imageFor(p.href, !!p.grey)
        let name = imgNames.get(img)
        if (!name) {
          name = `Im${imgSeq++}`
          imgNames.set(img, name)
          res.XObject.set(PDFName.of(name), img)
        }
        // PDF image space has y up; ours has y down, so flip inside the unit square.
        s += `${p.m.map(f).join(' ')} cm\n1 0 0 -1 0 1 cm\n/${name} Do\n`
      } else if (p.gradient && !info.spot) {
        const g = p.gradient
        const name = `Sh${shadeSeq++}`
        const space = cmyk ? 'DeviceCMYK' : 'DeviceRGB'
        const conv = cmyk ? hexToCmyk : hexToRgb
        res.Shading.set(
          PDFName.of(name),
          ctx.obj({
            ShadingType: 2,
            ColorSpace: space,
            Coords: [g.x0, g.y0, g.x1, g.y1],
            Function: { FunctionType: 2, Domain: [0, 1], C0: conv(g.from), C1: conv(g.to), N: 1 },
            Extend: [true, true],
          }),
        )
        s += pathOps(p.segs) + `${p.evenOdd ? 'W*' : 'W'} n\n/${name} sh\n`
      } else {
        const fill = p.fill ?? (p.gradient ? p.gradient.from : undefined)
        const stroke = p.stroke !== undefined && p.strokeW ? p.stroke : undefined
        if (fill !== undefined) s += setColour(fill, false)
        if (stroke !== undefined) {
          s += setColour(stroke, true) + `${f(p.strokeW!)} w\n`
          if (p.dash) s += `[${p.dash.map(f).join(' ')}] 0 d\n`
        }
        s += pathOps(p.segs)
        if (fill !== undefined && stroke !== undefined) s += p.evenOdd ? 'B*\n' : 'B\n'
        else if (fill !== undefined) s += p.evenOdd ? 'f*\n' : 'f\n'
        else if (stroke !== undefined) s += 'S\n'
        else s += 'n\n'
      }
      s += 'Q\n'
    }
    switchLayer(null)

    if (opts.marks) {
      // Crop marks in registration colour (prints on every plate), outside the bleed.
      res.ColorSpace.set(PDFName.of('CSAll'), spotSpace('All', [1, 1, 1, 1]))
      s += '/CSAll CS 1 SCN\n0.1 w\n'
      const b = pg.bleedMm
      const len = 4
      for (const [x, sx] of [[0, -1], [pg.w, 1]] as const) {
        for (const [y, sy] of [[0, -1], [pg.h, 1]] as const) {
          s += `${f(x + sx * (b + 0.5))} ${f(y)} m ${f(x + sx * (b + 0.5 + len))} ${f(y)} l S\n`
          s += `${f(x)} ${f(y + sy * (b + 0.5))} m ${f(x)} ${f(y + sy * (b + 0.5 + len))} l S\n`
        }
      }
    }
    s += 'Q\n'

    const stream = ctx.flateStream(s)
    page.node.set(PDFName.of('Contents'), ctx.register(stream))
    page.node.set(PDFName.of('Resources'), ctx.obj(res))
  }

  return doc.save({ useObjectStreams: false })
}

/** Names of the spot colours a PDF built from these pages will contain; listed in the spec. */
export function spotsUsed(pages: PdfPage[]): string[] {
  const out = new Set<string>()
  for (const p of pages) for (const prim of p.prims) {
    const spot = layerInfo(prim.layer).spot
    if (spot) out.add(spot)
  }
  return [...out]
}
