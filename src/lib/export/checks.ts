// What a person checking this badge should look for, worked out from the design itself. The
// playbook is built from this list, so it always matches the card: if the microtext moves, the
// instructions move with it.
//
// Each check says who it is for. Overt checks are for everyone; closer checks need a simple
// tool; restricted checks (deliberate errors, secret marks, hidden images) are only useful
// while few people know them, so they go in the supervisor copy alone.

import { feature as featureById, tech as techById } from '../data'
import { effectCheck, hologramParts, motifName } from '../gen/hologram'
import { microtext } from '../gen/microtext'
import { cardSize } from '../model/card'
import type { Design, Element, SideId, UvInk } from '../model/types'
import { fieldsUsed, fillTemplate } from '../render/elements'
import type { FontSet } from '../render/fonts'
import { apply, rotate } from '../render/path'

export type CheckTool = 'eyes' | 'tilt' | 'touch' | 'uv' | 'loupe' | 'scanner' | 'reader' | 'laser' | 'lab'

export const TOOL_LABEL: Record<CheckTool, string> = {
  eyes: 'Look',
  tilt: 'Tilt',
  touch: 'Feel',
  uv: 'UV lamp',
  loupe: 'Magnifier',
  scanner: 'Phone or scanner',
  reader: 'Card reader',
  laser: 'Laser pointer',
  lab: 'Specialist',
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface CheckPoint {
  id: string
  title: string
  /** 1 = at a glance; 2 = closer check with a simple tool; 3 = specialist. */
  level: 1 | 2 | 3
  /** Only for the supervisor copy. */
  restricted: boolean
  tool: CheckTool
  side?: SideId
  /** Where it is on the card, in mm. */
  box?: Box
  /** Plain words for the place: "front, lower right". */
  where: string
  /** What to do, one step per entry. */
  how: string[]
  /** What a genuine card shows. */
  genuine: string
  /** A one-line version for the cheat sheet, where `genuine` is too long to use there. */
  short?: string
  /** What tends to give a copy away. */
  suspect: string[]
  /** How the picture of this check should be drawn. */
  view: 'normal' | 'uv' | 'tilted'
  /** A point to ring in the picture (card mm), for exact-spot checks. */
  mark?: { x: number; y: number }
  featureId?: string
}

const r1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1)

function bounds(el: Element): Box {
  if (!el.rot) return { x: el.x, y: el.y, w: el.w, h: el.h }
  const r = (el.rot * Math.PI) / 180
  const c = Math.abs(Math.cos(r))
  const s = Math.abs(Math.sin(r))
  const w = el.w * c + el.h * s
  const h = el.w * s + el.h * c
  return { x: el.x + el.w / 2 - w / 2, y: el.y + el.h / 2 - h / 2, w, h }
}

/** Card position of a point given in an element's own coordinates. */
function toCard(el: Element, x: number, y: number): { x: number; y: number } {
  const p = el.rot ? apply(rotate(el.rot, el.x + el.w / 2, el.y + el.h / 2), el.x + x, el.y + y) : [el.x + x, el.y + y]
  return { x: p[0], y: p[1] }
}

/** The design with every restricted check removed, for pictures in the guard copy. */
export function withoutSecrets(design: Design): Design {
  const d = structuredClone(design)
  for (const side of ['front', 'back'] as SideId[]) {
    d.sides[side] = d.sides[side]
      .filter((e) => e.type !== 'mark')
      .map((e) => {
        if (e.type === 'microtext') return { ...e, deliberateError: '', errorAt: undefined }
        if (e.type === 'hologram' && e.art) return { ...e, art: { ...e.art, ringError: '', covert: '', nanotext: '' } }
        return e
      })
  }
  return d
}

/**
 * Features that only protect while few people know about them. Their checks go in the
 * supervisor copy alone, whether or not the feature has an item on the layout.
 */
export const SECRET_FEATURES = new Set(['deliberate-error', 'hologram-covert-laser-image', 'nanotext', 'taggant', 'scrambled-indicia', 'digital-watermark', 'ir-metameric-inks', 'anti-stokes-ink'])

