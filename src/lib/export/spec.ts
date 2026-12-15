// The specification sheet: everything a supplier needs that artwork alone cannot say. Written
// as Markdown (readable anywhere) and as a printable HTML page.

import { feature as featureById, tech as techById, ROUTE_CLASS_LABEL } from '../data'
import type { Issue } from '../engine/lint'
import { formatMoney, type Estimate } from '../engine/pricing'
import { featureAvailabilityTwo, MATERIAL_LABEL, onsiteRoute, routeSpec, routeWords, twoStage, type RouteSpec } from '../engine/routes'
import { TIER_LABEL, type Rating } from '../engine/security'
import { holoBrief } from '../gen/hologram'
import { CR80, cardSize, mmToIn } from '../model/card'
import type { Design, Element, SideId } from '../model/types'
import { addedOnSite, exportLayer, fieldsUsed, isVariable } from '../render/elements'
import { hexToCmyk } from '../render/colour'
import { LAYERS, type ExportLayer } from '../render/prims'
import { fontLabel, isCustomFont } from '../render/fonts'
import { SECRET_FEATURES } from './checks'

export interface SpecInput {
  design: Design
  spec: RouteSpec
  rating: Rating
  price: Estimate
  issues: Issue[]
  /** Files in the package, with a line on what each is for. */
  files: { path: string; purpose: string }[]
  date: string
  /**
   * Who reads it. A copy for a supplier leaves out the security score and the budget, which are
   * the buyer's own business; `records` is the short document that holds only those two.
   */
  audience?: 'own' | 'supplier' | 'records'
  /** A copy for several bidders: hidden checks are left out (the design passed in has none). */
  tender?: boolean
}

const fontName = (id: string) => fontLabel(id)
/** The typefaces someone setting live text fields has to install, and where each comes from. */
function fontsNeeded(els: { type: string }[]): string {
  const ids = [...new Set(els.filter((el) => el.type === 'text').map((el) => (el as unknown as { font: string }).font))]
  const open = ids.filter((id) => !isCustomFont(id)).map(fontName)
  const own = ids.filter(isCustomFont).map(fontName)
  if (!ids.length) return 'none.'
  return [open.length ? `${open.join(', ')} (free, open-licensed ${open.length === 1 ? 'typeface' : 'typefaces'})` : '', own.length ? `${own.join(', ')} (your organisation’s own ${own.length === 1 ? 'font' : 'fonts'}: install from your licensed copy; ${own.length === 1 ? 'it is' : 'they are'} not included here)` : ''].filter(Boolean).join('; ') + '.'
}

const mm = (v: number) => v.toFixed(2).replace(/\.?0+$/, '')
const cell = (s: string | number) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ')
const table = (head: string[], rows: (string | number)[][]) =>
  rows.length ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n') : '_None._'

const cmykText = (hex: string) => {
  const [c, m, y, k] = hexToCmyk(hex).map((v) => Math.round(v * 100))
  return `C${c} M${m} Y${y} K${k}`
}

function layersUsed(design: Design): ExportLayer[] {
  const used = new Set<ExportLayer>(['Technical'])
  for (const side of ['front', 'back'] as SideId[]) {
    for (const el of design.sides[side]) {
      if (el.hidden) continue
      used.add(isVariable(el) && el.layer !== 'uv' ? 'Placeholder' : exportLayer(el))
    }
  }
  return LAYERS.filter((l) => used.has(l.id)).map((l) => l.id)
}

const where = (el: Element) => `x ${mm(el.x)}, y ${mm(el.y)}, ${mm(el.w)} × ${mm(el.h)} mm${el.rot ? `, rotated ${el.rot}°` : ''}`

