// The checking playbook: a PDF handed to the people who look at badges. It shows this card,
// says what to check and in what order, and gives a one-page cheat sheet.
//
// Two editions are made from the same design:
//  - the guard copy shows every check that works when many people know it;
//  - the supervisor copy adds the checks that only work while few people know them (deliberate
//    errors, secret marks, hidden images), with their exact positions.
// The guard copy is drawn from a version of the artwork with those secrets taken out, so that
// enlarging the pictures in it reveals nothing.
//
// Text is real text (searchable, readable by screen readers) in the standard Helvetica face.
// Card pictures are embedded as vector artwork from the same display list as the print files,
// so the enlarged details stay sharp.

import {
  PDFDocument,
  StandardFonts,
  appendBezierCurve,
  clip,
  closePath,
  endPath,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFEmbeddedPage,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'
import { guidance, guidanceFor, type Guidance } from '../data'
import { CR80, cardSize } from '../model/card'
import { KIND_LABEL } from '../model/templates'
import type { BadgeKind, Design, SideId, Source } from '../model/types'
import { contrast, hexToRgb, mix, readableOn } from '../render/colour'
import { twoStage } from '../engine/routes'
import { addedOnSite, fillTemplate, layoutText, sidePrims, type RenderCtx } from '../render/elements'
import type { FontSet } from '../render/fonts'
import { rectPath } from '../render/path'
import { buildPdf, type PdfOpts, type PdfPage } from '../render/pdf'
import { isHolo, layerInfo, type ExportLayer, type Prim } from '../render/prims'
import { checkpoints, TOOL_LABEL, withoutSecrets, type Box, type CheckPoint, type CheckTool } from './checks'

export { withoutSecrets }

export type Edition = 'guard' | 'supervisor'

export interface PlaybookInput {
  design: Design
  /** The other designs kept alongside this one (visitor pass, contractor pass and so on). */
  others?: Design[]
  fonts: FontSet
  photo?: RenderCtx['photo']
  image: PdfOpts['image']
  edition: Edition
  paper?: 'a4' | 'letter'
  /** ISO date shown on the cover. */
  date: string
}

type View = 'normal' | 'uv' | 'tilted'
const K = 72 / 25.4
const isUv = (l: ExportLayer) => l.startsWith('UV-')

const INK = '#1a1f29'
const MUTED = '#5b6573'
const LINE = '#cfd6df'
const PALE = '#f2f5f9'
const GOOD = '#12693f'
const BAD = '#a3231a'
const NAVY = '#1f2a44'

const LEVEL_LABEL: Record<1 | 2 | 3, string> = { 1: 'At a glance', 2: 'Closer check', 3: 'Specialist' }

const KIND_RULE: Record<BadgeKind, string> = {
  staff: 'Worn by employees. Check the photo against the wearer and the expiry date.',
  contractor: 'Worn by people who work here but are employed by someone else. It should carry a photo and a real end date; after that date it is not valid.',
  visitor: 'Worn by people let in for a visit. The wearer should be with their host, and the pass should not open doors on its own. It is valid only for the date shown and is handed back on leaving.',
  temporary: 'A short-term stand-in, for example when someone’s own badge is missing or not yet made. Check the date: it is valid for a short time only.',
}

const sidesOf = (d: Design): SideId[] => (d.card.sides === 2 ? ['front', 'back'] : ['front'])

/** How the special layers are drawn in each picture. `undefined` leaves a layer out. */
function viewPrims(prims: Prim[], view: View, w: number, h: number): { prims: Prim[]; spotAs: (l: ExportLayer) => string | undefined } {
  if (view === 'uv') {
    return {
      prims: [...prims.filter((p) => !isUv(p.layer) && p.layer !== 'Technical' && !isHolo(p.layer) && p.layer !== 'Hologram'), { t: 'path', layer: 'Artwork', segs: rectPath(0, 0, w, h), fill: '#0d0720', opacity: 0.88 }, ...prims.filter((p) => isUv(p.layer))],
      spotAs: (l) => (isUv(l) ? layerInfo(l).preview : undefined),
    }
  }
  const tilted = view === 'tilted'
  const colours: Partial<Record<ExportLayer, string>> = tilted
    ? { Hologram: '#d9d2c2', 'Holo-Background': '#c48a2a', 'Holo-Image-B': '#0b7f58', 'Holo-Microtext': '#8a5a12' }
    : { Hologram: '#cdd5e3', 'Holo-Background': '#7d96d8', 'Holo-Image-A': '#5b3fc4', 'Holo-Microtext': '#3f5fb8' }
  return {
    prims: prims.filter((p) => !isUv(p.layer) && p.layer !== 'Technical' && p.layer !== (tilted ? 'Holo-Image-A' : 'Holo-Image-B')),
    spotAs: (l) => colours[l],
  }
}

// --- A small page-layout helper over pdf-lib, measured from the top-left in points ------------

class Layout {
  page!: PDFPage
  y = 0
  readonly M = 42
  readonly pages: { page: PDFPage; section: string }[] = []
  private charset: Set<number>
  section = ''
  /** Colour of headings, bullets and numbered discs: the brand colour when it is dark enough to read. */
  accent = NAVY
  pale = PALE

  constructor(
    readonly pdf: PDFDocument,
    readonly font: PDFFont,
    readonly bold: PDFFont,
    readonly W: number,
    readonly H: number,
  ) {
    this.charset = new Set(font.getCharacterSet())
  }

  get inner() {
    return this.W - 2 * this.M
  }
  get bottom() {
    return this.H - this.M - 16
  }

  newPage(section = this.section) {
    this.section = section
    this.page = this.pdf.addPage([this.W, this.H])
    this.pages.push({ page: this.page, section })
    this.y = this.M + 22
  }

  ensure(height: number) {
    if (this.y + height > this.bottom) this.newPage()
  }

  /** Standard fonts cover Western European text only; anything else is replaced. */
  clean(s: string): string {
    let out = ''
    for (const ch of s.replace(/\s+/g, ' ')) {
      const c = ch.codePointAt(0)!
      if (this.charset.has(c)) out += ch
      else if (ch === '→') out += '->'
      else if (ch === '≥') out += 'at least '
      else if (ch === '≤') out += 'at most '
      else if (ch === ' ' || ch === ' ' || ch === ' ') out += ' '
      else out += '?'
    }
    return out
  }

  width(s: string, size: number, font = this.font) {
    return font.widthOfTextAtSize(s, size)
  }

  wrap(text: string, size: number, maxW: number, font = this.font): string[] {
    const lines: string[] = []
    let line = ''
    const push = () => {
      if (line) lines.push(line)
      line = ''
    }
    for (let word of this.clean(text).split(' ')) {
      if (!word) continue
      // A single token wider than the column (a long web address) is broken where it must be.
      while (this.width(word, size, font) > maxW) {
        let n = word.length - 1
        while (n > 1 && this.width((line ? line + ' ' : '') + word.slice(0, n), size, font) > maxW) n--
        if (line && n <= 1) {
          push()
          continue
        }
        line = (line ? line + ' ' : '') + word.slice(0, n)
        push()
        word = word.slice(n)
      }
      const next = line ? line + ' ' + word : word
      if (this.width(next, size, font) > maxW) {
        push()
        line = word
      } else line = next
    }
    push()
    return lines
  }

  colour(hex: string) {
    const [r, g, b] = hexToRgb(hex)
    return rgb(r, g, b)
  }

  line(text: string, x: number, yTop: number, size: number, o: { font?: PDFFont; color?: string } = {}) {
    this.page.drawText(this.clean(text), { x, y: this.H - yTop - size * 0.78, size, font: o.font ?? this.font, color: this.colour(o.color ?? INK) })
  }

  /** Draws wrapped text at (x, yTop) and returns its height. With `draw: false`, only measures. */
  block(text: string, x: number, yTop: number, maxW: number, size: number, o: { font?: PDFFont; color?: string; lead?: number; draw?: boolean } = {}): number {
    const lead = (o.lead ?? 1.36) * size
    const lines = this.wrap(text, size, maxW, o.font)
    if (o.draw !== false) lines.forEach((l, i) => this.line(l, x, yTop + i * lead, size, o))
    return lines.length * lead
  }

  /** Flowing paragraph at the cursor. */
  para(text: string, o: { size?: number; font?: PDFFont; color?: string; x?: number; width?: number; gap?: number } = {}) {
    const size = o.size ?? 10
    const x = o.x ?? this.M
    const w = o.width ?? this.W - this.M - x
    const h = this.block(text, x, this.y, w, size, { ...o, draw: false })
    this.ensure(h)
    this.block(text, x, this.y, w, size, o)
    this.y += h + (o.gap ?? 5)
  }

  heading(text: string, size = 20) {
    this.ensure(size * 2.4)
    this.line(text, this.M, this.y, size, { font: this.bold, color: this.accent })
    this.y += size * 1.5
  }

  sub(text: string) {
    this.ensure(40)
    this.y += 4
    this.line(text, this.M, this.y, 12.5, { font: this.bold })
    this.y += 19
  }

  rect(x: number, yTop: number, w: number, h: number, o: { fill?: string; stroke?: string; strokeW?: number; opacity?: number } = {}) {
    this.page.drawRectangle({
      x,
      y: this.H - yTop - h,
      width: w,
      height: h,
      color: o.fill ? this.colour(o.fill) : undefined,
      opacity: o.opacity,
      borderColor: o.stroke ? this.colour(o.stroke) : undefined,
      borderWidth: o.stroke ? (o.strokeW ?? 0.75) : 0,
    })
  }

  rule(x1: number, y1: number, x2: number, y2: number, color = LINE, thickness = 0.75) {
    this.page.drawLine({ start: { x: x1, y: this.H - y1 }, end: { x: x2, y: this.H - y2 }, color: this.colour(color), thickness })
  }

  disc(cx: number, cyTop: number, label: string, o: { r?: number; fill?: string } = {}) {
    const r = o.r ?? 8
    this.page.drawCircle({ x: cx, y: this.H - cyTop, size: r + 1.1, color: rgb(1, 1, 1) })
    this.page.drawCircle({ x: cx, y: this.H - cyTop, size: r, color: this.colour(o.fill ?? this.accent) })
    const size = label.length > 2 ? r * 0.9 : r * 1.15
    const w = this.width(label, size, this.bold)
    this.page.drawText(label, { x: cx - w / 2, y: this.H - cyTop - size * 0.36, size, font: this.bold, color: rgb(1, 1, 1) })
  }

  ring(cx: number, cyTop: number, r: number, color = BAD) {
    this.page.drawCircle({ x: cx, y: this.H - cyTop, size: r, borderColor: this.colour(color), borderWidth: 1.6 })
  }

  /** A titled paragraph with a bullet, used for lists of advice. */
  point(title: string, text: string, o: { number?: string; width?: number; x?: number } = {}) {
    const x = o.x ?? this.M
    const w = (o.width ?? this.W - this.M - x) - 16
    const h = 13 + this.block(text, 0, 0, w, 9.6, { draw: false })
    this.ensure(h + 6)
    if (o.number) this.disc(x + 6, this.y + 5.5, o.number, { r: 6 })
    else this.page.drawCircle({ x: x + 5, y: this.H - this.y - 5.5, size: 2, color: this.colour(this.accent) })
    this.line(title, x + 16, this.y, 10.3, { font: this.bold })
    this.block(text, x + 16, this.y + 13.5, w, 9.6, { color: '#2c3440' })
    this.y += h + 7
  }

  /**
   * Draws part of an embedded card picture. `region` is the part of the card to show, in mm;
   * it is scaled to fill the width given.
   */
  card(ep: PDFEmbeddedPage, card: { w: number; h: number }, x: number, yTop: number, wPt: number, region?: Box, o: { rounded?: boolean } = {}): number {
    const reg = region ?? { x: 0, y: 0, w: card.w, h: card.h }
    const s = wPt / reg.w
    const hPt = reg.h * s
    const yb = this.H - yTop - hPt
    const r = o.rounded ? CR80.radius * s : 0
    const c = r * 0.5523
    const path = () =>
      r
        ? [
            moveTo(x + r, yb),
            lineTo(x + wPt - r, yb),
            appendBezierCurve(x + wPt - r + c, yb, x + wPt, yb + r - c, x + wPt, yb + r),
            lineTo(x + wPt, yb + hPt - r),
            appendBezierCurve(x + wPt, yb + hPt - r + c, x + wPt - r + c, yb + hPt, x + wPt - r, yb + hPt),
            lineTo(x + r, yb + hPt),
            appendBezierCurve(x + r - c, yb + hPt, x, yb + hPt - r + c, x, yb + hPt - r),
            lineTo(x, yb + r),
            appendBezierCurve(x, yb + r - c, x + r - c, yb, x + r, yb),
            closePath(),
          ]
        : [moveTo(x, yb), lineTo(x + wPt, yb), lineTo(x + wPt, yb + hPt), lineTo(x, yb + hPt), closePath()]
    // White card body first, so transparent parts of the artwork do not show the page tint.
    this.page.pushOperators(pushGraphicsState(), ...path(), clip(), endPath())
    this.page.drawRectangle({ x, y: yb, width: wPt, height: hPt, color: rgb(1, 1, 1) })
    this.page.drawPage(ep, { x: x - reg.x * s, y: yb - (card.h - reg.y - reg.h) * s, width: card.w * s, height: card.h * s })
    this.page.pushOperators(popGraphicsState())
    if (r) {
      const d = `M ${r} 0 H ${wPt - r} C ${wPt - r + c} 0 ${wPt} ${r - c} ${wPt} ${r} V ${hPt - r} C ${wPt} ${hPt - r + c} ${wPt - r + c} ${hPt} ${wPt - r} ${hPt} H ${r} C ${r - c} ${hPt} 0 ${hPt - r + c} 0 ${hPt - r} V ${r} C 0 ${r - c} ${r - c} 0 ${r} 0 Z`
      this.page.drawSvgPath(d, { x, y: this.H - yTop, borderColor: this.colour('#8d97a5'), borderWidth: 0.7 })
    } else this.rect(x, yTop, wPt, hPt, { stroke: '#8d97a5', strokeW: 0.7 })
    return hPt
  }
}

// --- Picture regions --------------------------------------------------------------------------

/** The part of the card to enlarge for a check, shaped to fit a picture slot of the given ratio. */
function regionFor(c: CheckPoint, card: { w: number; h: number }, ratio: number): Box {
  let cx: number, cy: number, w: number
  if (c.mark) {
    cx = c.mark.x
    cy = c.mark.y
    // Lettering a quarter of a millimetre high needs about ten times life size to be read on paper.
    w = c.title === 'Secret mark' ? 9 : 6
  } else {
    const b = c.box!
    cx = b.x + b.w / 2
    cy = b.y + b.h / 2
    w = Math.max(b.w * 1.3, b.h * 1.3 * ratio, 15)
    // Tool checks on long thin features (a line of microtext) are shown close up, from the start.
    if (c.tool === 'loupe' && b.w > 22 && b.h < 6) {
      w = 15
      cx = b.x + 7.5
    }
  }
  let h = w / ratio
  if (w >= card.w || h >= card.h) {
    // Nearly the whole card: show it all, letterboxed to the card's own shape.
    return { x: 0, y: 0, w: card.w, h: card.h }
  }
  h = Math.min(h, card.h)
  const x = Math.min(Math.max(cx - w / 2, 0), card.w - w)
  const y = Math.min(Math.max(cy - h / 2, 0), card.h - h)
  return { x, y, w, h }
}

function unique(sources: Source[]): Source[] {
  const seen = new Set<string>()
  return sources.filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)))
}

