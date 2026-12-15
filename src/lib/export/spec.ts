// The specification sheet: everything a supplier needs that artwork alone cannot say. Written
// as Markdown (readable anywhere) and as a printable HTML page.

import { feature as featureById, tech as techById, ROUTE_CLASS_LABEL } from '../data'
import type { Issue } from '../engine/lint'
import { formatMoney, type Estimate } from '../engine/pricing'
import { MATERIAL_LABEL, type RouteSpec } from '../engine/routes'
import { TIER_LABEL, type Rating } from '../engine/security'
import { holoBrief } from '../gen/hologram'
import { CR80, cardSize, mmToIn } from '../model/card'
import type { Design, Element, SideId } from '../model/types'
import { exportLayer, fieldsUsed, isVariable } from '../render/elements'
import { hexToCmyk } from '../render/colour'
import { LAYERS, type ExportLayer } from '../render/prims'

export interface SpecInput {
  design: Design
  spec: RouteSpec
  rating: Rating
  price: Estimate
  issues: Issue[]
  /** Files in the package, with a line on what each is for. */
  files: { path: string; purpose: string }[]
  date: string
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
  const sides: SideId[] = d.card.sides === 2 ? ['front', 'back'] : ['front']
  const all = sides.flatMap((s) => d.sides[s].filter((e) => !e.hidden).map((el) => ({ el, side: s })))
  const out: string[] = []
  const p = (...lines: string[]) => out.push(...lines, '')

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
        ['Lanyard slot', d.card.slot === 'none' ? 'None' : `${d.card.slot.replace('-', ' ')}; punch only where the chip maker permits, after printing`],
        ['Quantity', d.quantity.toLocaleString()],
        ['Production route', spec.cls ? `${spec.label} (${ROUTE_CLASS_LABEL[spec.cls]})` : 'Not decided'],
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
        ['Colour', spec.colour === 'cmyk' ? 'CMYK process; black text and barcodes on the K plate only' : 'RGB, as card-printer drivers expect; pure black prints from the resin K panel'],
        ['Fonts', 'All text converted to outlines. No fonts are needed.'],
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
      d.swatches.map((s) => [s.name, s.hex, cmykText(s.hex), s.pantone || 'Not specified: please propose the nearest Pantone']),
    ),
    'CMYK values are a simple conversion from screen colour with no colour profile. Treat them as a starting point and proof before the run.',
  )

  p('## 3. Credential technology')
  const ts = d.techs.map(techById).filter((t) => !!t)
  if (!ts.length) p('None. This is a visual-only card with no chip.')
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
  const fs = d.features.map(featureById).filter((f) => !!f)
  if (!fs.length) p('None selected.')
  else {
    p(
      table(
        ['Feature', 'Level', 'Who makes it', 'How it is checked'],
        fs.map((f) => [f.name, f.level, { drawn: 'In the supplied artwork', brief: 'Supplier, from the brief below', stock: 'Supplier catalogue item', hardware: 'Printer, film or card body' }[f.origin], f.howToCheck]),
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
          p(head, 'Custom design. The layered artwork is in the `hologram` folder of the package.')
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
  const variable = all.filter(({ el }) => isVariable(el))
  p('### Where each item is printed')
  p(table(['Item', 'Side', 'Fields', 'Position', 'Style'], variable.map(({ el, side }) => [el.name, side, fieldsUsed(el).join(', '), where(el), detailOf(el)])))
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

  p('## 6. Checks')
  p(`Security rating: **${TIER_LABEL[rating.tier]}** (${rating.score} of 100 on the checklist).`)
  p(table(['Check', 'Result'], rating.items.map((i) => [i.title, i.ok ? 'Met' : `Not met. ${i.todo ?? ''}`])))
  const open = issues.filter((i) => i.severity !== 'tip')
  p('### Open design issues')
  p(open.length ? open.map((i) => `- **${i.severity === 'error' ? 'Fix' : 'Check'}:** ${i.message}`).join('\n') : 'None.')

  p('## 7. Budget estimate')
  p(
    table(
      ['Item', 'Per card', 'One-off'],
      [...price.lines.map((l) => [l.label, l.perCard ? formatMoney(l.perCard, { perCard: true }) : l.setup ? '' : 'Quote only', l.setup ? formatMoney(l.setup) : '']), ['**Total**', formatMoney(price.perCard, { perCard: true }), formatMoney(price.setup)]],
    ),
  )
  p(
    `Estimated total for ${price.quantity.toLocaleString()} cards: **${formatMoney(price.total)}** (${formatMoney(price.effectivePerCard, { perCard: true })} per card).${price.hardware ? ` Printer: ${formatMoney(price.hardware)}.` : ''}`,
    `Planning figures in US dollars from price research dated ${price.asOf}; not a quotation. ${price.caveats.join(' ')}`,
  )

  p('## 8. Files in this package')
  p(table(['File', 'Purpose'], input.files.map((f) => [f.path, f.purpose])))

  if (d.notes.trim()) p('## 9. Notes', d.notes.trim())

  return out.join('\n')
}

function detailOf(el: Element): string {
  switch (el.type) {
    case 'text':
      return `${el.font} ${el.weight}, ${el.size} pt, ${el.align}${el.upper ? ', capitals' : ''}, ${el.layer === 'uv' ? el.uvInk : el.layer === 'k' ? 'black (K)' : el.color}`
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