export function placeWords(design: Design, side: SideId, b: Box): string {
  const { w, h } = cardSize(design.card)
  if (b.w * b.h > 0.6 * w * h) return `${side}, across the whole card`
  const cx = (b.x + b.w / 2) / w
  const cy = (b.y + b.h / 2) / h
  const v = cy < 0.34 ? 'top' : cy > 0.66 ? 'bottom' : 'middle'
  const hz = b.w > 0.75 * w ? '' : cx < 0.34 ? ' left' : cx > 0.66 ? ' right' : v === 'middle' ? '' : ' centre'
  return `${side}, ${v === 'middle' && !hz ? 'centre' : v + hz}`
}

/** Exact position for restricted checks, measured from the nearest edges as a ruler would. */
export function exactWords(design: Design, p: { x: number; y: number }): string {
  const { w, h } = cardSize(design.card)
  const fromLeft = p.x <= w / 2
  const fromTop = p.y <= h / 2
  return `${r1(fromLeft ? p.x : w - p.x)} mm from the ${fromLeft ? 'left' : 'right'} edge and ${r1(fromTop ? p.y : h - p.y)} mm from the ${fromTop ? 'top' : 'bottom'} edge`
}

const UV_COLOUR: Record<UvInk, string> = { 'UV-Blue': 'blue', 'UV-Green': 'green', 'UV-Yellow': 'yellow', 'UV-Red': 'red' }

function describe(el: Element, design: Design): string {
  if (el.type === 'text') return `the wording “${fillTemplate(el.text, { design }).replace(/\s+/g, ' ').trim()}”`
  if (el.type === 'guilloche') return 'a fine-line pattern'
  if (el.type === 'microtext') return `a line of tiny text (“${el.text.trim().toUpperCase()}”)`
  if (el.type === 'pattern') return 'a pattern of fine lines'
  if (el.type === 'barcode') return 'a code'
  if (el.type === 'shape') return 'a shape'
  return el.name.toLowerCase()
}

