// Builds the export packages. Two audiences:
//
//  Manufacturer package   vector PDFs with bleed, spot-colour layers and crop marks; SVGs;
//                         proofs; the specification sheet; a data template.
//  Printer package        images at the printer's pixel size (colour, black panel, UV panel),
//                         a print-at-size PDF, and optionally every person's finished card.
//
// Suppliers disagree on whether guides and sample data belong in the press file (see the
// research notes), so the manufacturer package always contains both a clean press file and a
// layered guide file.

import { zipSync, strToU8 } from 'fflate'
import { tech as techById } from '../data'
import type { Issue } from '../engine/lint'
import type { Estimate } from '../engine/pricing'
import type { RouteSpec } from '../engine/routes'
import type { Rating } from '../engine/security'
import { cardSize } from '../model/card'
import type { Design, PersonRecord, SideId } from '../model/types'
import { holoBrief, hologramParts } from '../gen/hologram'
import { holoPrims, lookupPhoto, sidePrims, technicalPrims, type PhotoSource, type RenderCtx } from '../render/elements'
import { scale, transformSegs } from '../render/path'
import type { FontSet } from '../render/fonts'
import { buildPdf, type PdfPage } from '../render/pdf'
import { isHolo, type ExportLayer, type Prim } from '../render/prims'
import { svgDocument } from '../render/svg'
import { resolveImage, svgToPng } from './raster'
import { specHtml, specMarkdown } from './spec'
import { csvTemplate, pixelSize, today } from './template'

export { csvTemplate, pixelSize }

export interface PackageInput {
  design: Design
  spec: RouteSpec
  rating: Rating
  price: Estimate
  issues: Issue[]
  fonts: FontSet
  people: PersonRecord[]
  photos: Record<string, PhotoSource>
  onProgress?: (message: string) => void
}

const slug = (s: string) => s.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'badge'
const isUv = (l: ExportLayer) => l.startsWith('UV-')
const PRINTING = (l: ExportLayer) => l !== 'Technical' && l !== 'Placeholder'

function sidesOf(d: Design): SideId[] {
  return d.card.sides === 2 ? ['front', 'back'] : ['front']
}

function ctxFor(input: PackageInput, record?: PersonRecord): RenderCtx {
  return {
    fonts: input.fonts,
    design: input.design,
    record,
    photo: (name) => lookupPhoto(input.photos, name),
    final: !!record,
  }
}