export function specMarkdown(input: SpecInput): string {
  const { design: d, spec, rating, price, issues } = input
  const { w, h } = cardSize(d.card)
  const site = twoStage(d) ? routeSpec(onsiteRoute(d)) : null
  const sides: SideId[] = d.card.sides === 2 ? ['front', 'back'] : ['front']
  const all = sides.flatMap((s) => d.sides[s].filter((e) => !e.hidden).map((el) => ({ el, side: s })))
  const out: string[] = []
  const p = (...lines: string[]) => out.push(...lines, '')
  const audience = input.audience ?? 'own'
  const factory = !spec.desktop && spec.cls !== null
  const hasChip = d.techs.length > 0

  if (audience === 'records') {
    p(`# ${d.name}: security checklist and budget`, `Prepared ${input.date} with badgeforge. For your own records. It is not part of the specification and does not need to go to a supplier.`)
    p('## Security checklist')
    p(`Rating on the badgeforge checklist: **${TIER_LABEL[rating.tier]}** (${rating.score} of 100). The checklist is a planning aid. It counts what the design contains; it cannot see how keys are managed, how readers are set up or whether a supplier has confirmed each feature.`)
    p(table(['Check', 'Result'], rating.items.map((i) => [i.title, i.ok ? 'Met on paper' : `Not met. ${i.todo ?? ''}`])))
    budget()
    return out.join('\n')
  }

  p(`# ${d.name}: card specification`, `Prepared ${input.date} with badgeforge. Dimensions are in millimetres, measured from the top-left corner of the finished card.`)

  p('## 1. Card')
  p(
    table(
      ['Item', 'Value'],
      [
        ['Format', `ISO/IEC 7810 ID-1 (CR80), ${mm(CR80.long)} × ${mm(CR80.short)} mm (${mmToIn(CR80.long).toFixed(3)} × ${mmToIn(CR80.short).toFixed(3)} in), corner radius ${CR80.radius} mm`],
        ['Thickness', `${CR80.thickness} mm (30 mil) nominal`],
        ['Orientation', `${d.card.orientation}, artwork ${mm(w)} wide × ${mm(h)} high`],
        ['Printed sides', d.card.sides === 2 ? 'Front and back' : 'Front only'],
        ['Card body', MATERIAL_LABEL[d.card.material]],
        ['Lanyard slot', d.card.slot === 'none' ? 'None' : `${d.card.slot.replace('-', ' ')}; ${factory ? `punched by the supplier after printing${hasChip ? ', clear of the chip and antenna' : ''}` : hasChip ? 'punch only where the card maker permits, after printing' : 'punch after printing'}`],
        ['Quantity', d.quantity.toLocaleString()],
        ['Production route', spec.cls ? `${spec.label} (${ROUTE_CLASS_LABEL[spec.cls]})` : 'Not decided'],
        ...(site ? [['Surface finish', `Must suit on-site printing on ${routeWords(site)}. Printer makers ask for polished PVC or a polished PVC overlay. Supplier to confirm, and to send samples for a print test before the run.`]] : []),
        ...(site ? [['Names and photos', `Added on site, after delivery, on ${routeWords(site)}${site.printer && site.cls ? ` (${ROUTE_CLASS_LABEL[site.cls]})` : ''}. The supplier delivers cards without personal details.`]] : []),
      ],
    ),
  )

  p('## 2. Artwork set-up')
  p(
    table(
      ['Item', 'Value'],
      [
        ['Bleed', spec.bleedMm ? `${spec.bleedMm} mm on every edge` : 'None (printed at card size)'],
        ['Safe margin', `${spec.safeMm} mm`],
        ['Colour', spec.colour === 'cmyk' ? 'CMYK process. Barcodes, items set to Black (K), and grey or near-black colours use black ink only; other dark colours are a mix of inks' : 'RGB, as card-printer drivers expect; pure black prints from the resin K panel'],
        ['Fonts', `All text in the artwork files is converted to outlines.${factory ? ' No fonts are needed.' : ` To set up live name fields in card software, install: ${fontsNeeded(all.map(({ el }) => el))}`}`],
        ['Pictures', 'Logos and other placed pictures are images, not vector artwork, converted to CMYK the same way as the flat colours. Where the logo was supplied as a file, the original is in the artwork folder: use it if you prefer to place it yourselves.'],
        ['Special inks', 'Each on its own named layer and spot colour, set to overprint'],
        ['Requirements source', spec.specPublished ? 'The supplier’s published artwork specification' : 'General card-industry defaults; confirm with the supplier'],
      ],
    ),
  )
  p('### Layers in the artwork file')
  p(table(['Layer', 'Spot colour', 'Instruction'], layersUsed(d).map((id) => {
    const l = LAYERS.find((x) => x.id === id)!
    return [l.label, l.spot ?? 'none (process)', l.instruction]
  })))

  p('### Colours')
  p(
    table(
      ['Name', 'Screen (hex)', 'Approximate CMYK', 'Match to'],
      d.swatches.map((s) => [s.name, s.hex, cmykText(s.hex), s.pantone ? `${s.pantone} (the artwork file uses the CMYK value; say if you will run it as a spot colour)` : spec.cls === 'commercial' || spec.cls === 'high-security' ? 'Not specified: please propose the nearest Pantone' : 'Screen colour; no Pantone reference']),
    ),
    'CMYK values are a simple conversion from screen colour with no colour profile: greys use black ink alone, and black is mixed in only below mid-tone. Treat them as a starting point and proof before the run. Fine lines and microtext are drawn in these mixed colours; a supplier printing them as security line work will normally move them to a single solid ink.',
  )

  p('## 3. Credential technology')
  const ts = d.techs.map(techById).filter((t) => !!t)
  if (!ts.length) p(d.visualOnly ? 'None. This is a photo badge that people check by eye. It has no chip.' : 'None chosen. As specified, the card has no chip.')
  else {
    p(table(['Technology', 'Standard', 'Keys', 'Notes for printing'], ts.map((t) => [t.name, t.standard, t.keyModel, t.physical.slotPunch])))
    p(
      'To agree with the supplier before ordering:',
      '- Exact product and part number, memory size, and whether the chip is genuine from the named maker.',
      '- Who generates and holds the keys. Ask for keys unique to this organisation and diversified per card, not shared defaults.',
      '- What is encoded on each card, in what format, and how the list of card numbers is delivered.',
      '- Where the chip and antenna sit, so that the portrait and solid colours can avoid them if printing direct-to-card.',
      '- That nothing printed on the card reveals the number stored in the chip.',
    )
  }

  p('## 4. Security features')
  const fs = d.features.map(featureById).filter((f) => !!f).filter((f) => !(input.tender && SECRET_FEATURES.has(f.id)))
  if (input.tender) p('_This copy is for comparing suppliers. The design also has hidden checks (features that only work while few people know them). Their details are left out here and go to the chosen supplier only._')
  if (!fs.length) p('None selected.')
  else {
    p(
      table(
        ['Feature', 'Level', 'Who makes it', ...(site ? ['Stage'] : []), 'How it is checked'],
        fs.map((f) => [
          f.name,
          f.level,
          { drawn: 'In the supplied artwork', brief: all.some(({ el }) => el.feature === f.id && el.type === 'hologram') ? 'Supplier, from the brief below' : 'Supplier, to be agreed: ask for their proposal', stock: 'Supplier catalogue item', hardware: 'Printer, film or card body' }[f.origin],
          ...(site ? [featureAvailabilityTwo(f, d.route, onsiteRoute(d), { card: d.card, features: d.features.filter((x) => x !== f.id) }).stage === 'onsite' ? 'On site' : 'Factory'] : []),
          f.howToCheck,
        ]),
      ),
    )
    const placed = all.filter(({ el }) => el.feature)
    if (placed.length) {
      p('### Positions')
      p(table(['Feature', 'Side', 'Position', 'Details'], placed.map(({ el, side }) => [featureById(el.feature!)?.name ?? el.name, side, where(el), detailOf(el)])))
    }
    const briefs = all.filter(({ el }) => el.type === 'hologram')
    if (briefs.length) {
      p('### Briefs for supplier-originated features')
      for (const { el, side } of briefs) {
        if (el.type !== 'hologram') continue
        const head = `**${el.name}** (${side}, ${where(el)}, ${el.shape === 'full-face' ? 'film over the whole face' : el.shape === 'ellipse' ? 'round patch' : 'rectangular patch'})`
        if (el.art) {
          p(head, audience === 'supplier' ? 'Custom design. The layered artwork is in the `hologram` folder of the package.' : 'Custom design, made by the supplier of the film or card. Its layered artwork is in the manufacturer package.')
          p(holoBrief(el).map((l) => `- ${l}`).join('\n'))
          if (el.brief.trim()) p(`Other notes: ${el.brief.trim()}`)
        } else p(head, el.brief.trim() || '_No brief written yet. Describe the image, any movement or colour change when tilted, hidden text, and whether a stock design is acceptable._')
      }
      p(
        'Ask the supplier for: origination cost and who owns the master; minimum order; lead time; a proof before production; and written confirmation that the design is exclusive to this organisation.',
      )
    }
  }

  p('## 5. Personal data on each card')
  p(table(['Field', 'Key in data file', 'Example', 'Required'], d.fields.map((f) => [f.label, f.key, f.sample, f.required ? 'Yes' : 'No'])))
  const variable = all.filter(({ el }) => (site ? addedOnSite(el, d) && el.type !== 'hologram' : isVariable(el)))
  if (site) {
    p(
      '### Printed on site, not at the factory',
      `These cards are made in two stages. The supplier prints everything except the items in the table below, which are added later on ${routeWords(site)}. The supplier should print none of them, and should keep their areas clear of any foil or hologram stamped onto the surface. They are outlined in blue on the “Printed on site” layer of the layered guide file.`,
    )
  } else p('### Where each item is printed')
  p(table(['Item', 'Side', 'Fields', 'Position', 'Style'], variable.map(({ el, side }) => [el.name, side, fieldsUsed(el).join(', ') || 'none (fixed)', where(el), detailOf(el)])))
  if (site) {
    p(
      'On-site printing limits to design around:',
      '- A card printer’s colour ribbon has no white: white is the bare card. Anything it adds can only darken what is underneath, so names and photos need a blank space in the factory print.',
      '- The finished card surface must suit the printer. Printer makers ask for polished PVC or a polished PVC overlay; a varnished or matte surface should be tested first.',
      `- ${site.marginMm > 0 ? `This printer leaves about ${site.marginMm} mm unprinted at each edge.` : 'Keep on-site print clear of the card edges.'} The on-site print can also sit a little off from the factory print, so leave about 2 mm around each item.`,
      '- Pre-printed cards without names are blank passes. Store them securely and account for every card, including spoiled ones.',
    )
  }
  const photo = all.find(({ el }) => el.type === 'photo' && !el.ghost)?.el
  if (photo) {
    const px = (v: number) => Math.ceil((v / 25.4) * 300)
    p(
      '### Photographs',
      `- Printed at ${mm(photo.w)} × ${mm(photo.h)} mm: supply at least ${px(photo.w)} × ${px(photo.h)} pixels (300 dpi), JPEG or PNG.`,
      '- Head and shoulders, facing the camera, plain light background, even lighting, head filling 70 to 80% of the height.',
      '- One file per person, named exactly as in the photo column of the data file.',
      '- Taken within the last six months; plan to renew photos when cards expire.',
    )
  }
  p('Data file: CSV, UTF-8, one row per card, first row containing the keys above. A template is included.')

  const open = issues.filter((i) => i.severity !== 'tip')
  if (audience === 'supplier') p('## 6. Open design issues')
  else {
    p('## 6. Checks')
    p(`Rating on the badgeforge checklist: **${TIER_LABEL[rating.tier]}** (${rating.score} of 100). A planning aid, not a certificate: it counts what the design contains and cannot see key management, reader set-up or what a supplier has confirmed.`)
    p(table(['Check', 'Result'], rating.items.map((i) => [i.title, i.ok ? 'Met on paper' : `Not met. ${i.todo ?? ''}`])))
    p('### Open design issues')
  }
  p(open.length ? open.map((i) => `- **${i.severity === 'error' ? 'Fix' : 'Check'}:** ${i.message}`).join('\n') : 'None.')

  function budget() {
  p(audience === 'records' ? '## Budget estimate' : '## 7. Budget estimate')
  p(
    table(
      ['Item', 'Per card', 'One-off'],
      [...price.lines.map((l) => [l.label, l.perCard ? formatMoney(l.perCard, { perCard: true }) : l.setup ? '' : 'Quote only', l.setup ? formatMoney(l.setup) : '']), [`**Total of the priced lines**`, formatMoney(price.perCard, { perCard: true }), price.setup ? formatMoney(price.setup) : '']],
    ),
  )
  p(
    `Estimated total of the priced lines for ${price.quantity.toLocaleString()} ${price.quantity === 1 ? 'card' : 'cards'}: **${formatMoney(price.total)}** (${formatMoney(price.effectivePerCard, { perCard: true })} per card).${price.unpriced ? ` ${price.unpriced} ${price.unpriced === 1 ? 'item has' : 'items have'} no public price and ${price.unpriced === 1 ? 'is' : 'are'} left out, so the real cost is higher.` : ''}${price.hardware ? ` Printer: ${formatMoney(price.hardware)}.` : ''}`,
    `Planning figures in US dollars from price research dated ${price.asOf}; not a quotation. ${price.caveats.join(' ')}`,
  )

  }
  if (audience === 'own') budget()

  p(audience === 'supplier' ? '## 7. Files in this package' : '## 8. Files in this package')
  p(table(['File', 'Purpose'], input.files.map((f) => [f.path, f.purpose])))

  if (d.notes.trim()) p(audience === 'supplier' ? '## 8. Notes' : '## 9. Notes', d.notes.trim())

  return out.join('\n')
}