export function checkpoints(design: Design, fonts: FontSet): CheckPoint[] {
  const out: CheckPoint[] = []
  const sides: SideId[] = design.card.sides === 2 ? ['front', 'back'] : ['front']
  const covered = new Set<string>()
  const kind = design.kind ?? 'staff'
  let n = 0
  const id = () => `c${++n}`

  // --- The card as a whole -----------------------------------------------------------------
  const front = design.sides.front.filter((e) => !e.hidden)
  const category = front.find((e) => e.type === 'text' && (fieldsUsed(e).includes('category') || /^(visitor|temporary)$/i.test(e.name)))
  if (category && category.type === 'text') {
    const word = fillTemplate(category.text, { design }).trim()
    out.push({
      id: id(),
      title: 'Right kind of pass',
      level: 1,
      restricted: false,
      tool: 'eyes',
      side: 'front',
      box: bounds(category),
      where: placeWords(design, 'front', bounds(category)),
      how: [`Read the category word (on the sample: ${word}).`, 'Check that this kind of pass is allowed where the person is, and at this time.'],
      genuine: 'The word and the band colour match one of the pass types shown in this playbook.',
      suspect: ['A colour or word that is not one of your pass types.', 'A visitor or contractor in an area or at a time their pass does not cover.'],
      view: 'normal',
    })
  }
  const dated = front.find((e) => e.type === 'text' && fieldsUsed(e).some((k) => ['expires', 'valid_date', 'valid_to'].includes(k)))
  if (dated) {
    out.push({
      id: id(),
      title: kind === 'staff' || kind === 'contractor' ? 'Expiry date' : 'Valid today',
      level: 1,
      restricted: false,
      tool: 'eyes',
      side: 'front',
      box: bounds(dated),
      where: placeWords(design, 'front', bounds(dated)),
      how: [kind === 'staff' || kind === 'contractor' ? 'Read the expiry date. It must not have passed.' : 'Read the date. It must be today, or today must fall between the two dates.'],
      genuine: 'A date that has not passed, printed in the same lettering as the rest of the card.',
      suspect: ['A date that has passed.', 'Digits that look scratched, overwritten, a different black or a different typeface from the other text.'],
      view: 'normal',
    })
  }

  for (const side of sides) {
    const els = design.sides[side].filter((e) => !e.hidden)
    const uv = els.filter((e) => e.layer === 'uv')

    for (const el of els) {
      if (el.feature) covered.add(el.feature)
      if (el.layer === 'uv') continue
      const b = bounds(el)
      const where = placeWords(design, side, b)
      const base = { side, box: b, where, featureId: el.feature }

      if (el.type === 'photo' && !el.ghost) {
        out.push({
          ...base,
          id: id(),
          title: 'Portrait matches the wearer',
          level: 1,
          restricted: false,
          tool: 'eyes',
          how: [
            'Look at the person first, then at the photo, then back at the person.',
            'Compare the overall shape of the face, then each feature in turn (eyes, nose, lips, chin, ears), then how they sit together. Look for scars and moles.',
            'Do not rely on hair, glasses, beard or weight: they change, and the photo may be years old.',
          ],
          genuine: 'The fixed features match. The photo is flat and part of the card surface.',
          suspect: ['A raised edge, a different gloss or a faint outline round the photo: something may have been stuck over it.', 'The person avoids letting you look for long.'],
          view: 'normal',
        })
      } else if (el.type === 'photo' && el.ghost) {
        out.push({
          ...base,
          id: id(),
          title: 'Ghost image',
          level: 1,
          restricted: false,
          tool: 'eyes',
          how: ['Find the small, faded second photo.', 'Compare it with the main portrait.'],
          genuine: 'The same face as the main portrait, pale and in grey, with other printing visible through or over it.',
          suspect: ['It is missing.', 'It shows a different face from the main portrait: the main photo has been replaced.'],
          view: 'normal',
        })
      } else if (el.type === 'hologram') {
        const art = el.art
        const full = el.shape === 'full-face'
        if (!art) {
          out.push({
            ...base,
            id: id(),
            title: full ? 'Holographic film' : 'Hologram',
            level: 1,
            restricted: false,
            tool: 'tilt',
            how: ['Tilt the card back and forth under a light.'],
            genuine: `${full ? 'The film over the card' : 'The patch'} flashes with changing colours and shows the image described in your card specification${el.brief.trim() ? ` (${el.brief.trim()})` : ''}.`,
            suspect: ['A flat grey or silver area that does not change when tilted.', 'A sticker with a raised edge you can catch with a fingernail.'],
            view: 'normal',
          })
        } else {
          const parts = hologramParts(fonts, art, el.w, el.h, el.shape, design.brand?.font ?? 'inter')
          const how: string[] = ['Hold the card under a light and tilt it slowly left and right, then up and down.']
          if (art.background !== 'none') how.push(effectCheck(art.backgroundEffect, 'the background'))
          if (art.motif !== 'none') how.push(effectCheck(art.motifEffect, motifName(art)))
          const flip = art.flipText.trim()
          if (flip) how.push(`Tilt it the other way: ${art.motif === 'none' ? 'the' : `${motifName(art)} disappears and the`} word “${flip}” takes its place. You never see both at once.`)
          out.push({
            ...base,
            id: id(),
            title: full ? 'Holographic film' : 'Hologram',
            level: 1,
            restricted: false,
            tool: 'tilt',
            how,
            genuine: `${art.finish === 'transparent' ? 'A clear film: you can still read what is printed under it.' : 'A bright, mirror-like foil.'} It is part of the card surface, with no edge to catch.`,
            suspect: ['Dull grey or flat silver that does not change with the angle.', flip ? 'Only one image, whichever way you tilt it.' : 'A generic rainbow sparkle with no image in it.', 'A raised or peeling edge.'],
            view: 'normal',
          })
          if (flip) {
            out.push({ ...base, id: id(), title: 'Hologram, tilted the other way', level: 1, restricted: false, tool: 'tilt', how: [`The word “${flip}” replaces the first image.`], genuine: `“${flip}” is sharp and in the same place as the first image.`, suspect: ['No second image.'], view: 'tilted' })
          }
          if (parts.ring.length) {
            out.push({
              ...base,
              id: id(),
              title: 'Tiny text inside the hologram',
              level: 2,
              restricted: false,
              tool: 'loupe',
              how: ['Look at the edge of the hologram through a magnifier (8× or stronger).'],
              genuine: `The words “${art.ringText.trim().toUpperCase()}” repeated all the way round, with every letter sharp.`,
              suspect: ['A plain line, dots or a blur where the letters should be.'],
              view: 'normal',
            })
            const e = parts.ringInfo?.error
            if (e && art.ringError.trim()) {
              const p = toCard(el, e.x, e.y)
              const letter = toCard(el, e.at.x, e.at.y)
              out.push({
                ...base,
                id: id(),
                title: 'Deliberate error in the hologram text',
                level: 2,
                restricted: true,
                tool: 'loupe',
                where: `${where}; the misspelt copy starts ${exactWords(design, p)}`,
                how: [`Count the repeats clockwise from the first one: number ${e.index} is misspelt on purpose.`],
                genuine: `One copy reads “${art.ringError.trim().toUpperCase()}” instead of “${art.ringText.trim().toUpperCase()}”. All the others are spelt correctly.`,
                suspect: ['Every copy is spelt correctly: the artwork was redrawn.', 'The misspelling is in a different place.'],
                view: 'normal',
                mark: letter,
                featureId: 'deliberate-error',
              })
            }
          }
          if (art.covert.trim()) {
            covered.add('hologram-covert-laser-image')
            out.push({ ...base, id: id(), title: 'Hidden image in the hologram', level: 2, restricted: true, tool: 'laser', how: ['Use the laser pointer or viewer supplied by the hologram maker, as they instruct.'], genuine: art.covert.trim(), suspect: ['Nothing appears.'], view: 'normal' })
          }
          if (art.nanotext.trim()) {
            covered.add('nanotext')
            out.push({ ...base, id: id(), title: 'Nanotext in the hologram', level: 3, restricted: true, tool: 'lab', how: ['Needs a microscope: send the card to whoever handles your investigations.'], genuine: `The text “${art.nanotext.trim()}”, where the hologram maker placed it.`, suspect: ['No text at that position.'], view: 'normal' })
          }
        }
      } else if (el.type === 'guilloche') {
        out.push({
          ...base,
          id: id(),
          title: 'Fine-line pattern',
          level: 2,
          restricted: false,
          tool: 'loupe',
          how: ['Look at the interwoven lines through a magnifier.'],
          genuine: 'Each line is continuous, even and solid, in its own colour, and the lines cross cleanly.',
          suspect: ['Lines built from separate coloured dots, as an office printer makes them.', 'Lines that break up, blur or merge where they cross.'],
          view: 'normal',
        })
      } else if (el.type === 'microtext') {
        const m = microtext(fonts, { text: el.text, heightMm: el.heightMm, style: el.style, w: el.w, h: el.h, deliberateError: el.deliberateError, errorAt: el.errorAt })
        out.push({
          ...base,
          id: id(),
          title: 'Microtext',
          level: 2,
          restricted: false,
          tool: 'loupe',
          how: ['What looks like a thin line is lettering. Read it through a magnifier (8× or stronger).'],
          genuine: `The words “${(el.text.trim() || 'SECURE').toUpperCase()}” repeated, every letter sharp.`,
          suspect: ['A solid or dotted line with no letters in it.', 'Letters that are filled in or ragged.'],
          view: 'normal',
        })
        if (m.error && el.deliberateError.trim()) {
          const start = toCard(el, m.error.x, m.error.y)
          const mid = toCard(el, m.error.at.x, m.error.at.y - (el.style === 'line' || el.style === 'wave' ? el.heightMm / 2 : 0))
          out.push({
            ...base,
            id: id(),
            title: 'Deliberate error in the microtext',
            level: 2,
            restricted: true,
            tool: 'loupe',
            where: `${where}; the misspelt copy starts ${exactWords(design, start)}`,
            how: [`Count the repeats from the ${el.style === 'border' ? 'top-left corner, going clockwise' : 'left'}: number ${m.error.index} of ${m.repeats} is misspelt on purpose.`],
            genuine: `Copy ${m.error.index} reads “${el.deliberateError.trim().toUpperCase()}”. All the others read “${(el.text.trim() || 'SECURE').toUpperCase()}”.`,
            suspect: ['Every copy is spelt correctly: someone has retyped the text.', 'The misspelling is in a different copy.'],
            view: 'normal',
            mark: mid,
            featureId: 'deliberate-error',
          })
          covered.add('deliberate-error')
        }
      } else if (el.type === 'pattern') {
        out.push({
          ...base,
          id: id(),
          title: el.style === 'anti-copy' ? 'Anti-copy pattern' : el.style === 'line-relief' ? 'Relief line pattern' : 'Fine-line background',
          level: 2,
          restricted: false,
          tool: el.style === 'anti-copy' ? 'eyes' : 'loupe',
          how: el.style === 'anti-copy' ? ['Look at the patterned area straight on, at reading distance.'] : ['Look at the lines through a magnifier.'],
          genuine: el.style === 'anti-copy' ? 'An even, quiet texture. No word stands out.' : `Even, unbroken lines${el.style === 'line-relief' ? ` that bend to form the word “${el.word}” as if raised` : ''}.`,
          suspect: el.style === 'anti-copy' ? [`The word “${el.word}” shows clearly: the card has been scanned or photocopied.`] : ['Blurred, broken or dotted lines.'],
          view: 'normal',
        })
      } else if (el.type === 'barcode') {
        const v = fillTemplate(el.value, { design })
        out.push({
          ...base,
          id: id(),
          title: 'Code scans to the right value',
          level: 2,
          restricted: false,
          tool: 'scanner',
          how: ['Scan the code with a phone or a scanner.', /^https?:/i.test(v) ? 'Open the result only if it is your organisation’s own address.' : 'Compare the result with the serial printed on the card and with your list of issued cards.'],
          genuine: `It reads as on the sample (${v}), with this card’s own number, and that number is on your list as issued to this person.`,
          suspect: ['It will not scan.', 'The number is not on the list, or is listed for someone else.', 'A web address that is not yours.'],
          view: 'normal',
        })
      } else if (el.type === 'shape' && el.fill && el.fill2 && el.feature) {
        out.push({
          ...base,
          id: id(),
          title: 'Colour blend',
          level: 1,
          restricted: false,
          tool: 'eyes',
          how: ['Look across the background from one side to the other.'],
          genuine: 'One colour changes into the other smoothly, with no step and no stripes.',
          suspect: ['A visible step, bands, or one flat colour.'],
          view: 'normal',
        })
      } else if (el.type === 'mark') {
        const c = toCard(el, el.w / 2, el.h / 2)
        out.push({
          ...base,
          id: id(),
          title: 'Secret mark',
          level: 2,
          restricted: true,
          tool: 'loupe',
          where: `${side}, ${exactWords(design, c)}`,
          how: [el.note.trim() || `Find the ${el.style === 'dot' ? 'small dot' : el.style === 'gap' ? 'small gap' : `tiny letter “${el.char}”`} at the position shown.`],
          genuine: `A ${el.style === 'dot' ? 'dot' : el.style === 'gap' ? 'gap' : `letter “${el.char}”`} about ${r1(Math.max(el.w, el.h))} mm across, exactly there. It looks like a printing flaw and is there on purpose.`,
          suspect: ['It is missing: the artwork was cleaned up or redrawn.', 'It is in a slightly different place.'],
          view: 'normal',
          mark: c,
          featureId: 'deliberate-error',
        })
        covered.add('deliberate-error')
      }
    }

    if (uv.length) {
      const x0 = Math.min(...uv.map((e) => bounds(e).x))
      const y0 = Math.min(...uv.map((e) => bounds(e).y))
      const x1 = Math.max(...uv.map((e) => bounds(e).x + bounds(e).w))
      const y1 = Math.max(...uv.map((e) => bounds(e).y + bounds(e).h))
      const b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
      // Wording that changes from card to card is described by what it is, not by the sample's value.
      const own = (e: Element) => (e.type === 'text' ? fieldsUsed(e).map((k) => design.fields.find((f) => f.key === k)?.label.toLowerCase() ?? k) : [])
      const personal = uv.some((e) => own(e).length)
      const seen = uv.map((e) => `${own(e).length ? `this holder’s own ${own(e).join(' and ')}` : describe(e, design)} glowing ${UV_COLOUR[e.uvInk ?? 'UV-Blue']}`)
      for (const e of uv) if (e.feature) covered.add(e.feature)
      out.push({
        id: id(),
        title: 'Ultraviolet artwork',
        level: 2,
        restricted: false,
        tool: 'uv',
        side,
        box: b,
        where: placeWords(design, side, b),
        how: ['Shade the card from bright light and shine a UV lamp on it.', `You should see: ${seen.join('; ')}.`],
        genuine: `${uv.length > 1 ? 'Each item' : 'It'} glows in the colour listed and is invisible in normal light. The rest of the card stays dull.`,
        suspect: ['Nothing glows.', 'The whole card glows bright blue-white, as ordinary paper and cheap plastic do.', 'The artwork glows in the wrong colour, or can be seen without the lamp.', ...(personal ? ['The glowing details do not match what is printed on the card.'] : [])],
        view: 'uv',
      })
    }
  }

  // --- Features chosen in the design that have no artwork of their own ------------------------
  for (const fid of design.features) {
    if (covered.has(fid)) continue
    const f = featureById(fid)
    if (!f) continue
    const text = `${f.howToCheck} ${f.name}`.toLowerCase()
    const handsOnly: CheckTool | null = /tilt|angle|rotate/.test(text) ? 'tilt' : /feel|touch|finger|raised|tactile/.test(text) ? 'touch' : null
    // A level 1 feature is checked with no equipment, even if its description mentions a lamp
    // or a magnifier in passing.
    const tool: CheckTool =
      f.level === 3 ? 'lab' : f.level === 1 ? (handsOnly ?? 'eyes') : /laser pointer/.test(text) ? 'laser' : /\buv\b|ultraviolet|fluoresc/.test(text) ? 'uv' : /loupe|magnif/.test(text) ? 'loupe' : (handsOnly ?? (/scan|phone|reader app/.test(text) ? 'scanner' : 'loupe'))
    out.push({
      id: id(),
      title: f.name,
      level: f.level,
      restricted: SECRET_FEATURES.has(fid) || f.level === 3,
      tool,
      where: 'Not marked on the picture: whoever issued this playbook can show you where',
      how: [f.howToCheck],
      genuine: f.summary,
      short: /^.*?[.!?](?=\s|$)/.exec(f.howToCheck)?.[0] ?? f.howToCheck,
      suspect: ['The feature is missing or does not behave as described.'],
      view: 'normal',
      featureId: fid,
    })
  }

  // Two items of the same kind (two fine-line patterns, say) would give two checks with the
  // same title; tell them apart by where they are.
  const titles = new Map<string, number>()
  for (const c of out) titles.set(c.title, (titles.get(c.title) ?? 0) + 1)
  const seen = new Map<string, number>()
  for (const c of out) {
    if ((titles.get(c.title) ?? 0) < 2) continue
    const n = (seen.get(c.title) ?? 0) + 1
    seen.set(c.title, n)
    c.title = `${c.title} (${n} of ${titles.get(c.title.replace(/ \(\d+ of \d+\)$/, ''))})`
  }

  // --- Checks that apply to every card ---------------------------------------------------------
  out.push({
    id: id(),
    title: 'One solid card',
    level: 1,
    restricted: false,
    tool: 'touch',
    where: 'whole card, both sides and the edges',
    how: ['Run a thumb over the photo and the edges.', 'Flex the card gently.'],
    genuine: 'Smooth and even all over. The edge is one clean layer. The card springs back.',
    suspect: ['A step or ridge round the photo or the name.', 'A film lifting at a corner, or an edge that shows a layer stuck on.', 'Thicker, thinner, softer or more brittle than the cards you handle every day.'],
    view: 'normal',
  })
  const electronic = design.techs.map(techById).filter((t) => t && t.band !== 'none' && t.band !== 'magstripe')
  if (electronic.length) {
    out.push({
      id: id(),
      title: 'The card works on a reader',
      level: 1,
      restricted: false,
      tool: 'reader',
      where: 'inside the card',
      how: ['If you have any doubt, ask the person to present the card at a reader, or use your handheld reader.', 'Check that the name and photo the system shows match the card and the person.'],
      genuine: 'The reader accepts the card and the system record matches the person in front of you.',
      suspect: ['The reader does not respond: the card may be a printed copy with no chip.', 'The system shows a different person, or a card reported lost.'],
      view: 'normal',
    })
  }
  return out
}