export async function manufacturerPackage(input: PackageInput): Promise<{ name: string; bytes: Uint8Array }> {
  const { design: d, spec } = input
  const { w, h } = cardSize(d.card)
  const name = slug(d.name)
  const say = input.onProgress ?? (() => {})
  const files: Record<string, Uint8Array> = {}
  const listing: { path: string; purpose: string }[] = []
  const put = (path: string, data: Uint8Array | string, purpose: string) => {
    files[path] = typeof data === 'string' ? strToU8(data) : data
    listing.push({ path, purpose })
  }
  const bleed = spec.desktop ? 3 : spec.bleedMm
  const frame = { bleedMm: bleed, safeMm: spec.safeMm }
  const ctx = ctxFor(input)
  const prims: Record<string, Prim[]> = {}
  for (const side of sidesOf(d)) prims[side] = sidePrims(side, ctx)

  say('Writing the press file')
  const pressPages: PdfPage[] = sidesOf(d).map((side) => ({ w, h, bleedMm: bleed, prims: prims[side] }))
  put(
    `artwork/${name}-press.pdf`,
    await buildPdf({ title: `${d.name} (press artwork)`, pages: pressPages, marks: true, colour: 'cmyk', layers: PRINTING, image: resolveImage }),
    'Print-ready vector artwork: CMYK, fonts outlined, bleed and crop marks, special inks as spot colours on named layers. No guides or sample data. One page per side.',
  )

  say('Writing the layered guide file')
  const guidePages: PdfPage[] = sidesOf(d).map((side) => ({ w, h, bleedMm: bleed, prims: [...prims[side], ...technicalPrims(d, side, frame, techById)] }))
  put(
    `artwork/${name}-layered-guide.pdf`,
    await buildPdf({ title: `${d.name} (layered guide)`, pages: guidePages, marks: true, colour: 'cmyk', image: resolveImage }),
    'The same artwork plus two extra layers: sample personal data showing where names and photos go, and a non-printing technical layer with cut line, safe area and chip or stripe keep-outs.',
  )

  say('Writing SVG and proof images')
  for (const side of sidesOf(d)) {
    put(`artwork/${name}-${side}.svg`, svgDocument(prims[side], { w, h, bleedMm: bleed, id: side, layers: PRINTING, uvOpacity: 1, holo: 'flat' }), `Vector artwork for the ${side}, for suppliers who prefer SVG or want to open it in a drawing program.`)
    const px = pixelSize(d, 300)
    put(
      `proofs/${name}-${side}-proof.png`,
      await svgToPng(svgDocument(prims[side], { w, h, id: side + 'p', layers: (l) => !isUv(l) && l !== 'Technical', background: '#ffffff' }), px.w, px.h),
      `What the finished ${side} looks like in normal light, with sample data. For approval, not for printing.`,
    )
    if (prims[side].some((p) => isUv(p.layer))) {
      const uv =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#12092b"/>` +
        svgDocument(prims[side], { w, h, id: side + 'u', layers: isUv, spot: 'glow', uvOpacity: 1 }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>') +
        '</svg>'
      put(`proofs/${name}-${side}-uv-proof.png`, await svgToPng(uv, px.w, px.h, '#12092b'), `Simulation of the ${side} under a 365 nm ultraviolet lamp.`)
    }
  }

  // Custom holograms: the artwork for the hologram maker, enlarged, one layer per part.
  const holos = sidesOf(d).flatMap((side) => d.sides[side].filter((e) => e.type === 'hologram' && !e.hidden && e.art).map((el) => ({ side, el })))
  if (holos.length) say('Writing the hologram artwork')
  for (const [i, { side, el }] of holos.entries()) {
    if (el.type !== 'hologram') continue
    const S = el.shape === 'full-face' ? 2 : 10
    const m = scale(S)
    const big: Prim[] = holoPrims(el, ctx).map((p) =>
      p.t === 'image'
        ? { ...p, m: [p.m[0] * S, p.m[1] * S, p.m[2] * S, p.m[3] * S, p.m[4] * S, p.m[5] * S] }
        : { ...p, segs: transformSegs(p.segs, m), strokeW: p.strokeW ? p.strokeW * S : p.strokeW },
    )
    const tag = `${name}-hologram${holos.length > 1 ? `-${i + 1}` : ''}`
    put(
      `hologram/${tag}-artwork-${S}x.pdf`,
      await buildPdf({ title: `${d.name}: hologram artwork (${S}× size)`, pages: [{ w: el.w * S, h: el.h * S, bleedMm: 0, prims: big }], colour: 'cmyk', image: resolveImage }),
      `Artwork for the custom hologram on the ${side}, drawn at ${S} times its real size (${el.w.toFixed(1)} × ${el.h.toFixed(1)} mm). Each part is on its own named layer and in its own spot colour: foil outline, background, main image, second image and microtext. For the hologram maker, with the brief.`,
    )
    put(`hologram/${tag}-artwork-${S}x.svg`, svgDocument(big, { w: el.w * S, h: el.h * S, id: `h${i}`, holo: 'flat' }), 'The same hologram artwork as SVG, one colour per layer, for makers who prefer to open it in a drawing program.')
    const parts = hologramParts(input.fonts, el.art!, el.w, el.h, el.shape, d.brand?.font ?? 'inter')
    put(
      `hologram/${tag}-brief.txt`,
      [`Hologram brief: ${d.name}`, `Position: ${side} of the card, ${el.x.toFixed(1)} mm from the left edge and ${el.y.toFixed(1)} mm from the top edge.`, '', ...holoBrief(el, parts).map((l) => `- ${l}`), '', 'The artwork shows the design intent. Please redraw fine detail to suit your process and send a proof before making the master.', ''].join('\n'),
      'What each layer of the hologram artwork is and the optical effect wanted for it. Send it with the artwork when asking for a quotation.',
    )
  }

  put('data/people-template.csv', csvTemplate(d), 'Column layout for the list of cardholders, with one example row. Fill in one row per card.')
  put('design.badgeforge.json', JSON.stringify(d, null, 1), 'The editable design. Open it at the badgeforge site to make changes.')

  const date = today()
  const specFiles = [...listing, { path: 'specification.md', purpose: 'This document.' }, { path: 'specification.html', purpose: 'This document, formatted for printing.' }, { path: 'README.txt', purpose: 'Where to start.' }]
  const md = specMarkdown({ design: d, spec, rating: input.rating, price: input.price, issues: input.issues, files: specFiles, date })
  files['specification.md'] = strToU8(md)
  files['specification.html'] = strToU8(specHtml(md, `${d.name}: card specification`))
  files['README.txt'] = strToU8(readme(d, spec, name, 'manufacturer'))

  say('Compressing')
  return { name: `${name}-manufacturer-package.zip`, bytes: zipSync(files, { level: 6 }) }
}

export async function printerPackage(input: PackageInput, opts: { batch: boolean }): Promise<{ name: string; bytes: Uint8Array }> {
  const { design: d, spec } = input
  const { w, h } = cardSize(d.card)
  const name = slug(d.name)
  const say = input.onProgress ?? (() => {})
  const files: Record<string, Uint8Array> = {}
  const listing: { path: string; purpose: string }[] = []
  const put = (path: string, data: Uint8Array | string, purpose: string) => {
    files[path] = typeof data === 'string' ? strToU8(data) : data
    listing.push({ path, purpose })
  }
  const dpi = spec.dpi ?? 300
  const px = pixelSize(d, dpi, spec.printer?.canvasPx)
  const ctx = ctxFor(input)

  say('Rendering template images')
  for (const side of sidesOf(d)) {
    const prims = sidePrims(side, ctx)
    const vis = (l: ExportLayer) => !isUv(l) && l !== 'Technical' && l !== 'Hologram' && !isHolo(l)
    put(
      `template/${name}-${side}-${dpi}dpi.png`,
      await svgToPng(svgDocument(prims, { w, h, id: side, layers: vis, background: '#ffffff' }), px.w, px.h),
      `The ${side} with sample data at ${px.w} × ${px.h} pixels (${dpi} dpi${spec.printer?.canvasPx ? `, the full-card size ${spec.printer.brand} documents for this printer` : ''}). Import as the card background in your printer software, or print as is to check colours.`,
    )
    if (prims.some((p) => p.layer === 'Black-K')) {
      put(
        `template/${name}-${side}-K-panel.png`,
        await svgToPng(svgDocument(prims, { w, h, id: side + 'k', layers: (l) => l === 'Black-K', mono: true, background: '#ffffff' }), px.w, px.h),
        `Only the items meant for the resin black (K) panel on the ${side}, in pure black. Use it where your printer software takes a separate K image.`,
      )
    }
    if (prims.some((p) => isUv(p.layer))) {
      put(
        `template/${name}-${side}-UV-panel.png`,
        await svgToPng(svgDocument(prims, { w, h, id: side + 'f', layers: isUv, spot: 'black', uvOpacity: 1, background: '#ffffff' }), px.w, px.h),
        `The UV artwork for the ${side} as black on white. Assign it to the fluorescent (F) panel in your printer software. A card-printer UV ribbon prints one colour, whichever colours the design names.`,
      )
    }
  }

  say('Writing the print-at-size PDF')
  const pdfPages = (record?: PersonRecord): PdfPage[] => {
    const c = ctxFor(input, record)
    return sidesOf(d).map((side) => ({ w, h, bleedMm: 0, prims: sidePrims(side, c).filter((p) => !isUv(p.layer) && p.layer !== 'Technical' && p.layer !== 'Hologram' && !isHolo(p.layer)) }))
  }
  put(
    `template/${name}-sample.pdf`,
    await buildPdf({ title: `${d.name} (sample)`, pages: pdfPages(), colour: 'rgb', image: resolveImage }),
    'The card at exact size with sample data. Print with the card printer’s driver at 100% scale, no fit-to-page.',
  )

  if (opts.batch && input.people.length) {
    say(`Rendering ${input.people.length} cards`)
    const pages: PdfPage[] = []
    for (const person of input.people) pages.push(...pdfPages(person))
    put(
      `cards/${name}-all-cards.pdf`,
      await buildPdf({ title: `${d.name} (${input.people.length} cards)`, pages, colour: 'rgb', image: resolveImage }),
      `Every person’s finished card, ${d.card.sides === 2 ? 'front then back, ' : ''}in the order of your list. Print at 100% scale${d.card.sides === 2 ? ' with duplex on' : ''}. Contains personal data: handle and delete accordingly.`,
    )
  }

  put('data/people-template.csv', csvTemplate(d), 'Column layout for the list of cardholders, with one example row.')
  put('design.badgeforge.json', JSON.stringify(d, null, 1), 'The editable design. Open it at the badgeforge site to make changes.')
  const date = today()
  const specFiles = [...listing, { path: 'specification.md', purpose: 'Card specification and checklist.' }, { path: 'specification.html', purpose: 'The same, formatted for printing.' }, { path: 'README.txt', purpose: 'Where to start.' }]
  const md = specMarkdown({ design: d, spec, rating: input.rating, price: input.price, issues: input.issues, files: specFiles, date })
  files['specification.md'] = strToU8(md)
  files['specification.html'] = strToU8(specHtml(md, `${d.name}: card specification`))
  files['README.txt'] = strToU8(readme(d, spec, name, 'printer'))

  say('Compressing')
  return { name: `${name}-printer-package.zip`, bytes: zipSync(files, { level: 6 }) }
}

function readme(d: Design, spec: RouteSpec, name: string, kind: 'manufacturer' | 'printer'): string {
  const lines = [
    `${d.name}`,
    '='.repeat(d.name.length),
    '',
    `Card artwork package made with badgeforge on ${today()}.`,
    `Production route: ${spec.label}.`,
    '',
  ]
  if (kind === 'manufacturer') {
    lines.push(
      'WHAT TO SEND YOUR SUPPLIER',
      '',
      `1. artwork/${name}-press.pdf`,
      '   The print-ready file. Vector, CMYK, fonts outlined, with bleed and crop marks.',
      '   Special inks (UV, hologram position) are separate spot colours on named layers.',
      '',
      `2. artwork/${name}-layered-guide.pdf`,
      '   The same artwork with sample personal data and a non-printing technical layer',
      '   (cut line, safe area, chip and stripe positions). Some suppliers want these',
      '   kept out of the press file and some want them in it; this way they have both.',
      '',
      '3. specification.html (or .md)',
      '   Card build, technology, security features with briefs, colours, personal data',
      '   layout and photo requirements. Read it through before sending: it lists any',
      '   open design issues and the questions to settle with the supplier.',
      '',
      '4. data/people-template.csv, filled in, plus the photo files, once the supplier',
      '   has told you how they want personal data delivered. Send personal data only',
      '   over a channel you both trust.',
      '',
      'BEFORE YOU ORDER',
      '',
      '- Ask for a printed proof and check colours, special inks and text sizes on it.',
      '- Confirm the chip technology, key ownership and what is encoded on each card.',
      '- The PDF is not certified PDF/X. If the supplier requires PDF/X, they can',
      '  convert it in their prepress software; all the content they need is present.',
    )
  } else {
    lines.push(
      'HOW TO PRINT',
      '',
      `1. template/${name}-sample.pdf prints one sample card at exact size. In the`,
      '   printer driver choose the card size CR80, scale 100%, no fit-to-page.',
      '',
      '2. For day-to-day issuing, import the template PNG as the background in your',
      '   card software and place the name and photo fields as listed in',
      '   specification.html, or print cards/…-all-cards.pdf if you made a batch here.',
      '',
      '3. Black text and barcodes are pure black so the driver prints them with the',
      '   resin black (K) panel. Keep "print black with K panel" switched on.',
      '',
      '4. If the design has UV artwork, assign the UV-panel PNG to the fluorescent',
      '   (F) panel of a UV ribbon in your printer software.',
      '',
      'Files that contain people’s names and photos are personal data. Keep them only',
      'as long as you need them.',
    )
  }
  lines.push('', 'Estimates and supplier details in the specification are researched planning', 'figures with sources, not quotations.', '')
  return lines.join('\r\n')
}