function detailOf(el: Element): string {
  switch (el.type) {
    case 'text':
      return `${fontName(el.font)} ${el.weight}, ${el.size} pt, ${el.align}${el.upper ? ', capitals' : ''}, ${el.layer === 'uv' ? el.uvInk : el.layer === 'k' ? 'black (K)' : el.color}`
    case 'photo':
      return `${el.ghost ? 'ghost image, about 30% strength, greyscale' : 'portrait'}, ${el.shape}`
    case 'barcode':
      return `${el.symbology}, content "${el.value}"`
    case 'microtext':
      return `“${el.text}” repeated, capital height ${el.heightMm} mm${el.deliberateError ? `, one deliberate error (“${el.deliberateError}”)` : ''}${el.layer === 'uv' ? `, ${el.uvInk}` : ''}`
    case 'guilloche':
      return `${el.style}, line width ${el.strokeW} mm${el.layer === 'uv' ? `, ${el.uvInk}` : ''}`
    case 'pattern':
      return `${el.style}, pitch ${el.pitch} mm, line width ${el.strokeW} mm`
    case 'hologram':
      return el.art ? `${el.shape}, custom design (see the hologram brief)` : el.shape
    case 'mark':
      return `secret mark: ${el.style === 'letter' ? `letter “${el.char}”` : el.style}, ${Math.max(el.w, el.h).toFixed(2)} mm, ${el.color}. Reproduce exactly; do not clean up.`
    case 'shape':
      return el.fill2 ? `blend ${el.fill} to ${el.fill2}` : (el.fill ?? '')
    default:
      return ''
  }
}