// --- The document ----------------------------------------------------------------------------

export async function playbookPdf(input: PlaybookInput): Promise<Uint8Array> {
  const supervisor = input.edition === 'supervisor'
  const truth = input.design
  const shown = supervisor ? truth : withoutSecrets(truth)
  const card = cardSize(truth.card)
  const org = truth.brand?.org?.trim() || ''
  const kind = truth.kind ?? 'staff'

  // Checks always come from the true design, so the numbering is the same in both editions.
  const all = checkpoints(truth, input.fonts)
  const open = all.filter((c) => !c.restricted).sort((a, b) => a.level - b.level)
  const secret = all.filter((c) => c.restricted)
  const label = new Map<string, string>()
  open.forEach((c, i) => label.set(c.id, String(i + 1)))
  secret.forEach((c, i) => label.set(c.id, `S${i + 1}`))

  const pdf = await PDFDocument.create()
  const title = `${truth.name}: checking playbook (${supervisor ? 'supervisor copy' : 'guard copy'})`
  pdf.setTitle(title)
  pdf.setSubject('How to check this identity badge')
  pdf.setCreator('badgeforge')
  pdf.setProducer('badgeforge (pdf-lib)')
  pdf.setLanguage('en-GB')
  pdf.setCreationDate(new Date())
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const [W, H] = input.paper === 'letter' ? [612, 792] : [595.28, 841.89]
  const L = new Layout(pdf, font, bold, W, H)

  // --- Brand: the organisation's own colour and logo, where they stay readable ----------------
  const brandHex = /^#[0-9a-f]{6}$/i.test(truth.brand?.primary ?? '') ? truth.brand!.primary : NAVY
  // Headings and discs carry white or sit on white, so a pale brand colour falls back to navy.
  if (contrast(brandHex, '#ffffff') >= 4.5) {
    L.accent = brandHex
    L.pale = mix(brandHex, '#ffffff', 0.93)
  }
  const accentHex = /^#[0-9a-f]{6}$/i.test(truth.brand?.accent ?? '') ? truth.brand!.accent : brandHex
  let logo: { img: PDFImage; w: number; h: number } | undefined
  const logoAsset = truth.brand?.logo ? truth.assets[truth.brand.logo] : undefined
  if (logoAsset?.dataUrl) {
    try {
      const r = await input.image(logoAsset.dataUrl, { grey: false })
      const img = r.kind === 'jpg' ? await pdf.embedJpg(r.bytes) : await pdf.embedPng(r.bytes)
      logo = { img, w: img.width, h: img.height }
    } catch {
      // A logo that cannot be read is left out; the playbook is still complete without it.
    }
  }
  /** Draws the logo inside a box, keeping its shape. `align` is where it sits across the box. */
  const drawLogo = (x: number, yTop: number, boxW: number, boxH: number, align: 'left' | 'right' | 'centre' = 'centre') => {
    if (!logo) return
    const k = Math.min(boxW / logo.w, boxH / logo.h)
    const w = logo.w * k
    const h = logo.h * k
    const dx = align === 'left' ? 0 : align === 'right' ? boxW - w : (boxW - w) / 2
    L.page.drawImage(logo.img, { x: x + dx, y: H - yTop - (boxH - h) / 2 - h, width: w, height: h })
  }

  // --- Card pictures: every side of every design, in each way it needs to be seen -------------
  const others = (input.others ?? []).map((d) => (supervisor ? d : withoutSecrets(d)))
  const wanted: { key: string; page: PdfPage; spotAs: (l: ExportLayer) => string | undefined }[] = []
  const addViews = (d: Design, tag: string, views: View[]) => {
    const size = cardSize(d.card)
    for (const side of sidesOf(d)) {
      const prims = sidePrims(side, { fonts: input.fonts, design: d, photo: input.photo, final: true })
      for (const view of views) {
        if (view === 'uv' && !prims.some((p) => isUv(p.layer))) continue
        if (view === 'tilted' && !prims.some((p) => p.layer === 'Holo-Image-B')) continue
        const v = viewPrims(prims, view, size.w, size.h)
        wanted.push({ key: `${tag}:${side}:${view}`, page: { w: size.w, h: size.h, bleedMm: 0, prims: v.prims }, spotAs: v.spotAs })
      }
    }
  }
  addViews(shown, 'main', ['normal', 'uv', 'tilted'])
  others.forEach((d, i) => addViews(d, `o${i}`, ['normal']))
  const pics = new Map<string, PDFEmbeddedPage>()
  // One small PDF per picture keeps each view's colour rules separate.
  for (const wnt of wanted) {
    const bytes = await buildPdf({ title: wnt.key, pages: [wnt.page], colour: 'rgb', marks: false, layered: false, spotAs: wnt.spotAs, image: input.image })
    const [ep] = await pdf.embedPdf(bytes, [0])
    pics.set(wnt.key, ep)
  }
  const pic = (side: SideId, view: View = 'normal') => pics.get(`main:${side}:${view}`) ?? pics.get(`main:${side}:normal`)!

  const toolsUsed = [...new Set((supervisor ? all : open).map((c) => c.tool))] as CheckTool[]
  const citeGroups: Guidance['group'][] = ['routine', 'face', 'tools', 'tamper', 'failed']
  if (supervisor) citeGroups.push('secrets')
  if (kind === 'visitor' || others.some((d) => d.kind === 'visitor')) citeGroups.push('visitor')
  if (kind === 'contractor' || others.some((d) => d.kind === 'contractor')) citeGroups.push('contractor')

  // ============================== Cover ==============================
  L.newPage('')
  L.rect(0, 0, W, 150, { fill: brandHex })
  L.rect(0, 150, W, 5, { fill: accentHex })
  const on = readableOn(brandHex)
  if (logo) {
    // A white panel, because a logo drawn for a white page may vanish on the brand colour.
    const pw = 132
    const ph = 86
    L.page.drawRectangle({ x: W - L.M - pw, y: H - 32 - ph, width: pw, height: ph, color: rgb(1, 1, 1) })
    drawLogo(W - L.M - pw + 10, 32 + 8, pw - 20, ph - 16)
  }
  L.line(org || 'Security', L.M, 46, 12, { font: bold, color: on })
  L.line('Badge checking playbook', L.M, 70, 30, { font: bold, color: on })
  L.line(`${truth.name}  ·  ${KIND_LABEL[kind]} pass`, L.M, 112, 13, { color: on })
  L.y = 177
  if (supervisor) {
    L.rect(L.M, L.y, L.inner, 58, { fill: '#fbe9e7', stroke: BAD })
    L.line('SUPERVISOR COPY: RESTRICTED', L.M + 12, L.y + 10, 12, { font: bold, color: BAD })
    L.block('Contains the hidden checks and their exact positions. Keep it locked away, do not photocopy it, and do not leave it at a guard post.', L.M + 12, L.y + 27, L.inner - 24, 9.5, { color: '#5a1711' })
    L.y += 70
    L.line('Copy number: ________      Issued to: ________________________________      Date: ____________', L.M, L.y, 9.5, { color: MUTED })
    L.y += 24
  } else {
    L.para('For security officers, reception staff and anyone else who checks passes. Keep a copy where passes are checked.', { size: 11.5, color: '#2c3440', gap: 12 })
  }
  {
    const sides = sidesOf(shown)
    const gap = 26
    const maxH = supervisor ? 268 : 300
    const s = Math.min((L.inner - gap * (sides.length - 1)) / (card.w * sides.length), maxH / card.h)
    const total = card.w * s * sides.length + gap * (sides.length - 1)
    let x = L.M + (L.inner - total) / 2
    for (const side of sides) {
      L.card(pic(side), card, x, L.y, card.w * s, undefined, { rounded: true })
      L.line(side === 'front' ? 'Front' : 'Back', x, L.y + card.h * s + 6, 9, { color: MUTED })
      x += card.w * s + gap
    }
    L.y += card.h * s + 30
  }
  L.para('The name, photo and numbers in the pictures are samples. Everything else is what a genuine pass looks like.', { size: 9.5, color: MUTED, gap: 12 })
  L.sub('In this playbook')
  const contents = ['The cheat sheet: one page to keep at the desk', 'Checking the person, and what you need', `Every check on this pass, one by one (${open.length} checks)`, 'Signs that a pass has been tampered with', 'What to do when a check fails']
  if (others.length) contents.push('The other passes in use at this site')
  if (supervisor) contents.push(`Supervisors only: ${secret.length} hidden check${secret.length === 1 ? '' : 's'}`)
  contents.push('Where the advice comes from')
  for (const c of contents) {
    L.page.drawCircle({ x: L.M + 5, y: H - L.y - 5, size: 2, color: L.colour(L.accent) })
    L.line(c, L.M + 16, L.y, 10.5)
    L.y += 16
  }
  L.y = L.bottom - 30
  L.block(`Edition of ${input.date}. It describes the pass as designed on that date; print a new edition whenever the design changes. Made with badgeforge from the design file, so the positions and wording match the artwork sent to the printer.`, L.M, L.y, L.inner, 8.5, { color: MUTED })

  // ============================== Cheat sheet ==============================
  // One page, whatever the design. The list of checks is measured first, and the page is laid
  // out more tightly (smaller card, more columns, shorter wording) until it fits.
  L.newPage('Cheat sheet')
  L.heading('Cheat sheet')
  if (logo) drawLogo(W - L.M - 110, L.M + 14, 110, 30, 'right')
  const glance = open.filter((c) => c.level === 1)
  // Tilting is only a step when something on this pass changes when it is tilted.
  const routine = guidanceFor('routine')
    .slice(0, 4)
    .filter((g) => g.id !== 'routine-tilt' || glance.some((c) => c.tool === 'tilt'))
  L.para(`${truth.name}. ${routine.length === 4 ? 'Four' : 'Three'} steps, in this order, every time.`, { size: 10.5, color: MUTED, gap: 8 })
  {
    // Several of the same thing (three stock holograms, say) share one line of the list.
    const rowsBy = new Map<string, { ids: string[]; c: CheckPoint }>()
    for (const c of glance) {
      const key = `${c.title}|${c.genuine}`
      const row = rowsBy.get(key)
      if (row) row.ids.push(label.get(c.id)!)
      else rowsBy.set(key, { ids: [label.get(c.id)!], c })
    }
    const rows = [...rowsBy.values()]
    const closer = open.filter((c) => c.level > 1)
    const tools = [...new Set(closer.map((c) => TOOL_LABEL[c.tool].replace(/^[A-Z](?=[a-z])/, (m) => m.toLowerCase())))]
    const closerText = closer.length
      ? `Still not sure? ${closer.length} closer check${closer.length === 1 ? '' : 's'} follow${closer.length === 1 ? 's' : ''} in this playbook (${tools.join(', ')}): number${closer.length === 1 ? '' : 's'} ${label.get(closer[0].id)}${closer.length === 1 ? '' : ` to ${label.get(closer[closer.length - 1].id)}`}.`
      : ''
    const closerH = closerText ? L.block(closerText, 0, 0, L.inner, 9, { draw: false }) + 8 : 0
    const boxH = 54
    const sides = sidesOf(shown)
    const first = (text: string) => {
      const one = /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text
      return one
    }

    interface Plan {
      steps: number
      card: number
      cols: number
      body: 'full' | 'first' | 'none'
    }
    const plans: Plan[] = [
      { steps: 92, card: glance.length > 6 ? 210 : 250, cols: 2, body: 'full' },
      { steps: 92, card: 190, cols: 2, body: 'first' },
      { steps: 84, card: 165, cols: 3, body: 'first' },
      { steps: 84, card: 150, cols: 3, body: 'none' },
      { steps: 84, card: 125, cols: 4, body: 'none' },
    ]
    const colGap = 16
    const startY = L.y
    const layout = (p: Plan) => {
      const s = Math.min((L.inner * 0.9 - 30 * (sides.length - 1)) / (card.w * sides.length), p.card / card.h)
      const cardTop = startY + p.steps + 14
      const listTop = cardTop + card.h * s + 24
      const colW = (L.inner - colGap * (p.cols - 1)) / p.cols
      const r = p.cols > 2 ? 6 : 7
      const titleSize = p.cols > 2 ? 9 : 10
      const bodySize = p.cols > 2 ? 7.8 : 8.6
      const items = rows.map((row) => {
        const tx = row.ids.length * (2 * r + 2) + 6
        const textW = colW - tx
        const titleLines = L.wrap(row.c.title, titleSize, textW, bold)
        const tag = TOOL_LABEL[row.c.tool].toUpperCase()
        const lastW = L.width(titleLines[titleLines.length - 1] ?? '', titleSize, bold)
        // The tool goes after the title when there is room on the line, otherwise on its own line.
        const tagInline = lastW + 6 + L.width(tag, 6.8, bold) <= textW
        const source = row.c.short ?? row.c.genuine
        const body = p.body === 'full' ? source : p.body === 'first' ? first(source) : ''
        const titleH = titleLines.length * titleSize * 1.22 + (tagInline ? 0 : 8.5)
        const bodyH = body ? L.block(body, 0, 0, textW, bodySize, { draw: false, lead: 1.3 }) : 0
        return { row, tx, textW, titleLines, tag, tagInline, lastW, body, titleH, bodyH, h: titleH + bodyH + (body ? 7 : 5) }
      })
      // The shortest column height that takes every row, in order, in the columns allowed.
      const total = items.reduce((n, it) => n + it.h, 0)
      const colsNeeded = (limit: number) => {
        let cols = 1
        let y = 0
        for (const it of items) {
          if (y > 0 && y + it.h > limit) {
            cols++
            y = 0
          }
          y += it.h
        }
        return cols
      }
      let colH = Math.max(total / p.cols, ...items.map((it) => it.h), 1)
      while (colsNeeded(colH) > p.cols) colH += 2
      const floor = L.bottom - boxH - 8 - closerH
      return { p, s, cardTop, listTop, colW, r, titleSize, bodySize, items, colH, floor, fits: listTop + colH <= floor }
    }
    const tried = plans.map(layout)
    const lay = tried.find((t) => t.fits) ?? tried[tried.length - 1]

    // The four steps.
    {
      const steps = routine
      const gap = 8
      const bw = (L.inner - gap * (steps.length - 1)) / steps.length
      steps.forEach((g, i) => {
        const x = L.M + i * (bw + gap)
        L.rect(x, L.y, bw, lay.p.steps, { fill: L.pale, stroke: LINE })
        L.disc(x + 15, L.y + 15, String(i + 1), { r: 8 })
        L.line(g.title.toUpperCase(), x + 29, L.y + 9, 11.5, { font: bold, color: L.accent })
        L.block(g.text, x + 8, L.y + 29, bw - 16, lay.p.steps < 90 ? 7.3 : 7.6, { color: '#2c3440', lead: 1.26 })
      })
    }

    // The card, with a numbered disc on each thing to look at.
    {
      const s = lay.s
      const gap = 30
      const total = card.w * s * sides.length + gap * (sides.length - 1)
      let x = L.M + (L.inner - total) / 2
      const top = lay.cardTop
      const r = lay.p.card >= 200 ? 8.5 : lay.p.card >= 160 ? 7.5 : 6.5
      const d = 2 * r + 2
      const tries = [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d], [2 * d, 0], [-2 * d, 0], [0, 2 * d], [0, -2 * d]]
      for (const side of sides) {
        L.card(pic(side), card, x, top, card.w * s, undefined, { rounded: true })
        const placed: { x: number; y: number }[] = []
        const marked = glance.filter((g) => g.side === side && g.box && g.view !== 'tilted' && g.box.w * g.box.h < 0.6 * card.w * card.h)
        const boxes = marked.map((c) => ({ c, b: c.box!, big: c.box!.w * s > 5 * r && c.box!.h * s > 5 * r }))
        // Lettering, codes and small pictures on the card: a marker should not sit on these either.
        const ink: Box[] = shown.sides[side]
          .filter((e) => !e.hidden && !e.rot && e.layer !== 'uv')
          .flatMap((e): Box[] => {
            if (e.type === 'text') {
              const lines = layoutText(e, fillTemplate(e.text, { design: shown }), input.fonts).lines
              if (!lines.length) return []
              const x0 = Math.min(...lines.map((l) => l.x))
              const x1 = Math.max(...lines.map((l) => l.x + l.width))
              return [{ x: e.x + x0, y: e.y, w: x1 - x0, h: e.h }]
            }
            if (e.type === 'barcode' || e.type === 'image' || (e.type === 'photo' && e.ghost) || (e.type === 'hologram' && e.shape !== 'full-face')) return [{ x: e.x, y: e.y, w: e.w, h: e.h }]
            return []
          })
        const hits = (q: { x: number; y: number }, b: Box) => q.x + r > x + b.x * s && q.x - r < x + (b.x + b.w) * s && q.y + r > top + b.y * s && q.y - r < top + (b.y + b.h) * s
        for (const c of marked) {
          const b = c.box!
          const bx = x + Math.min(Math.max(b.x + Math.min(b.w / 2, 6), 3), card.w - 3) * s
          const by = top + Math.min(Math.max(b.y + b.h / 2, 3), card.h - 3) * s
          // The disc sits beside what it points at, not on it: just outside the nearest edge, or
          // in a corner when the thing is large (a portrait). It stays on the card and off the
          // other things being pointed at where it can.
          const L0 = x + b.x * s
          const T0 = top + b.y * s
          const R0 = L0 + b.w * s
          const B0 = T0 + b.h * s
          const midY = Math.min(Math.max((T0 + B0) / 2, top + r), top + card.h * s - r)
          const midX = Math.min(Math.max((L0 + R0) / 2, x + r), x + card.w * s - r)
          const big = b.w * s > 5 * r && b.h * s > 5 * r
          const beside = [
            ...(big ? [{ x: L0 + r + 2, y: T0 + r + 2 }] : []),
            { x: L0 - r - 2, y: midY },
            { x: R0 + r + 2, y: midY },
            { x: midX, y: T0 - r - 2 },
            { x: midX, y: B0 + r + 2 },
            { x: L0 - r - 2, y: T0 - r - 2 },
            { x: R0 + r + 2, y: T0 - r - 2 },
            { x: L0 - r - 2, y: B0 + r + 2 },
            { x: R0 + r + 2, y: B0 + r + 2 },
            { x: L0 + r, y: T0 - r - 2 },
            { x: R0 - r, y: T0 - r - 2 },
            { x: L0 + r, y: B0 + r + 2 },
            { x: R0 - r, y: B0 + r + 2 },
          ]
          const onCard = (q: { x: number; y: number }) => q.x >= x + r && q.x <= x + card.w * s - r && q.y >= top + r && q.y <= top + card.h * s - r && placed.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= d)
          const covers = (q: { x: number; y: number }) =>
            boxes.some((o) => !(o.big && o.c === c) && q.x + r > x + o.b.x * s && q.x - r < x + (o.b.x + o.b.w) * s && q.y + r > top + o.b.y * s && q.y - r < top + (o.b.y + o.b.h) * s)
          const onInk = (q: { x: number; y: number }) => ink.some((b) => hits(q, b))
          const free =
            beside.find((q) => onCard(q) && !covers(q) && !onInk(q)) ??
            beside.find((q) => onCard(q) && !covers(q)) ??
            beside.find(onCard) ??
            tries.map(([dx, dy]) => ({ x: bx + dx, y: by + dy })).find(onCard)
          const at = free ?? { x: bx, y: by }
          placed.push(at)
          L.disc(at.x, at.y, label.get(c.id)!, { r, fill: BAD })
        }
        L.line(side === 'front' ? 'Front' : 'Back', x, top + card.h * s + 5, 8.5, { color: MUTED })
        x += card.w * s + gap
      }
    }

    // The at-a-glance checks, in balanced columns. If even the tightest layout is too long,
    // the list runs on to a second page instead of off the bottom of this one.
    {
      let top = lay.listTop
      let limit = lay.fits ? lay.colH : lay.floor - lay.listTop
      let col = 0
      let y = 0
      let lowest = top
      for (const it of lay.items) {
        if (y > 0 && y + it.h > limit + 0.01) {
          col++
          y = 0
          if (col >= lay.p.cols) {
            L.newPage('Cheat sheet')
            L.line('Cheat sheet, continued', L.M, L.y, 14, { font: bold, color: L.accent })
            top = L.y + 26
            limit = L.bottom - top
            col = 0
            lowest = top
          }
        }
        const x = L.M + col * (lay.colW + colGap)
        const yy = top + y
        it.row.ids.forEach((id, k) => L.disc(x + lay.r + 1 + k * (2 * lay.r + 2), yy + lay.r, id, { r: lay.r, fill: BAD }))
        it.titleLines.forEach((t, k) => L.line(t, x + it.tx, yy + 1 + k * lay.titleSize * 1.22, lay.titleSize, { font: bold }))
        const titleBottom = yy + 1 + it.titleLines.length * lay.titleSize * 1.22
        if (it.tagInline) L.line(it.tag, x + it.tx + it.lastW + 6, titleBottom - lay.titleSize * 1.22 + lay.titleSize * 0.26, 6.8, { font: bold, color: MUTED })
        else L.line(it.tag, x + it.tx, titleBottom, 6.8, { font: bold, color: MUTED })
        if (it.body) L.block(it.body, x + it.tx, yy + 1 + it.titleH + 1.5, it.textW, lay.bodySize, { color: '#2c3440', lead: 1.3 })
        y += it.h
        lowest = Math.max(lowest, top + y)
      }
      L.y = lowest + 4
    }

    if (closerText) L.para(closerText, { size: 9, color: MUTED })
    const yb = Math.max(L.y + 2, L.bottom - boxH)
    L.rect(L.M, yb, L.inner, boxH, { fill: '#fbe9e7', stroke: BAD })
    L.line('Something wrong?', L.M + 10, yb + 8, 11, { font: bold, color: BAD })
    L.block('Stay calm and do not accuse. Keep the card in sight. No entry until it is settled. Do not block anyone who wants to leave. Call your supervisor.', L.M + 10, yb + 23, L.inner - 200, 8.8, { color: '#5a1711', lead: 1.3 })
    L.line('Supervisor / control room:', W - L.M - 180, yb + 10, 8.5, { font: bold, color: '#5a1711' })
    L.rule(W - L.M - 180, yb + 42, W - L.M - 12, yb + 42, BAD)
  }

  // ============================== The person, and tools ==============================
  L.newPage('Before you start')
  L.heading('Checking the person')
  for (const g of guidanceFor('face')) L.point(g.title, g.text)
  L.y += 6
  L.heading('What you need', 16)
  const toolNotes: Partial<Record<CheckTool, string>> = {
    uv: guidance.find((g) => g.id === 'tool-uv')!.text,
    loupe: guidance.find((g) => g.id === 'tool-loupe')!.text,
    scanner: 'A phone camera or a barcode scanner, and the list of issued card numbers to compare against.',
    reader: 'A door reader or handheld reader connected to the access system, so you can see whose card it really is.',
    laser: 'The laser pointer or viewer supplied by the hologram maker. Never point it at anyone’s eyes.',
    lab: 'Not done at the desk. The card goes to whoever handles investigations.',
  }
  L.point('Good light and your hands', 'Most checks need nothing else. Check where the light is good, and take the card in your hand rather than glancing at it on a lanyard.')
  for (const t of toolsUsed) if (toolNotes[t]) L.point(TOOL_LABEL[t], toolNotes[t]!)
  L.point(guidance.find((g) => g.id === 'tool-levels')!.title, guidance.find((g) => g.id === 'tool-levels')!.text)
  L.point(guidance.find((g) => g.id === 'routine-compare')!.title, guidance.find((g) => g.id === 'routine-compare')!.text)
  L.point(guidance.find((g) => g.id === 'routine-limits')!.title, guidance.find((g) => g.id === 'routine-limits')!.text)

  // ============================== Every check ==============================
  const drawCheck = (c: CheckPoint) => {
    const slotW = 178
    const slotH = 118
    const hasPic = !!(c.side && (c.box || c.mark))
    const tx = hasPic ? L.M + slotW + 16 : L.M
    const tw = W - L.M - tx
    const lab = 54
    const rows: { k: string; v: string[]; color: string }[] = [
      { k: 'Where', v: [c.where.charAt(0).toUpperCase() + c.where.slice(1) + '.'], color: MUTED },
      { k: 'How', v: c.how, color: MUTED },
      { k: 'Genuine', v: [c.genuine], color: GOOD },
      { k: 'Suspect', v: c.suspect, color: BAD },
    ]
    const rowH = (r: (typeof rows)[number]) => r.v.reduce((sum, v) => sum + L.block(v, 0, 0, tw - lab - (r.v.length > 1 ? 9 : 0), 9.4, { draw: false }) + 2, 0) + 4
    const textH = 24 + rows.reduce((s, r) => s + rowH(r), 0)
    const region = hasPic ? regionFor(c, card, slotW / slotH) : undefined
    const full = !!region && region.w === card.w && region.h === card.h
    const picS = region ? (full ? Math.min(slotW / card.w, slotH / card.h) : slotW / region.w) : 0
    const picH = region ? 24 + region.h * picS + (full ? 16 : 32) : 0
    const height = Math.max(textH, picH) + 14
    L.ensure(height)
    const top = L.y
    // Heading row.
    L.disc(L.M + 9, top + 8, label.get(c.id)!, { r: 9, fill: c.restricted ? BAD : L.accent })
    L.line(c.title, L.M + 26, top + 1, 12.5, { font: bold })
    const tag = c.tool === 'lab' ? 'SPECIALIST' : `${TOOL_LABEL[c.tool].toUpperCase()}  ·  ${LEVEL_LABEL[c.level].toUpperCase()}`
    L.line(tag, W - L.M - L.width(tag, 7.5, bold), top + 4, 7.5, { font: bold, color: MUTED })
    let y = top + 24
    if (region) {
      const s = picS
      const pw = region.w * s
      const ph = region.h * s
      const px = L.M + (slotW - pw) / 2
      L.card(pic(c.side!, c.view), card, px, y, pw, region, { rounded: full })
      const at = (mm: { x: number; y: number }) => ({ x: px + (mm.x - region.x) * s, y: y + (mm.y - region.y) * s })
      if (c.mark) {
        const p = at(c.mark)
        L.ring(p.x, p.y, 13)
      } else if (full && c.box && c.box.w * c.box.h < 0.5 * card.w * card.h) {
        const p = at({ x: c.box.x, y: c.box.y })
        L.rect(p.x - 2, p.y - 2, c.box.w * s + 4, c.box.h * s + 4, { stroke: BAD, strokeW: 1.4 })
      }
      // A small map of the card showing which part has been enlarged.
      const note = full ? (c.view === 'uv' ? 'Under a UV lamp (simulated)' : c.view === 'tilted' ? 'Tilted the other way (drawing)' : 'Whole card') : `Enlarged about ${Math.round(s / K)}×${c.view === 'tilted' ? ', tilted the other way' : ''}`
      if (!full) {
        const ms = 22 / card.h
        const mx = L.M
        const my = y + ph + 6
        L.rect(mx, my, card.w * ms, card.h * ms, { stroke: '#8d97a5', strokeW: 0.6, fill: '#ffffff' })
        L.rect(mx + region.x * ms, my + region.y * ms, Math.max(region.w * ms, 2), Math.max(region.h * ms, 2), { fill: BAD })
        L.line(note, mx + card.w * ms + 6, my + 2, 7.5, { color: MUTED })
        L.line(c.side === 'front' ? 'Front of the card' : 'Back of the card', mx + card.w * ms + 6, my + 12, 7.5, { color: MUTED })
      } else L.line(`${note}, ${c.side}`, L.M, y + ph + 5, 7.5, { color: MUTED })
    }
    for (const r of rows) {
      L.line(r.k, tx, y, 9.4, { font: bold, color: r.color })
      let yy = y
      for (const v of r.v) {
        const many = r.v.length > 1
        if (many) L.page.drawCircle({ x: tx + lab + 2.5, y: H - yy - 5, size: 1.5, color: L.colour(r.color) })
        yy += L.block(v, tx + lab + (many ? 9 : 0), yy, tw - lab - (many ? 9 : 0), 9.4) + 2
      }
      y = yy + 4
    }
    L.y = top + height
    L.rule(L.M, L.y - 8, W - L.M, L.y - 8)
  }

  if (L.y > L.bottom - 320) L.newPage('Every check')
  else L.y += 14
  L.heading('Every check, one by one')
  L.para('The numbers match the cheat sheet. “Genuine” is what you should find; anything under “Suspect” is a reason to stop and ask.', { color: MUTED, gap: 12 })
  for (const c of open) drawCheck(c)
  if (!supervisor && secret.length) {
    L.ensure(40)
    L.para('Your supervisor holds further checks that are not printed in this copy. If a pass gets through everything here and you are still not happy, ask them to look at it.', { font: bold, size: 10 })
  }

  // ============================== Tampering ==============================
  if (L.y > L.bottom - 300) L.newPage('Tampering')
  else L.y += 14
  L.heading('Signs that a pass has been tampered with')
  L.para('A forger rarely makes a whole card. More often a real card is altered: a new photo over the old one, a changed date. These signs apply to any card.', { color: MUTED, gap: 10 })
  for (const g of guidanceFor('tamper')) L.point(g.title, g.text)
  if (twoStage(truth)) {
    // Which parts were added to this pass after the factory print: those are what a forger changes.
    const added = [...new Set((['front', 'back'] as SideId[]).flatMap((sd) => truth.sides[sd].filter((e) => !e.hidden && addedOnSite(e, truth) && (e.type === 'text' || e.type === 'photo' || e.type === 'barcode')).map((e) => (e.type === 'photo' ? 'the photo' : e.type === 'barcode' ? 'the code' : `“${e.name.toLowerCase()}”`))))]
    if (added.length)
      L.point(
        'On this pass',
        `The background design is printed at the factory and is the same on every pass. ${added.slice(0, 6).join(', ')}${added.length > 6 ? ' and other details' : ''} ${added.length === 1 ? 'is' : 'are'} added afterwards for each person, so ${added.length === 1 ? 'that is' : 'those are'} what a forger would change. Look hardest there, and compare the background with a pass you know is genuine.`,
      )
  }

  // ============================== When a check fails ==============================
  L.y += 8
  L.ensure(330)
  L.heading('What to do when a check fails')
  L.para('These are sensible defaults drawn from published guidance. Your own site instructions and the law where you are come first.', { color: MUTED, gap: 10 })
  guidanceFor('failed').forEach((g, i) => L.point(g.title, g.text, { number: String(i + 1) }))
  {
    const fields = ['Supervisor or control room', 'Out of hours', 'Where a suspect card is handed in', 'Where incidents are recorded']
    const bh = 26 + fields.length * 22
    L.ensure(bh + 10)
    L.rect(L.M, L.y, L.inner, bh, { fill: L.pale, stroke: LINE })
    L.line('At this site (fill in by hand)', L.M + 10, L.y + 9, 10.5, { font: bold })
    fields.forEach((f, i) => {
      const yy = L.y + 30 + i * 22
      L.line(f, L.M + 10, yy, 9.2, { color: '#2c3440' })
      L.rule(L.M + 190, yy + 10, W - L.M - 12, yy + 10, '#8d97a5')
    })
    L.y += bh + 10
  }

  // ============================== Other passes ==============================
  if (others.length) {
    L.newPage('Passes in use')
    L.heading('The passes in use at this site')
    L.para('Know which pass is which before you look at the details. A pass of the wrong kind for the place or the time is the first thing to notice.', { color: MUTED, gap: 12 })
    const entries = [{ d: shown, key: 'main' }, ...others.map((d, i) => ({ d, key: `o${i}` }))]
    for (const e of entries) {
      const size = cardSize(e.d.card)
      const s = Math.min(96 / size.h, 150 / size.w)
      const blockH = Math.max(size.h * s, 74) + 22
      L.ensure(blockH)
      const ep = pics.get(`${e.key}:front:normal`)!
      L.card(ep, size, L.M, L.y, size.w * s, undefined, { rounded: true })
      const tx = L.M + 168
      const k = e.d.kind ?? 'staff'
      L.line(e.d.name, tx, L.y, 12, { font: bold })
      L.line(`${KIND_LABEL[k].toUpperCase()} PASS${e.key === 'main' ? '  ·  THE SUBJECT OF THIS PLAYBOOK' : ''}`, tx, L.y + 17, 7.5, { font: bold, color: MUTED })
      L.block(KIND_RULE[k], tx, L.y + 31, W - L.M - tx, 9.6, { color: '#2c3440' })
      L.y += blockH
    }
    if (citeGroups.includes('visitor')) {
      L.sub('Visitors')
      for (const g of guidanceFor('visitor').filter((v) => ['visitor-host', 'visitor-doors', 'visitor-return', 'visitor-worn'].includes(v.id))) L.point(g.title, g.text)
    }
  }

  // ============================== Supervisors only ==============================
  if (supervisor) {
    L.newPage('Supervisors only')
    L.rect(L.M, L.y - 6, L.inner, 34, { fill: BAD })
    L.line('SUPERVISORS ONLY: HIDDEN CHECKS', L.M + 12, L.y + 4, 14, { font: bold, color: '#ffffff' })
    L.y += 42
    for (const g of guidanceFor('secrets')) L.point(g.title, g.text)
    L.point('Looking after these checks', 'Tell as few people as the job needs, and tell them in person. If you suspect a hidden check has become known, change it at the next print run and note the date from which cards carry the new one. Older cards keep the old one until they expire.')
    L.y += 6
    if (!secret.length) {
      L.para('This design has no hidden checks yet. In badgeforge you can add a deliberate error to any microtext or to the hologram text, or place a secret mark, and reprint this playbook.', { font: bold })
    } else {
      L.sub('Summary')
      for (const c of secret) {
        const text = `${c.title}: ${c.where}.`
        const h = L.block(text, 0, 0, L.inner - 26, 9.6, { draw: false })
        L.ensure(h + 6)
        L.disc(L.M + 8, L.y + 6, label.get(c.id)!, { r: 7.5, fill: BAD })
        L.block(text, L.M + 26, L.y, L.inner - 26, 9.6)
        L.y += h + 6
      }
      L.y += 10
      L.rule(L.M, L.y - 4, W - L.M, L.y - 4)
      L.y += 4
      for (const c of secret) drawCheck(c)
    }
  }

  // ============================== Sources ==============================
  L.newPage('Sources')
  L.heading('Where the advice comes from')
  L.para('The checks for this pass were worked out from its design file. The general advice (the order of checks, comparing faces, tools, tampering, what to do on a failure) is drawn from the published sources below, read on the dates the project records. It is guidance, not a legal procedure: adapt it to your site.', { color: MUTED, gap: 10 })
  const cited = unique(guidance.filter((g) => citeGroups.includes(g.group)).flatMap((g) => g.sources))
  for (const s of cited) {
    const h = L.block(s.title, 0, 0, L.inner - 12, 8.8, { draw: false }) + L.block(s.url, 0, 0, L.inner - 12, 7.2, { draw: false })
    L.ensure(h + 5)
    L.page.drawCircle({ x: L.M + 3, y: H - L.y - 4.5, size: 1.4, color: L.colour(MUTED) })
    const h1 = L.block(s.title, L.M + 12, L.y, L.inner - 12, 8.8)
    L.block(s.url, L.M + 12, L.y + h1, L.inner - 12, 7.2, { color: MUTED })
    L.y += h + 5
  }

  // --- Running header and footer on every page after the cover --------------------------------
  const n = L.pages.length
  L.pages.forEach((p, i) => {
    L.page = p.page
    if (i > 0) {
      L.line(`${truth.name}: checking playbook`, L.M, L.M - 8, 8, { color: MUTED })
      const right = supervisor ? 'SUPERVISOR COPY: RESTRICTED' : 'Guard copy'
      L.line(right, W - L.M - L.width(right, 8, supervisor ? bold : font), L.M - 8, 8, { font: supervisor ? bold : font, color: supervisor ? BAD : MUTED })
      L.rule(L.M, L.M + 6, W - L.M, L.M + 6)
    }
    const foot = `Page ${i + 1} of ${n}`
    L.line(foot, W / 2 - L.width(foot, 8) / 2, H - L.M + 6, 8, { color: MUTED })
    L.line(input.date, W - L.M - L.width(input.date, 8), H - L.M + 6, 8, { color: MUTED })
    if (supervisor) L.line('Do not copy', L.M, H - L.M + 6, 8, { font: bold, color: BAD })
  })

  return pdf.save()
}
