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
import { onsiteRoute, routeSpec, routeWords, twoStage, type RouteSpec } from '../engine/routes'
import type { Rating } from '../engine/security'
import { cardSize } from '../model/card'
import type { Design, PersonRecord, SideId } from '../model/types'
import { holoBrief, hologramParts } from '../gen/hologram'
import { addedOnSite, APPLIED_AFTER_PRINT, holoPrims, isVariable, lookupPhoto, sidePrims, technicalPrims, type PhotoSource, type RenderCtx } from '../render/elements'
import { ellipsePath, rectPath, rotate, scale, transformSegs, translate, mul } from '../render/path'
import type { FontSet } from '../render/fonts'
import { buildPdf, type PdfPage } from '../render/pdf'
import { isHolo, type ExportLayer, type Prim } from '../render/prims'
import { svgDocument } from '../render/svg'
import { resolveImage, svgToPng } from './raster'
import { withoutSecrets } from './checks'
import { isSvg } from '../model/assets'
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
const PRINTING = (l: ExportLayer) => l !== 'Technical' && l !== 'Reserved' && l !== 'Placeholder'
/** What goes to press: no hologram artwork (only its position), which lives in the hologram folder. */
const PRESS = (l: ExportLayer) => PRINTING(l) && !l.startsWith('Holo-')
const PLAIN: Record<string, string> = { ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', þ: 'th', ð: 'd', ı: 'i' }
/** A file name any system accepts: accents dropped (Żółć becomes Zolc), everything else unusual becomes a dash. */
export const safeName = (s: string) =>
  s
    .replace(/^.*[\\/]/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁøØđĐßæÆœŒþðı]/g, (c) => PLAIN[c])
    .replace(/[^\w.-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+(?=\.[a-z0-9]+$)|-+$/gi, '')
    .slice(0, 60)

/**
 * Colour blocks that run off the card, extended to the supplier's bleed. Layouts are drawn with
 * a 3 mm bleed; a supplier that asks for more gets it without the design being changed.
 */
export function bleedTo(d: Design, bleed: number): Design {
  const { w, h } = cardSize(d.card)
  const out = structuredClone(d)
  for (const side of ['front', 'back'] as SideId[]) {
    for (const el of out.sides[side]) {
      if (el.type !== 'shape' || el.shape !== 'rect' || el.rot || el.hidden) continue
      let x2 = el.x + el.w
      let y2 = el.y + el.h
      if (el.x < -0.01 && el.x > -bleed) el.x = -bleed
      if (el.y < -0.01 && el.y > -bleed) el.y = -bleed
      if (x2 > w + 0.01 && x2 < w + bleed) x2 = w + bleed
      if (y2 > h + 0.01 && y2 < h + bleed) y2 = h + bleed
      el.w = x2 - el.x
      el.h = y2 - el.y
    }
  }
  return out
}

function peopleCsv(d: Design, people: PersonRecord[], photoName: (p: PersonRecord) => string): string {
  // The photo column names the files as they are saved in this package.
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const rows = people.map((p) => d.fields.map((f) => q(f.kind === 'photo' ? photoName(p) : (p[f.key] ?? ''))).join(','))
  // The mark at the start tells spreadsheet programs the file is UTF-8, so accented names open correctly.
  return '\uFEFF' + [d.fields.map((f) => q(f.key)).join(','), ...rows].join('\r\n') + '\r\n'
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',')
  if (!/;base64/i.test(dataUrl.slice(0, comma))) return strToU8(decodeURIComponent(dataUrl.slice(comma + 1)))
  const bin = atob(dataUrl.slice(comma + 1))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export interface ManufacturerOptions {
  /** Add the list of people, their photos and a finished card for each, for a supplier who prints the names. */
  people?: boolean
  /** A copy for comparing suppliers: hidden checks and the design file are left out. */
  tender?: boolean
}

function sidesOf(d: Design): SideId[] {
  return d.card.sides === 2 ? ['front', 'back'] : ['front']
}

function ctxFor(input: PackageInput, record?: PersonRecord, part?: RenderCtx['part']): RenderCtx {
  return {
    fonts: input.fonts,
    design: input.design,
    record,
    photo: (name) => lookupPhoto(input.photos, name),
    final: !!record,
    part,
  }
}

/**
 * Outlines, on the non-printing Technical layer, of the areas that are printed later on site,
 * so the factory can see what must stay clear and unvarnished.
 */
export function reservedPrims(d: Design, side: SideId): Prim[] {
  return d.sides[side]
    .filter((el) => !el.hidden && el.type !== 'hologram' && addedOnSite(el, d))
    .map((el): Prim => {
      const local = el.type === 'photo' && el.shape === 'ellipse' ? ellipsePath(el.w / 2, el.h / 2, el.w / 2, el.h / 2) : rectPath(0, 0, el.w, el.h, 0)
      const m = el.rot ? mul(rotate(el.rot, el.x + el.w / 2, el.y + el.h / 2), translate(el.x, el.y)) : translate(el.x, el.y)
      return { t: 'path', layer: 'Reserved', segs: transformSegs(local, m), stroke: '#00a3e0', strokeW: 0.15, dash: [0.6, 0.6] }
    })
}

export async function manufacturerPackage(given: PackageInput, opts: ManufacturerOptions = {}): Promise<{ name: string; bytes: Uint8Array }> {
  const spec = given.spec
  const bleedMm = spec.desktop ? 3 : spec.bleedMm
  // The files are drawn from a copy: colour blocks reach this supplier's bleed, and a copy for
  // several bidders has the hidden checks taken out.
  const input: PackageInput = { ...given, design: bleedTo(opts.tender ? withoutSecrets(given.design) : given.design, bleedMm) }
  const d = input.design
  const { w, h } = cardSize(d.card)
  const name = slug(d.name)
  const say = input.onProgress ?? (() => {})
  const files: Record<string, Uint8Array> = {}
  const listing: { path: string; purpose: string }[] = []
  const put = (path: string, data: Uint8Array | string, purpose: string) => {
    files[path] = typeof data === 'string' ? strToU8(data) : data
    listing.push({ path, purpose })
  }
  const bleed = bleedMm
  const frame = { bleedMm: bleed, safeMm: spec.safeMm }
  const two = twoStage(d)
  const withPeople = !!opts.people && !two && !opts.tender && input.people.length > 0
  const ctx: RenderCtx = { ...ctxFor(input), filmOutline: true }
  const look = ctxFor(input)
  const prims: Record<string, Prim[]> = {}
  // What the supplier prints. In two-stage production that leaves out everything added on site.
  const press: Record<string, Prim[]> = {}
  for (const side of sidesOf(d)) {
    prims[side] = sidePrims(side, ctx)
    press[side] = two ? sidePrims(side, { ...ctxFor(input, undefined, 'shell'), filmOutline: true }) : prims[side]
  }

  say('Writing the press file')
  const pressPages: PdfPage[] = sidesOf(d).map((side) => ({ w, h, bleedMm: bleed, prims: press[side] }))
  put(
    `artwork/${name}-press.pdf`,
    await buildPdf({ title: `${d.name} (press artwork)`, pages: pressPages, marks: true, colour: 'cmyk', layers: PRESS, image: resolveImage }),
    two
      ? 'Print-ready artwork for the cards as they leave the factory: CMYK, text and shapes as vector outlines, bleed and crop marks, special inks as spot colours on named layers. It contains no names, photos or anything else that is added on site. One page per side.'
      : 'Print-ready artwork: CMYK, text and shapes as vector outlines, bleed and crop marks, special inks as spot colours on named layers. No guides or sample data. One page per side.',
  )

  say('Writing the layered guide file')
  const guidePages: PdfPage[] = sidesOf(d).map((side) => ({ w, h, bleedMm: bleed, prims: [...prims[side], ...technicalPrims(d, side, frame, techById), ...(two ? reservedPrims(d, side) : [])] }))
  put(
    `artwork/${name}-layered-guide.pdf`,
    await buildPdf({ title: `${d.name} (layered guide)`, pages: guidePages, marks: true, colour: 'cmyk', layers: (l) => !l.startsWith('Holo-'), image: resolveImage }),
    two
      ? 'The same artwork plus two extra layers: a sample of what is printed later on site (not to be printed at the factory), and two non-printing layers: a technical layer with cut line, safe area and chip or stripe keep-outs, and a “Printed on site” layer with a blue outline around each area that is printed later.'
      : 'The same artwork plus two extra layers: sample personal data showing where names and photos go, and a non-printing technical layer with cut line, safe area and chip or stripe keep-outs.',
  )

  say('Writing SVG and proof images')
  for (const side of sidesOf(d)) {
    put(`artwork/${name}-${side}.svg`, svgDocument(press[side], { w, h, bleedMm: bleed, id: side, layers: PRESS, uvOpacity: 1, holo: 'flat' }), `Vector artwork for the ${side}, for suppliers who prefer SVG or want to open it in a drawing program.`)
    const px = pixelSize(d, 300)
    if (two) {
      put(
        `proofs/${name}-${side}-as-delivered-proof.png`,
        await svgToPng(svgDocument(two ? sidePrims(side, ctxFor(input, undefined, 'shell')) : press[side], { w, h, id: side + 's', layers: (l) => !isUv(l) && l !== 'Technical', background: '#ffffff' }), px.w, px.h),
        `The ${side} as it should arrive from the factory, before anything is added on site. For approval, not for printing.`,
      )
    }
    put(
      `proofs/${name}-${side}-proof.png`,
      await svgToPng(svgDocument(sidePrims(side, look), { w, h, id: side + 'p', layers: (l) => !isUv(l) && l !== 'Technical', background: '#ffffff' }), px.w, px.h),
      two ? `The finished ${side} after names and photos have been added on site, with sample data. For reference.` : `What the finished ${side} looks like in normal light, with sample data. For approval, not for printing.`,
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

  // The logo as it was supplied, for a prepress operator who prefers to place it as vector.
  const logo = d.brand?.logo ? d.assets[d.brand.logo] : undefined
  if (logo) put(`artwork/logo-original.${isSvg(logo) ? 'svg' : /png/i.test(logo.mime) ? 'png' : /webp/i.test(logo.mime) ? 'webp' : 'jpg'}`, dataUrlBytes(logo.dataUrl), `Your logo file as you supplied it${isSvg(logo) ? ' (vector)' : ''}. In the artwork files it is placed as a picture; a supplier can swap in this original.`)

  if (withPeople) {
    say(`Rendering ${input.people.length} cards`)
    const photoKey = d.fields.find((f) => f.kind === 'photo')?.key ?? 'photo'
    const photoName = (p: PersonRecord) => {
      const src = p[photoKey] ? lookupPhoto(input.photos, p[photoKey]) : undefined
      // A name with no plain letters left (one written in Chinese, say) falls back to the row number.
      return src ? (safeName(p[photoKey].replace(/\.[a-z0-9]+$/i, '')) || `photo-${input.people.indexOf(p) + 1}`) + '.jpg' : (p[photoKey] ?? '')
    }
    put('people/people.csv', peopleCsv(d, input.people, photoName), `Your list of ${input.people.length} ${input.people.length === 1 ? 'person' : 'people'}, one row per card, in the column layout of section 5 of the specification. Personal data.`)
    const done = new Set<string>()
    for (const p of input.people) {
      const src = p[photoKey] ? lookupPhoto(input.photos, p[photoKey]) : undefined
      const fname = photoName(p)
      if (!src || done.has(fname)) continue
      done.add(fname)
      files[`people/photos/${fname}`] = dataUrlBytes(src.href)
    }
    if (done.size) listing.push({ path: 'people/photos/', purpose: `${done.size} photo ${done.size === 1 ? 'file' : 'files'}, named as in the photo column of people.csv. Personal data.` })
    const pages: PdfPage[] = []
    const shownLayer = (l: ExportLayer) => !isUv(l) && l !== 'Technical' && l !== 'Hologram' && !isHolo(l)
    const shown = (p: Prim) => shownLayer(p.layer)
    for (const person of input.people) for (const side of sidesOf(d)) pages.push({ w, h, bleedMm: 0, prims: sidePrims(side, ctxFor(given, person)).filter(shown) })
    put(
      `people/${name}-all-cards.pdf`,
      await buildPdf({ title: `${d.name} (${input.people.length} cards)`, pages, colour: 'rgb', image: resolveImage }),
      `Every person’s finished card at exact card size, ${d.card.sides === 2 ? 'front then back, ' : ''}in the order of your list. For a bureau that prints one ready-made file per card, and for you to check names and photos before ordering. Personal data.`,
    )
    // Bureaus that take uploads usually want one picture per card side.
    if (input.people.length <= 60) {
      for (const [i, person] of input.people.entries()) {
        const who = (safeName([person.first_name, person.last_name].filter(Boolean).join('-')) || safeName(person.card_id ?? '') || `card-${i + 1}`).toLowerCase()
        for (const side of sidesOf(d)) {
          const px = pixelSize(d, 300)
          files[`people/cards/${String(i + 1).padStart(3, '0')}-${who}-${side}.png`] = await svgToPng(svgDocument(sidePrims(side, ctxFor(given, person)), { w, h, id: `c${i}${side}`, layers: shownLayer, background: '#ffffff' }), px.w, px.h)
        }
      }
      listing.push({ path: 'people/cards/', purpose: `One picture per card side at 300 dpi (${pixelSize(d, 300).w} × ${pixelSize(d, 300).h} pixels), numbered in the order of your list, for bureaus that take one upload per card. Personal data.` })
    }
  } else if (!two) put('data/people-template.csv', csvTemplate(d), 'Column layout for the list of cardholders, with one example row. Fill in one row per card.')
  if (!opts.tender) put('design.badgeforge.json', JSON.stringify(given.design, null, 1), 'The editable design, for you. Open it at the badgeforge site to make changes. It holds every hidden check, so do not pass it on with the artwork unless the supplier needs it.')

  const date = today()
  const specFiles = [...listing, { path: 'specification.md', purpose: 'This document.' }, { path: 'specification.html', purpose: 'This document, formatted for printing.' }, { path: 'for-your-records/checklist-and-budget.html', purpose: 'The security checklist and the cost estimate. For you, not for the supplier.' }, { path: 'README.txt', purpose: 'Where to start.' }]
  const md = specMarkdown({ design: d, spec, rating: input.rating, price: input.price, issues: input.issues, files: specFiles, date, audience: 'supplier', tender: opts.tender })
  files['specification.md'] = strToU8(md)
  files['specification.html'] = strToU8(specHtml(md, `${d.name}: card specification`))
  const rec = specMarkdown({ design: d, spec, rating: input.rating, price: input.price, issues: input.issues, files: [], date, audience: 'records' })
  files['for-your-records/checklist-and-budget.md'] = strToU8(rec)
  files['for-your-records/checklist-and-budget.html'] = strToU8(specHtml(rec, `${d.name}: security checklist and budget`))
  files['README.txt'] = strToU8(readme(d, spec, name, 'manufacturer', { people: withPeople ? input.people.length : 0, tender: !!opts.tender, holo: holos.length > 0 }))

  say('Compressing')
  return { name: `${name}-${opts.tender ? 'tender' : 'manufacturer'}-package.zip`, bytes: zipSync(files, { level: 6 }) }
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
  // In two-stage production this package is for the on-site printer and holds only what it adds.
  const two = twoStage(d)
  const part = two ? ('onsite' as const) : undefined
  const pspec = two ? routeSpec(onsiteRoute(d)) : spec
  const dpi = pspec.dpi ?? 300
  const px = pixelSize(d, dpi, pspec.printer?.canvasPx)
  const ctx = ctxFor(input, undefined, part)
  const vis = (l: ExportLayer) => !isUv(l) && l !== 'Technical' && l !== 'Hologram' && !isHolo(l)
  const printedSides = sidesOf(d).filter((side) => !two || d.sides[side].some((el) => !el.hidden && el.type !== 'hologram' && addedOnSite(el, d)))

  say('Rendering template images')
  for (const side of printedSides) {
    const prims = sidePrims(side, ctx)
    put(
      `template/${name}-${side}-${dpi}dpi.png`,
      await svgToPng(svgDocument(prims, { w, h, id: side, layers: vis, background: '#ffffff' }), px.w, px.h),
      two
        ? `Only what is added to the ${side} on site, with sample data, at ${px.w} × ${px.h} pixels (${dpi} dpi${pspec.printer?.canvasPx ? `, the full-card size ${pspec.printer.brand} documents for this printer` : ''}). Everything else is white, so the printer leaves the factory print alone. Use it to position the name and photo fields in your card software.`
        : `The ${side} with a sample person at ${px.w} × ${px.h} pixels (${dpi} dpi${spec.printer?.canvasPx ? `, the full-card size ${spec.printer.brand} documents for this printer` : ''}). Shows where each field sits; print it as is to check colours. Do not use it as the background: it has the sample name and photo in it.`,
    )
    if (!two) {
      put(
        `template/${name}-${side}-background-${dpi}dpi.png`,
        await svgToPng(svgDocument(sidePrims(side, ctxFor(input, undefined, 'shell')), { w, h, id: side + 'b', layers: vis, background: '#ffffff' }), px.w, px.h),
        `The ${side} without any person on it: only the fixed design. Import this one as the card background in your card software, then add the name and photo fields on top.`,
      )
    }
    const kPrims = sidePrims(side, { ...ctx, trueLayers: true })
    if (kPrims.some((p) => p.layer === 'Black-K')) {
      put(
        `template/${name}-${side}-K-panel.png`,
        await svgToPng(svgDocument(kPrims, { w, h, id: side + 'k', layers: (l) => l === 'Black-K', mono: true, background: '#ffffff' }), px.w, px.h),
        `Only the items meant for the resin black (K) panel on the ${side}, with sample data, in black. Use it where your printer software takes a separate K image.`,
      )
    }
    if (prims.some((p) => isUv(p.layer))) {
      put(
        `template/${name}-${side}-UV-panel.png`,
        await svgToPng(svgDocument(prims, { w, h, id: side + 'f', layers: isUv, spot: 'black', uvOpacity: 1, background: '#ffffff' }), px.w, px.h),
        `The UV artwork for the ${side} as black on white, with sample data. Assign it to the UV (fluorescent) panel of the ribbon in your printer software; ribbon makers name that panel differently. A card-printer UV panel glows one colour, whichever colours the design names.`,
      )
    }
  }

  say('Writing the print-at-size PDF')
  const pdfPages = (record?: PersonRecord): PdfPage[] => {
    const c = ctxFor(input, record, part)
    return printedSides.map((side) => ({ w, h, bleedMm: 0, prims: sidePrims(side, c).filter((p) => !isUv(p.layer) && p.layer !== 'Technical' && p.layer !== 'Hologram' && !isHolo(p.layer)) }))
  }
  put(
    `template/${name}-sample.pdf`,
    await buildPdf({ title: `${d.name} (sample)`, pages: pdfPages(), colour: 'rgb', image: resolveImage }),
    two
      ? 'What is added on site, at exact size with sample data. Print it on a pre-printed card with the card printer’s driver at 100% scale, no fit-to-page, to check that it lands where the factory left room for it.'
      : 'The card at exact size with sample data. Print with the card printer’s driver at 100% scale, no fit-to-page.',
  )
  if (two) {
    // A picture of the whole finished card, so the person at the printer knows what to expect.
    const whole = ctxFor(input)
    for (const side of sidesOf(d)) {
      const p300 = pixelSize(d, 300)
      put(
        `reference/${name}-${side}-finished.png`,
        await svgToPng(svgDocument(sidePrims(side, whole), { w, h, id: side + 'w', layers: vis, background: '#ffffff' }), p300.w, p300.h),
        `What the finished ${side} should look like once the on-site print is on the pre-printed card. For comparison only: do not print it.`,
      )
    }
    const pages: PdfPage[] = printedSides.map((side) => ({ w, h, bleedMm: 0, prims: [...sidePrims(side, ctx).filter((p) => vis(p.layer)), ...alignmentPrims(d, side, w, h)] }))
    put(
      `template/${name}-alignment-test.pdf`,
      await buildPdf({ title: `${d.name} (alignment test)`, pages, colour: 'rgb', layers: () => true, image: resolveImage }),
      'The on-site print with a thin outline around each item and a mark at each corner. Print it on one pre-printed card first: if the outlines sit off-centre in the spaces left for them, adjust the print offset in the printer driver before printing real cards.',
    )
  }

  if (opts.batch && input.people.length) {
    say(`Rendering ${input.people.length} cards`)
    const pages: PdfPage[] = []
    for (const person of input.people) pages.push(...pdfPages(person))
    // Personal details in UV ink need their own page per card, for the ribbon's UV panel.
    const uvPersonal = printedSides.some((side) => d.sides[side].some((el) => !el.hidden && el.layer === 'uv' && isVariable(el)))
    if (uvPersonal) {
      const uvPages: PdfPage[] = []
      for (const person of input.people) for (const side of printedSides) uvPages.push({ w, h, bleedMm: 0, prims: sidePrims(side, ctxFor(input, person, part)).filter((p) => isUv(p.layer)) })
      put(
        `cards/${name}-all-cards-UV-panel.pdf`,
        await buildPdf({ title: `${d.name} (UV panel, ${input.people.length} cards)`, pages: uvPages, colour: 'rgb', layered: false, spotAs: (l) => (isUv(l) ? '#000000' : undefined), image: resolveImage }),
        'The UV artwork for each person, black on white, page for page with the all-cards file. It goes to the UV (fluorescent) panel of the ribbon. Contains personal data.',
      )
    }
    put(
      `cards/${name}-all-cards.pdf`,
      await buildPdf({ title: `${d.name} (${input.people.length} cards)`, pages, colour: 'rgb', image: resolveImage }),
      two
        ? `Each person’s names and photo, ${printedSides.length === 2 ? 'front then back, ' : ''}in the order of your list, to print onto the pre-printed cards. Print at 100% scale${printedSides.length === 2 ? ' with duplex on' : ''}. Contains personal data: handle and delete accordingly.`
        : `Every person’s finished card, ${d.card.sides === 2 ? 'front then back, ' : ''}in the order of your list. Print at 100% scale${d.card.sides === 2 ? ' with duplex on' : ''}. Contains personal data: handle and delete accordingly.`,
    )
  }

  put('data/people-template.csv', csvTemplate(d), 'Column layout for the list of cardholders, with one example row.')
  put('design.badgeforge.json', JSON.stringify(d, null, 1), 'The editable design. Open it at the badgeforge site to make changes.')
  const date = today()
  const specFiles = [...listing, { path: 'specification.md', purpose: 'Card specification and checklist.' }, { path: 'specification.html', purpose: 'The same, formatted for printing.' }, { path: 'README.txt', purpose: 'Where to start.' }]
  const md = specMarkdown({ design: d, spec: two ? spec : pspec, rating: input.rating, price: input.price, issues: input.issues, files: specFiles, date })
  files['specification.md'] = strToU8(md)
  files['specification.html'] = strToU8(specHtml(md, `${d.name}: card specification`))
  files['README.txt'] = strToU8(readme(d, spec, name, 'printer'))

  say('Compressing')
  return { name: `${name}-${two ? 'on-site-printing' : 'printer'}-package.zip`, bytes: zipSync(files, { level: 6 }) }
}

/** Hairline boxes round each on-site item and corner ticks, for the alignment test print. */
function alignmentPrims(d: Design, side: SideId, w: number, h: number): Prim[] {
  const t = 3
  const m = 1.5
  const ticks: Prim[] = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ].map(([x, y, sx, sy]): Prim => ({ t: 'path', layer: 'Black-K', segs: [['M', x + sx * t, y], ['L', x, y], ['L', x, y + sy * t]], stroke: '#000000', strokeW: 0.15 }))
  return [...reservedPrims(d, side).map((p): Prim => ({ ...p, layer: 'Black-K', stroke: '#000000', dash: undefined } as Prim)), ...ticks]
}

function readme(d: Design, spec: RouteSpec, name: string, kind: 'manufacturer' | 'printer', opts: { people?: number; tender?: boolean; holo?: boolean } = {}): string {
  const two = twoStage(d)
  const site = two ? routeSpec(onsiteRoute(d)) : null
  const lines = [
    `${d.name}`,
    '='.repeat(d.name.length),
    '',
    `Card artwork package made with badgeforge on ${today()}.`,
    `Production route: ${spec.label}${site ? `, with names and photos added on site (${routeWords(site)})` : ''}.`,
    '',
  ]
  if (two && kind === 'manufacturer') {
    lines.push(
      'THESE CARDS ARE MADE IN TWO STAGES',
      '',
      'The supplier prints the fixed design. Names, photos and anything else personal',
      `are added later on our own card printer (${routeWords(site!)}). Please do not print`,
      'any sample data.',
      '',
      'WHAT TO SEND YOUR SUPPLIER',
      '',
      `1. artwork/${name}-press.pdf`,
      '   The print-ready file: the card as it should leave the factory. CMYK, text and',
      '   shapes as vector outlines, with bleed and crop marks. Special inks are spot',
      '   colours on named layers.',
      '',
      `2. artwork/${name}-layered-guide.pdf`,
      '   The same artwork with a sample of the on-site print and a non-printing',
      '   layer. Blue outlines on the “Printed on site” layer mark the areas we print',
      '   on later.',
      '',
      '3. specification.html (or .md)',
      '   Section 5 lists what is printed on site and where.',
      '',
      'QUESTIONS TO SETTLE WITH THE SUPPLIER BEFORE ORDERING',
      '',
      `- We will print on these cards with a ${site!.cls === 'desktop-retransfer' ? 'retransfer' : site!.cls === 'desktop-inkjet' ? 'inkjet' : 'dye-sublimation'} card printer. Is the`,
      '  finished surface suitable for that? Printer makers ask for polished PVC or a',
      '  polished PVC overlay. If the cards are varnished, has that been tested?',
      '- Will the areas marked for on-site printing be kept clear of any foil or',
      '  hologram stamped onto the surface?',
      '- How far can the printed design shift from card to card? Our on-site print has',
      '  to land in the spaces left for it.',
      '- How are unprinted and spoiled cards counted, packed and delivered? These are',
      '  blank passes: we need to account for every one.',
      '- Please send printed samples that we can test in our own printer before the',
      '  full run.',
      '',
      'KEEPING THE PRE-PRINTED CARDS SAFE',
      '',
      '- Store them locked away and count them in and out, like a cheque book.',
      '- Record how many are issued, spoiled and destroyed.',
      ...(opts.holo ? ['', 'The hologram folder holds the artwork and brief for the custom hologram. It', 'goes to whoever makes the hologram, which may be a different firm.'] : []),
      '',
      'KEEP FOR YOURSELF',
      '',
      '- for-your-records/checklist-and-budget.html: the security checklist and the',
      '  cost estimate. A supplier does not need to see what you expect to pay.',
      '- design.badgeforge.json: the editable design, with every hidden check in it.',
    )
  } else if (two) {
    lines.push(
      'THESE CARDS ARE MADE IN TWO STAGES',
      '',
      'The cards arrive from the supplier with the fixed design already printed. This',
      'package holds only what you add on site: names, photos and other personal',
      'details. Everything else in these files is white, so the printer leaves the',
      'factory print alone.',
      '',
      'HOW TO PRINT',
      '',
      `1. Print template/${name}-alignment-test.pdf on one pre-printed card, at 100%`,
      '   scale with no fit-to-page. Each item has a thin outline. If the outlines do',
      '   not sit centred in the spaces left for them, adjust the print offset in the',
      '   printer driver and try again. Destroy the test cards afterwards.',
      '',
      `2. For day-to-day issuing, set up the name and photo fields in your card`,
      `   software as listed in specification.html, using the template PNG as a guide`,
      '   to position them (do not print the guide itself as a background), or print',
      '   cards/…-all-cards.pdf if you made a batch here.',
      '',
      '3. Load the cards the same way round every time. A card fed upside down gets',
      '   its name printed over the wrong end of the design.',
      '',
      '4. Black text and barcodes are pure black so the driver prints them with the',
      '   resin black (K) panel. Keep "print black with K panel" switched on.',
      '',
      '5. A colour ribbon has no white: white is the bare card. Light text over a',
      '   dark factory colour will not show; the design checks flag this before you',
      '   order.',
      '',
      'Count the pre-printed cards in and out, and destroy spoiled ones. Files that',
      'contain people’s names and photos are personal data. Keep them only as long as',
      'you need them.',
    )
  } else if (kind === 'manufacturer') {
    const bureau = spec.cls === 'bureau'
    const chip = d.techs.length > 0
    const inks = (['front', 'back'] as SideId[]).some((sd) => d.sides[sd].some((el) => !el.hidden && (el.layer === 'uv' || el.type === 'hologram')))
    const who = bureau ? 'the print bureau' : 'your supplier'
    if (opts.tender) {
      lines.push(
        'THIS IS A COPY FOR COMPARING SUPPLIERS',
        '',
        'The hidden checks in the design (deliberate errors, secret marks, hidden',
        'images) are left out of every file here, and so is the editable design file.',
        'Send the full package only to the supplier you choose.',
        '',
      )
    }
    lines.push(bureau ? 'WHAT TO DO NOW' : 'WHAT TO SEND YOUR SUPPLIER', '')
    if (bureau) {
      lines.push(
        `You order from ${spec.manufacturer ? spec.manufacturer.name : 'the print bureau you choose'} and pay them directly. Most bureaus`,
        'take the order on their website: you upload the artwork (and the list of',
        'people, if they print the names), choose a quantity and pay. Ask first if',
        'anything below does not match their order form.',
        '',
      )
    }
    lines.push(
      `1. artwork/${name}-press.pdf`,
      `   The print-ready file, with bleed and crop marks${inks ? '. Special inks (UV, hologram' : '.'}`,
      ...(inks ? ['   position) are separate spot colours on named layers.'] : []),
      '',
    )
    if (opts.people) {
      lines.push(
        `2. people/${name}-all-cards.pdf and people/cards/`,
        `   A finished card for each of your ${opts.people} people. Use these if ${who}`,
        '   prints one ready-made file per card. Check every name and photo first.',
        '',
        '3. people/people.csv and people/photos/',
        `   Your list and photos, if ${who} sets the names themselves.`,
        '',
        '4. specification.html',
        `   Sizes, colours and where each name and photo goes. Send it if ${who} asks`,
        '   how the card is built.',
        '',
        'The people folder holds personal data. Send it only by a method you both',
        'trust, and delete your copy of this package once the cards have arrived.',
      )
    } else {
      lines.push(
        `2. artwork/${name}-layered-guide.pdf`,
        '   The same artwork with sample personal data and a non-printing technical layer',
        `   (cut line, safe area${chip ? ', chip and stripe positions' : ''}). Some suppliers want these`,
        '   kept out of the press file and some want them in it; this way they have both.',
        '',
        '3. specification.html (or .md)',
        `   Card build, ${chip ? 'technology, ' : ''}${d.features.length ? 'security features with briefs, ' : ''}colours, personal data`,
        '   layout and photo requirements. Read it through before sending: it lists any',
        '   open design issues.',
        '',
        '4. data/people-template.csv, filled in, plus the photo files, once the supplier',
        '   has told you how they want personal data delivered. Send personal data only',
        '   over a channel you both trust. (If you load your people on the People step',
        '   before exporting, the package can include the filled-in list, the photos and',
        '   a finished card for each person.)',
      )
    }
    if (opts.holo) lines.push('', 'The hologram folder holds the artwork and brief for the custom hologram. It', 'goes to whoever makes the hologram, which may be a different firm.')
    lines.push(
      '',
      'KEEP FOR YOURSELF',
      '',
      '- for-your-records/checklist-and-budget.html: the security checklist and the',
      '  cost estimate. A supplier does not need to see what you expect to pay.',
      ...(opts.tender ? [] : ['- design.badgeforge.json: the editable design, with every hidden check in it.']),
      '',
      'BEFORE YOU ORDER',
      '',
      `- Ask for a ${bureau ? 'proof (a picture or one printed card)' : 'printed proof'} and check colours${inks ? ', special inks' : ''} and text sizes on it.`,
      ...(chip ? ['- Confirm the chip technology, key ownership and what is encoded on each card.'] : []),
      ...(bureau ? ['- Ask about their smallest order, delivery time, and the price of one or two', '  extra cards later for new starters.', ...(d.card.slot !== 'none' ? ['- The slot is punched by the bureau. Lanyards, clips or holders are ordered', '  separately.'] : [])] : []),
      ...(bureau ? [] : ['- The PDF is not certified PDF/X, and pictures in it carry transparency. If the', '  supplier requires PDF/X they can convert it in their prepress software.', '- Colours are a plain conversion to CMYK with no colour profile. Fine lines and', '  microtext are drawn in those mixed colours; agree with the supplier which', '  single ink they will run them in.']),
    )
  } else {
    const uv = (['front', 'back'] as SideId[]).some((sd) => d.sides[sd].some((el) => !el.hidden && el.layer === 'uv'))
    const film = d.features.some((f) => APPLIED_AFTER_PRINT.has(f))
    const p = spec.printer
    lines.push(
      'HOW TO PRINT',
      '',
      `1. template/${name}-sample.pdf prints one sample card at exact size. In the`,
      '   printer driver choose the card size CR80, scale 100%, no fit-to-page.',
      '',
      '2. For day-to-day issuing, import the background PNG (the card without any',
      '   sample person) as the background in your card software and place the name',
      '   and photo fields as listed in specification.html. The other template PNG',
      '   shows the sample person so you can see where each field sits. Or print',
      '   cards/…-all-cards.pdf if you made a batch here.',
      '',
      '3. Black text and barcodes set to Black (K) are pure black so the driver prints',
      '   them with the resin black (K) panel. Keep "print black with K panel" on.',
      ...(uv ? ['', '4. The design has UV artwork. It needs a ribbon with a UV (fluorescent) panel:', '   assign the UV-panel PNG to that panel in your printer software. A card', '   printer’s UV panel glows one colour, whichever colours the design names.'] : []),
      '',
      'WHAT THE PRINTER NEEDS',
      '',
      `- ${d.card.sides === 2 ? (p ? (p.flags.includes('dual-sided') ? 'Two-sided printing: built in on this model.' : p.optionalFlags.includes('dual-sided') ? 'Two-sided printing: needs the dual-sided option on this model, or turn each card over by hand.' : 'Two-sided printing: this model prints one side; turn each card over and feed it again.') : 'Two-sided printing: a dual-sided printer, or turn each card over by hand.') : 'One printed side.'}`,
      ...(uv ? ['- A colour ribbon with a UV (fluorescent) panel.'] : []),
      ...(film ? ['- A lamination module and the film or overlaminate chosen in the design.'] : []),
      ...(d.techs.length ? ['- The cards arrive with the chip inside but not set up for your doors. Someone', '  has to encode them: your access-control installer, the card supplier, or an', '  encoder in the printer. Settle who before buying cards.'] : []),
      '',
      'Files that contain people’s names and photos are personal data. Keep them only',
      'as long as you need them.',
    )
  }
  if (kind === 'manufacturer') lines.push('', 'Supplier details in the specification come from public sources: confirm them', 'with the supplier. The cost estimate in for-your-records is a planning figure,', 'not a quotation.', '')
  else lines.push('', 'Estimates in the specification are researched planning figures with sources,', 'not quotations.', '')
  return lines.join('\r\n')
}