/** Minimal Markdown to HTML for the printable copy. Handles exactly what specMarkdown emits. */
export function specHtml(md: string, title: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\W)_(.+?)_(?=\W|$)/g, '$1<em>$2</em>')
  const lines = md.split('\n')
  let html = ''
  let i = 0
  while (i < lines.length) {
    const l = lines[i]
    if (!l.trim()) {
      i++
    } else if (/^#{1,3} /.test(l)) {
      const n = l.match(/^#+/)![0].length
      html += `<h${n}>${inline(l.slice(n + 1))}</h${n}>`
      i++
    } else if (l.startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        rows.push(lines[i].replace(/\\\|/g, '\u0001').slice(1, -1).split('|').map((c) => c.trim().replace(/\u0001/g, '|')))
        i++
      }
      html += '<table><thead><tr>' + rows[0].map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>'
      for (const r of rows.slice(2)) html += '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>'
      html += '</tbody></table>'
    } else if (l.startsWith('- ')) {
      html += '<ul>'
      while (i < lines.length && lines[i].startsWith('- ')) html += `<li>${inline(lines[i++].slice(2))}</li>`
      html += '</ul>'
    } else {
      html += `<p>${inline(l)}</p>`
      i++
    }
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font:15px/1.5 system-ui,sans-serif;color:#141a22;max-width:900px;margin:2rem auto;padding:0 1.2rem}
h1{font-size:1.6rem}h2{font-size:1.2rem;margin-top:2rem;border-bottom:1px solid #d5dbe3;padding-bottom:.2rem}h3{font-size:1rem;margin-top:1.3rem}
table{border-collapse:collapse;width:100%;margin:.6rem 0;font-size:.9rem}th,td{border:1px solid #d5dbe3;padding:.35rem .5rem;text-align:left;vertical-align:top}th{background:#f3f5f8}
@media print{body{margin:0;max-width:none}h2{break-after:avoid}tr{break-inside:avoid}}
</style></head><body>${html}</body></html>`
}
