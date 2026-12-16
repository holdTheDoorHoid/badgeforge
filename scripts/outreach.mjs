#!/usr/bin/env node
// Builds the supplier outreach pack from the datasets. See docs/outreach/README.md.
//
//   node scripts/outreach.mjs        (or: npm run outreach)
//
// Reads   src/lib/data/manufacturers.json, printers.json, security-features.json,
//         credential-techs.json, and the source list of pricing.json
// Writes  docs/outreach/vendors.md
//         docs/outreach/drafts/<supplier-id>.md and drafts/printer-<brand-slug>.md
//         the two generated checklists inside docs/outreach/questionnaire.md
//         outreach-local/drafts/ (not committed), when outreach.local.json names the sender
//
// It sends nothing and uses no network. Every statement about a vendor comes from the JSON
// records; nothing is added from outside them. The wording of the messages mirrors
// docs/outreach/email-templates.md, so change both together.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(ROOT, 'src', 'lib', 'data')
const OUT = join(ROOT, 'docs', 'outreach')
const DRAFTS = join(OUT, 'drafts')

const TOOL_URL = 'https://holdthedoorhoid.github.io/badgeforge/'
const REPO_URL = 'https://github.com/holdTheDoorHoid/badgeforge'

/** Longest message body allowed in a generated draft, in words. */
const MAX_BODY_WORDS = 249

const readJson = (name) => JSON.parse(readFileSync(join(DATA, name), 'utf8'))
const manufacturers = readJson('manufacturers.json')
const printers = readJson('printers.json')
const features = readJson('security-features.json')
const techs = readJson('credential-techs.json')
const pricing = readJson('pricing.json')

const featureById = new Map(features.map((f) => [f.id, f]))
const techById = new Map(techs.map((t) => [t.id, t]))

// ---------------------------------------------------------------------------------------------
// Small text helpers
// ---------------------------------------------------------------------------------------------

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}
const num = (n) => n.toLocaleString('en-GB')
const and = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
/** "a, b, c and 4 more" once a list is longer than `cap`. Never "and 1 more": the last item is named instead. */
const capped = (items, cap) => {
  if (items.length <= cap + 1) return and(items)
  // Last resort for a very long record: a count instead of names.
  if (cap < 1) return `${items.length} on file`
  return `${items.slice(0, cap).join(', ')} and ${items.length - cap} more`
}
/** Words in a text. A lone slash or dash between words is punctuation, not a word. */
const words = (text) => text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
/** Drop a trailing bracketed aside so long catalogue names stay readable in a sentence. */
const shortName = (name) => name.replace(/\s*\([^)]*\)\s*$/, '')
const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')
const range = (pair, unit) => (pair[0] === pair[1] ? `${pair[0]} ${unit}` : `${pair[0]} to ${pair[1]} ${unit}`)
const latest = (dates) => dates.reduce((a, b) => (a > b ? a : b))
const host = (url) => new URL(url).hostname

// Labels follow the interface (src/lib/engine/routes.ts, src/lib/data/index.ts and
// src/lib/steps/Features.svelte), reworded a little where they have to sit in a sentence.
const MATERIAL = { pvc: 'PVC', composite: 'composite PVC/PET', petg: 'PETG', polycarbonate: 'polycarbonate', teslin: 'Teslin', eco: 'recycled or eco material' }
const CLASS = { bureau: 'Online print bureau', commercial: 'Card manufacturer', 'high-security': 'High-security manufacturer' }
const CLASS_IN_SENTENCE = { bureau: 'an online print bureau', commercial: 'a card manufacturer', 'high-security': 'a high-security manufacturer' }
const TEMPLATE = {
  commercial: '(a) commercial card manufacturer',
  bureau: '(b) online print bureau',
  'high-security': '(c) high-security manufacturer',
  printer: '(d) desktop card printer maker',
}
const FEATURE_CATEGORY = [
  ['print', 'Printed patterns'],
  ['ink', 'Special inks'],
  ['ovd', 'Holograms and optical devices'],
  ['laser', 'Laser features'],
  ['substrate', 'Card body'],
  ['personalisation', 'Added when personalising'],
  ['data', 'Data and codes'],
]
const TECH_BAND = [
  ['13.56MHz', '13.56 MHz contactless cards'],
  ['125kHz', '125 kHz proximity cards'],
  ['UHF', 'UHF long-range tags'],
  ['contact', 'Contact chip'],
  ['magstripe', 'Magnetic stripe'],
  ['mobile', 'Phone and wallet credentials'],
  ['none', 'Other'],
]

// ---------------------------------------------------------------------------------------------
// Card suppliers: what a record holds and what it lacks
// ---------------------------------------------------------------------------------------------

/** The fields a complete supplier record would have. `artwork: true` marks the artwork block. */
const SUPPLIER_FIELDS = [
  { key: 'artwork.published', label: 'published artwork specification', artwork: true, has: (m) => m.artwork.published === true },
  { key: 'artwork.formats', label: 'file formats', artwork: true, has: (m) => m.artwork.formats.length > 0 },
  { key: 'artwork.colourMode', label: 'colour mode', artwork: true, has: (m) => m.artwork.colourMode !== undefined },
  { key: 'artwork.dpi', label: 'resolution', artwork: true, has: (m) => m.artwork.dpi !== undefined },
  { key: 'artwork.bleedMm', label: 'bleed', artwork: true, has: (m) => m.artwork.bleedMm !== undefined },
  { key: 'artwork.safeMm', label: 'safe margin', artwork: true, has: (m) => m.artwork.safeMm !== undefined },
  { key: 'artwork.outlineFonts', label: 'font outlining rule', artwork: true, has: (m) => m.artwork.outlineFonts !== undefined },
  { key: 'artwork.minFontPt', label: 'minimum font size', artwork: true, has: (m) => m.artwork.minFontPt !== undefined },
  { key: 'artwork.minLineMm', label: 'minimum line width', artwork: true, has: (m) => m.artwork.minLineMm !== undefined },
  { key: 'artwork.templateUrl', label: 'template', artwork: true, has: (m) => !!m.artwork.templateUrl },
  { key: 'materials', label: 'card bodies', has: (m) => m.materials.length > 0 },
  { key: 'techs', label: 'credential technologies', has: (m) => m.techs.length > 0 },
  { key: 'features', label: 'security feature list', has: (m) => m.features.length > 0 },
  { key: 'featuresComplete', label: 'confirmation that the feature list is complete', has: (m) => m.featuresComplete === true },
  { key: 'moq', label: 'minimum order', has: (m) => m.moq !== undefined },
  { key: 'leadTimeDays', label: 'lead time', has: (m) => m.leadTimeDays !== undefined },
]

/**
 * Sites whose published prices feed the cost estimate (the sources of the bureau and
 * manufacturer price points in pricing.json). A supplier on this list is behind every estimate
 * a user sees for its class, so it belongs in the first wave.
 */
const bareHost = (url) => host(url).replace(/^www\./, '')
const PRICE_SOURCE_HOSTS = new Set(
  ['bureau', 'commercial', 'high-security'].flatMap((cls) => (pricing.base?.[cls]?.sources ?? []).map((s) => bareHost(s.url))),
)

function analyseSupplier(m) {
  const missing = SUPPLIER_FIELDS.filter((f) => !f.has(m))
  const miss = (key) => missing.some((f) => f.key === key)
  const artworkMissing = missing.filter((f) => f.artwork && f.key !== 'artwork.published')

  // The same gaps, grouped into readable phrases for the table and the notes.
  const gaps = []
  const artworkCount = missing.filter((f) => f.artwork).length
  if (miss('artwork.published')) gaps.push(`no published artwork specification found (${artworkCount} fields)`)
  else if (artworkMissing.length) gaps.push(`artwork specification lacks ${and(artworkMissing.map((f) => f.label))}`)
  if (miss('materials')) gaps.push('card bodies not stated')
  if (miss('techs')) gaps.push('no technologies listed')
  if (miss('features')) gaps.push('no feature list (2 fields)')
  else if (miss('featuresComplete')) gaps.push('feature list not confirmed as complete')
  if (miss('moq')) gaps.push('minimum order not stated')
  if (miss('leadTimeDays')) gaps.push('lead time not stated')

  const filled = SUPPLIER_FIELDS.length - missing.length
  const priceSource = PRICE_SOURCE_HOSTS.has(bareHost(m.url))
  const wave = m.cls === 'high-security' ? 2 : m.artwork.published || priceSource ? 1 : 4
  const waveWhy =
    wave === 2
      ? 'high-security manufacturer'
      : wave === 4
        ? 'no published artwork specification'
        : [m.artwork.published ? 'published artwork specification' : '', priceSource ? 'its prices feed the cost estimate' : ''].filter(Boolean).join(', ')
  return { m, missing, miss, artworkMissing, gaps, filled, total: SUPPLIER_FIELDS.length, wave, waveWhy, priceSource }
}

const techNames = (m) => m.techs.map((id) => shortName(techById.get(id)?.name ?? id))
const featureNames = (m) => m.features.map((id) => shortName(featureById.get(id)?.name ?? id))

/** Record notes are written for the tool's users. Reword them for the supplier they describe. */
const NOTE_REWRITES = [
  [/Old content: treat these figures as an example, not a current guarantee\. /, ''],
  [/, more than most suppliers ask for/, ''],
  [/, where other suppliers give 3\.375/, ' (3.375 is usual)'],
  [/Accepted file formats are not stated in text; the art guidelines PDF is an image and was not read\./, 'We could not find your accepted file formats.'],
  [/Artwork templates are offered for download, but their contents were not read, so file formats, bleed, safe margin and resolution are not recorded and the export uses common defaults\./, 'Templates are offered for download, but we have not recorded file formats, bleed, safe margin or resolution.'],
  [/, so the (rest of the )?export uses common defaults/, ''],
  [/; the supplier removes them before printing/, '; you remove them before printing'],
  [/The supplier also offers to design the card for free\./, 'You also offer to design the card for free.'],
  [/: ask Hirsch where the exclusion area is for your card type/, ': the exclusion area depends on the card type'],
  [/\b[Tt]he supplier (template|site|spreadsheet|dieline)/g, 'your $1'],
  [/\bsupplier (template|site|spreadsheet|dieline)/g, 'your $1'],
]
const toSupplier = (notes) => NOTE_REWRITES.reduce((t, [from, to]) => t.replace(from, to), notes)

/** Everything the record holds, one line per fact, for the supplier to check. */
function supplierListing(m) {
  const rows = []
  const a = m.artwork
  rows.push(m.materials.length ? `Card materials: ${m.materials.map((x) => MATERIAL[x] ?? x).join(', ')}` : 'Card materials: nothing on file')
  rows.push(m.techs.length ? `Card technologies: ${m.techs.map((id) => techById.get(id)?.name ?? id).join(', ')}` : 'Card technologies (chips, proximity, magnetic stripe): nothing on file')
  rows.push(m.features.length ? `Security features: ${m.features.map((id) => featureById.get(id)?.name ?? id).join(', ')}` : 'Security features: nothing on file')
  if (m.mentions?.length) rows.push(`Mentioned on your site, but not listed yet because we could not tell the detail: ${m.mentions.join(', ')}`)
  rows.push(m.moq !== undefined ? `Minimum order: ${num(m.moq)} ${m.moq === 1 ? 'card' : 'cards'}` : 'Minimum order: nothing on file')
  rows.push(m.leadTimeDays ? `Lead time: ${range(m.leadTimeDays, m.leadTimeUnit === 'working' ? 'working days' : 'days')}` : 'Lead time: nothing on file')
  if (a.published) {
    if (a.formats.length) rows.push(`Artwork file types: ${a.formats.join(', ')}`)
    if (a.colourMode) rows.push(`Artwork colour: ${a.colourMode === 'either' ? 'CMYK or RGB' : a.colourMode}`)
    if (a.dpi !== undefined) rows.push(`Artwork resolution: ${a.dpi} dpi`)
    if (a.bleedMm !== undefined) rows.push(`Bleed: ${a.bleedMm} mm`)
    if (a.safeMm !== undefined) rows.push(`Safe margin: ${a.safeMm} mm`)
    if (a.outlineFonts !== undefined) rows.push(a.outlineFonts ? 'Text must be converted to outlines' : 'Text does not have to be converted to outlines')
    if (a.minFontPt !== undefined) rows.push(`Smallest type: ${a.minFontPt} pt`)
    if (a.minLineMm !== undefined) rows.push(`Thinnest line: ${a.minLineMm} mm`)
    if (a.templateUrl) rows.push(`Templates: ${a.templateUrl}`)
    if (a.specUrl) rows.push(`Artwork guide: ${a.specUrl}`)
    if (a.notes) rows.push(`Our notes from your artwork guide: ${toSupplier(a.notes)}`)
  } else rows.push('Artwork requirements: we found no published guide')
  return rows.map((r) => `- ${r}`)
}

/** What we would like them to add. The same short list for everyone, trimmed to the gaps. */
function supplierAsks(a) {
  const { m, miss } = a
  const hs = m.cls === 'high-security'
  const asks = []
  if (hs) asks.push("Whether you take orders for an organisation's own staff badges, and from what quantity")
  asks.push(miss('features') ? 'The security features you offer (UV ink, fine-line patterns, microtext, foil, holograms and so on)' : 'The full list of security features you offer, if ours is short')
  asks.push(miss('materials') ? 'The card materials you offer (PVC, composite, PET, polycarbonate and so on)' : 'Any other card materials you offer')
  asks.push(miss('techs') ? 'The chip, proximity and RFID card types you supply' : 'Any chip or RFID card types we have missed')
  if (miss('moq') || miss('leadTimeDays')) asks.push(`Your ${[miss('moq') ? 'minimum order' : '', miss('leadTimeDays') ? 'usual lead time' : ''].filter(Boolean).join(' and ')}`)
  if (!hs && (miss('artwork.published') || a.artworkMissing.length)) asks.push(miss('artwork.published') ? 'Your artwork guide or template, if you have one' : `From your artwork guide: ${and(a.artworkMissing.map((f) => f.label))}`)
  asks.push(a.priceSource
    ? 'Whether the prices on your website are current: our cost estimate uses them'
    : hs ? 'A ballpark price per card at a few quantities, or a rough budget range' : `A ballpark price per card at a few quantities, say ${m.cls === 'bureau' ? '10, 100 and 500' : '100, 500, 1,000 and 5,000'}`)
  asks.push('Roughly what each security feature adds to the price of a card')
  return asks
}

const SIGN_OFF = ['Thanks,', '[Your name]']
const LINKS = [`The tool: ${TOOL_URL}`, `Code and data: ${REPO_URL}`]
/** Added after the greeting when the first message got no answer and it goes to someone else. */
const FOLLOW_UP = 'I wrote to [first contact] about this on [date] and did not hear back, so I am trying you in case you are the better person to ask.'

function supplierBody(a) {
  const { m } = a
  const lines = ['Hello,', '']
  lines.push('I run badgeforge, a free, open source tool for designing staff ID badges. The idea is that an organisation should not have to build its badge in Canva. The tool helps them make a more secure badge, then points them to suppliers who can produce it.', '')
  lines.push(`${shortName(m.name)} is one of the suppliers listed. Everything we have on you came from your public pages, so I would like to check it with you and fill in what is missing.`, '')
  if (m.cls === 'high-security') lines.push("The tool is only for an organisation's own staff badges, not government identity documents.", '')
  lines.push('What we have for you now:', ...supplierListing(m), '')
  lines.push('If any of that is wrong or out of date, tell me and I will fix it.', '')
  lines.push('What I am hoping you can add:')
  for (const ask of supplierAsks(a)) lines.push(`- ${ask}`)
  lines.push('')
  lines.push('Rough figures are fine. A price list or brochure would do the job too. If something is not for publication, say so and it stays out.', '')
  lines.push('Being listed costs nothing.', '', ...LINKS, '', ...SIGN_OFF)
  return lines.join('\n')
}

/** Shorten the lists step by step until the body fits; fail loudly if it never does. */
function fitBody(build, label) {
  for (let cap = 6; cap >= 0; cap--) {
    const body = build(cap)
    if (words(body) <= MAX_BODY_WORDS) return body
  }
  throw new Error(`${label}: the draft body is longer than ${MAX_BODY_WORDS} words even with the shortest lists. Shorten the fixed wording in scripts/outreach.mjs.`)
}

function sourceList(sources) {
  return sources.map((s) => `- ${s.title}: <${s.url}> (read ${s.retrieved})${s.note ? `. Note: ${s.note}` : ''}`)
}

function supplierDraft(a) {
  const { m } = a
  const body = supplierBody(a)
  const subject = `Is our listing for ${shortName(m.name)} right?`
  const out = []
  out.push(`# First-contact draft: ${m.name}`, '')
  out.push('Generated by `scripts/outreach.mjs` from `src/lib/data/manufacturers.json`. Do not edit by hand: change the record or the script and run `npm run outreach`. Nothing here has been sent.', '')
  out.push('| | |', '| --- | --- |')
  out.push(`| Record id | \`${m.id}\` |`)
  out.push(`| Class | ${CLASS[m.cls]} |`)
  out.push(`| Based in | ${cell(m.country)} |`)
  out.push(`| Wave | ${a.wave} (${a.waveWhy}) |`)
  out.push(`| Contact route | <!--contacts:${m.id}-->A published sales or marketing mailbox at <${m.url}> first. Do not guess an address. |`)
  out.push(`| Record completeness | ${a.filled} of ${a.total} fields |`)
  out.push(`| Body length | ${words(body)} words |`)
  out.push('', '## Message', '', `Subject: ${subject}`, '', '```text', body, '```', '')
  out.push('## If there is no answer', '', 'Wait about a week, then send the same message to the next contact, with this line added after the greeting:', '', '```text', FOLLOW_UP, '```', '')
  out.push('## Before you send', '')
  out.push('- Read `../README.md`, and check the tracker in case this supplier has already been contacted or has asked not to be.')
  out.push('- A shared sales or marketing mailbox needs no name in the greeting. For a named person, change the greeting to their first name.')
  out.push('- Replace every field in [square brackets]. Reread the record: if it has changed since this draft was generated, run `npm run outreach` again.')
  out.push('- Send one message to one supplier at a time, from a real mailbox that you read.', '')
  out.push('## What our record says', '')
  out.push('For your reference. Do not paste this into the message.', '')
  out.push(`> ${m.summary}`, '')
  out.push('## Every gap in the record', '')
  if (a.gaps.length) for (const g of a.gaps) out.push(`- ${g}`)
  out.push(a.priceSource
    ? '- no prices in this record, but its public price list is a source for the cost estimate in `pricing.json`'
    : '- no supplier prices on file (the datasets have no price field for a single supplier, see `../README.md`)', '')
  if (m.techs.length) out.push(`Technologies on file (${m.techs.length}): ${and(m.techs.map((id) => techById.get(id)?.name ?? id))}.`, '')
  if (m.features.length) out.push(`Security features on file (${m.features.length}): ${and(m.features.map((id) => featureById.get(id)?.name ?? id))}.`, '')
  out.push('## Sources behind the record', '', ...sourceList(m.sources), '')
  return out.join('\n')
}

// ---------------------------------------------------------------------------------------------
// Printer brands
// ---------------------------------------------------------------------------------------------

function analyseBrand(brand, models) {
  const current = models.filter((p) => p.status === 'current')
  const discontinued = models.filter((p) => p.status !== 'current')
  const hosts = [...new Set(models.flatMap((p) => p.sources.map((s) => host(s.url))))].sort()
  // A source host that carries the brand name is probably the maker's own site. Nothing more
  // is assumed: a brand with no such host has to be looked up by hand.
  const tokens = brand.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3)
  const makerHosts = hosts.filter((h) => tokens.some((t) => h.replace(/^www\./, '').split('.').slice(0, -1).join('.').includes(t)))
  // Failing that, a card supplier record whose name shares a whole word with the brand.
  const related = makerHosts.length
    ? []
    : manufacturers.filter((m) => m.name.toLowerCase().split(/[^a-z0-9]+/).some((w) => tokens.includes(w)))
  return {
    brand,
    slug: slug(brand),
    models,
    current,
    discontinued,
    hosts,
    makerHosts,
    related,
    // A list price only makes sense for a model still on sale.
    noPrice: current.filter((p) => !p.price),
    noCost: models.filter((p) => !p.costPerCard),
    noCanvas: models.filter((p) => !p.canvasPx),
    marginAssumed: models.filter((p) => p.marginMm === undefined),
    asOf: latest(models.flatMap((p) => p.sources.map((s) => s.retrieved))),
  }
}

const modelNames = (list) => list.map((p) => p.model)

function brandAsks(b, cap) {
  const asks = []
  // Model names are short, so always name at least two before falling back to "and N more".
  const names = (list) => capped(modelNames(list), Math.max(cap, 2))
  const some = (list) => (list.length === b.models.length && list.length > 1 ? 'every model we list' : names(list))
  if (b.noCanvas.length) asks.push(`Driver canvas: the bitmap size in pixels for a full card. Missing for ${some(b.noCanvas)}.`)
  if (b.noPrice.length) asks.push(`List price (MSRP): missing for ${b.noPrice.length === b.current.length && b.current.length > 1 ? 'every current model we list' : names(b.noPrice)}.`)
  if (b.noCost.length) asks.push(`Ribbon yields and list prices, to work out cost per card: missing for ${some(b.noCost)}.`)
  if (b.marginAssumed.length) asks.push(`Edge margin: not published for ${some(b.marginAssumed)}, so the tool has to assume one.`)
  asks.push('Options: UV or fluorescent panels, lamination and custom holographic overlaminates, with any minimum order.')
  if (asks.length < 5) asks.push('Model list: whether it is current, and any models we have missed.')
  return asks.slice(0, 5)
}

function brandBody(b, cap) {
  const n = b.models.length
  const intro = `I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting print-ready files for a desktop card printer. It lists ${n === 1 ? `one ${b.brand} model` : `${n} ${b.brand} models`}, and I would like to check ${n === 1 ? 'that entry' : 'those entries'} with you and fill the gaps.`
  const listed = []
  if (b.current.length) listed.push(`Current: ${capped(modelNames(b.current), cap + 4)}`)
  if (b.discontinued.length) listed.push(`Discontinued: ${capped(modelNames(b.discontinued), cap + 4)}`)
  const basis = b.makerHosts.length ? 'maker and reseller pages' : 'reseller pages and reseller-hosted documents'
  const lines = ['Hello [Contact name or team],', '', intro, '']
  lines.push(`We currently list (from ${basis} read on ${longDate(b.asOf)}):`, ...listed.map((l) => `- ${l}`), '')
  lines.push('Gaps we would like to fill:')
  for (const ask of brandAsks(b, cap)) lines.push(`- ${ask}`)
  lines.push('')
  lines.push('Datasheets, a price list or your driver or SDK guide would do the job too. If something is not for publication, say so and it stays out.')
  lines.push('', 'Being listed costs nothing.', '', ...LINKS, '', ...SIGN_OFF)
  return lines.join('\n')
}

function brandContact(b) {
  if (b.makerHosts.length) {
    return `Likely maker site among our sources (the host name contains the brand name): ${b.makerHosts.map((h) => `<https://${h}/>`).join(', ')}. Find the channel, alliances or partner contact route from there. Do not guess an address.`
  }
  if (b.related.length) {
    return `No maker-owned page is among our sources for this brand. A card supplier record with a matching name points to ${b.related.map((m) => `<${m.url}> (${m.name})`).join(', ')}: confirm it is the same company, then use its channel, alliances or partner contact route. Do not guess an address.`
  }
  return `No maker-owned page is among our sources for this brand (they are: ${b.hosts.join(', ')}). Find the maker's official site by hand, and confirm who makes the printers, before sending. Do not guess an address.`
}

function brandDraft(b) {
  const body = fitBody((cap) => brandBody(b, cap), `printer brand ${b.brand}`)
  const subject = `Checking the ${b.brand} entries in badgeforge, a free open-source staff badge design tool`
  const out = []
  out.push(`# First-contact draft: ${b.brand} (printer maker)`, '')
  out.push('Generated by `scripts/outreach.mjs` from `src/lib/data/printers.json`. Do not edit by hand: change the records or the script and run `npm run outreach`. Nothing here has been sent.', '')
  out.push('| | |', '| --- | --- |')
  out.push(`| Brand | ${cell(b.brand)} |`)
  out.push(`| Models listed | ${b.models.length} (${b.current.length} current, ${b.discontinued.length} discontinued) |`)
  out.push('| Wave | 3 |')
  out.push(`| Template | ${TEMPLATE.printer} in \`../email-templates.md\` |`)
  out.push(`| Contact route | ${cell(brandContact(b))} |`)
  out.push(`| Body length | ${words(body)} words |`)
  out.push('', '## Message', '', `Subject: ${subject}`, '', '```text', body, '```', '')
  out.push('## Before you send', '')
  if (!b.current.length) out.push('- Every model we list for this brand is marked discontinued. Check whether the brand still trades before sending anything.')
  if (!b.makerHosts.length) out.push('- Our records for this brand rest on reseller pages. Check who actually makes these printers: the model notes below may say.')
  out.push('- Read `../README.md`, and check the tracker in case this maker has already been contacted or has asked not to be.')
  out.push('- Replace every field in [square brackets]. If the records have changed since this draft was generated, run `npm run outreach` again.')
  out.push('- Send one message to one maker at a time, from a real mailbox that you read.', '')
  out.push('## Models and gaps', '')
  out.push('| Model | Record id | Status | Price | Cost per card | Canvas (px) | Edge margin |', '| --- | --- | --- | --- | --- | --- | --- |')
  for (const p of b.models) {
    const margin = p.marginMm === undefined ? 'not published' : `${p.marginMm} mm`
    out.push(`| ${cell(p.model)} | \`${p.id}\` | ${p.status} | ${p.price ? 'on file' : p.status === 'current' ? 'missing' : 'not needed'} | ${p.costPerCard ? 'on file' : 'missing'} | ${p.canvasPx ? p.canvasPx.join(' x ') : 'missing'} | ${margin} |`)
  }
  out.push('')
  const noted = b.models.filter((p) => p.notes)
  if (noted.length) {
    out.push('## Notes on file', '', 'For your reference. Do not paste these into the message.', '')
    for (const p of noted) out.push(`- ${p.model}: ${p.notes}`)
    out.push('')
  }
  out.push('## Sources behind the records', '')
  const seen = new Set()
  for (const p of b.models) {
    for (const s of p.sources) {
      if (seen.has(s.url)) continue
      seen.add(s.url)
      out.push(`- ${s.title}: <${s.url}> (read ${s.retrieved})`)
    }
  }
  out.push('')
  return out.join('\n')
}

// ---------------------------------------------------------------------------------------------
// vendors.md
// ---------------------------------------------------------------------------------------------

const WAVE_NOTE = {
  1: 'bureaus and card manufacturers with a published artwork specification, or whose prices feed the cost estimate',
  2: 'high-security manufacturers',
  3: 'desktop card printer makers',
  4: 'the remaining bureaus and card manufacturers, whose records are thin',
}

function vendorsPage(suppliers, brands) {
  const asOf = latest([...manufacturers, ...printers].flatMap((r) => r.sources.map((s) => s.retrieved)))
  const out = []
  out.push('# Vendors to contact', '')
  out.push('Generated by `scripts/outreach.mjs` from the datasets in `src/lib/data/`. Do not edit by hand: run `npm run outreach`. The plan this list serves is in `README.md`.', '')
  out.push(`Latest source date in the records: ${asOf}. ${suppliers.length} card suppliers and ${brands.length} printer brands (${printers.length} models).`, '')
  out.push('Waves: ' + [1, 2, 3, 4].map((w) => `${w} = ${WAVE_NOTE[w]}`).join('; ') + '.', '')

  out.push('## Card suppliers', '')
  out.push(`"Record" counts how many of ${SUPPLIER_FIELDS.length} fields are filled: ten artwork fields (published specification, file formats, colour mode, resolution, bleed, safe margin, font outlining rule, minimum font size, minimum line width, template), card bodies, credential technologies, feature list, confirmation that the feature list is complete, minimum order and lead time. The number before each list of gaps is the count of missing fields. Suppliers marked * are price sources: their published prices are behind the cost estimate. No record holds supplier prices, so indicative prices are a gap for every supplier and are left out of the count.`, '')
  out.push('| Wave | Supplier | Class | Country | Website | Record | Missing | Draft |', '| --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const a of suppliers) {
    const { m } = a
    const pct = Math.round((a.filled / a.total) * 100)
    out.push(`| ${a.wave} | ${cell(m.name)}${a.priceSource ? ' *' : ''} | ${CLASS[m.cls]} | ${cell(m.country)} | <${m.url}> | ${a.filled} of ${a.total} (${pct}%) | ${a.missing.length}: ${cell(a.gaps.join('; '))} | [draft](drafts/${m.id}.md) |`)
  }
  out.push('')
  for (const w of [1, 2, 4]) out.push(`Wave ${w}: ${suppliers.filter((a) => a.wave === w).length} suppliers.`)
  out.push('')

  out.push('## Printer brands', '')
  out.push('Wave 3. "Price" is counted over current models only, because a discontinued model has no list price to ask for. "Cost per card" and "canvas size" are counted over every model, since people still own the older ones. "Margin assumed" counts models whose edge margin is a 1 mm working assumption in the record.', '')
  out.push('| Brand | Models (current + discontinued) | Price missing | Cost per card missing | Canvas size missing | Margin not published | Maker page among sources | Draft |', '| --- | --- | --- | --- | --- | --- | --- | --- |')
  const gapCell = (list, of) => (of === 0 ? 'none to ask for' : list.length ? `${list.length} of ${of}: ${cell(modelNames(list).join(', '))}` : `0 of ${of}`)
  for (const b of brands) {
    out.push(`| ${cell(b.brand)} | ${b.models.length} (${b.current.length} + ${b.discontinued.length}) | ${gapCell(b.noPrice, b.current.length)} | ${gapCell(b.noCost, b.models.length)} | ${gapCell(b.noCanvas, b.models.length)} | ${gapCell(b.marginAssumed, b.models.length)} | ${b.makerHosts.length ? b.makerHosts.join(', ') : 'no'} | [draft](drafts/printer-${b.slug}.md) |`)
  }
  out.push('')
  return out.join('\n')
}

// ---------------------------------------------------------------------------------------------
// Generated checklists inside questionnaire.md
// ---------------------------------------------------------------------------------------------

function featureChecklist() {
  const out = []
  for (const [key, label] of FEATURE_CATEGORY) {
    const list = features.filter((f) => f.category === key)
    if (!list.length) continue
    out.push(`**${label}**`, '')
    for (const f of list) out.push(`- [ ] ${f.name} (\`${f.id}\`)`)
    out.push('')
  }
  const known = new Set(FEATURE_CATEGORY.map(([k]) => k))
  const stray = features.filter((f) => !known.has(f.category))
  if (stray.length) throw new Error(`security-features.json has a category this script does not know: ${[...new Set(stray.map((f) => f.category))].join(', ')}`)
  return out.join('\n').trimEnd()
}

function techChecklist() {
  const out = []
  for (const [key, label] of TECH_BAND) {
    const list = techs.filter((t) => t.band === key)
    if (!list.length) continue
    out.push(`**${label}**`, '')
    for (const t of list) out.push(`- [ ] ${t.name} (\`${t.id}\`)`)
    out.push('')
  }
  const known = new Set(TECH_BAND.map(([k]) => k))
  const stray = techs.filter((t) => !known.has(t.band))
  if (stray.length) throw new Error(`credential-techs.json has a band this script does not know: ${[...new Set(stray.map((t) => t.band))].join(', ')}`)
  return out.join('\n').trimEnd()
}

/** Replace the text between two marker comments. Returns null when the markers are absent. */
function replaceBlock(text, name, content) {
  const begin = `<!-- BEGIN generated: ${name} -->`
  const end = `<!-- END generated: ${name} -->`
  const i = text.indexOf(begin)
  const j = text.indexOf(end)
  if (i < 0 || j < i) return null
  return `${text.slice(0, i + begin.length)}\n\n${content}\n\n${text.slice(j)}`
}

function refreshQuestionnaire() {
  const file = join(OUT, 'questionnaire.md')
  if (!existsSync(file)) return 'questionnaire.md not found, checklists not refreshed'
  let text = readFileSync(file, 'utf8')
  for (const [name, content] of [['security features', featureChecklist()], ['credential technologies', techChecklist()]]) {
    const next = replaceBlock(text, name, content)
    if (next === null) return `questionnaire.md has no "${name}" markers, checklists not refreshed`
    text = next
  }
  writeFileSync(file, text)
  return `questionnaire.md checklists refreshed (${features.length} features, ${techs.length} technologies)`
}

// ---------------------------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------------------------

// House style: no em dashes and no exclamation marks. Dataset text is quoted in the drafts, so
// a record that breaks the rule shows up here. It is reported, not fatal: fix the record.
const EM_DASH = String.fromCharCode(0x2014)
const styleWarnings = []
function checkText(label, text) {
  if (text.includes(EM_DASH)) styleWarnings.push(`${label}: contains an em dash`)
  if (/!(?!\[)/.test(text.replace(/<!--[\s\S]*?-->/g, ''))) styleWarnings.push(`${label}: contains an exclamation mark`)
}

mkdirSync(DRAFTS, { recursive: true })

const suppliers = manufacturers
  .map(analyseSupplier)
  // Wave first, then fullest record first, then name, so the order is stable between runs.
  .sort((x, y) => x.wave - y.wave || y.filled - x.filled || x.m.name.localeCompare(y.m.name, 'en'))

const byBrand = new Map()
for (const p of printers) byBrand.set(p.brand, [...(byBrand.get(p.brand) ?? []), p])
const brands = [...byBrand]
  .map(([brand, models]) => analyseBrand(brand, models))
  .sort((x, y) => y.current.length - x.current.length || y.models.length - x.models.length || x.brand.localeCompare(y.brand, 'en'))

const written = new Set()
const write = (dir, name, text) => {
  checkText(name, text)
  writeFileSync(join(dir, name), text.endsWith('\n') ? text : `${text}\n`)
  written.add(name)
}

const slugs = new Set()
for (const a of suppliers) {
  if (a.m.id.startsWith('printer-')) throw new Error(`supplier id "${a.m.id}" would clash with the printer draft names`)
  write(DRAFTS, `${a.m.id}.md`, supplierDraft(a))
}
for (const b of brands) {
  if (!b.slug || slugs.has(b.slug)) throw new Error(`printer brand "${b.brand}" has no usable or unique file name`)
  slugs.add(b.slug)
  write(DRAFTS, `printer-${b.slug}.md`, brandDraft(b))
}
const draftCount = written.size
write(OUT, 'vendors.md', vendorsPage(suppliers, brands))

const stale = readdirSync(DRAFTS).filter((f) => f.endsWith('.md') && !written.has(f))

// Sender details. The repository is public, so the sender's own name and addresses are kept
// out of it: they are read from outreach.local.json (not committed) and the filled-in copies
// go to outreach-local/ (not committed either). Fields left out stay as [placeholders].
const SENDER_FILE = join(ROOT, 'outreach.local.json')
const LOCAL = join(ROOT, 'outreach-local', 'drafts')
let localNote = 'No outreach.local.json, so no filled-in copies were written (see docs/outreach/README.md).'
if (existsSync(SENDER_FILE)) {
  const sender = JSON.parse(readFileSync(SENDER_FILE, 'utf8'))
  const fields = [['[Your name]', sender.name], ['[Your role]', sender.role], ['[Reply-to address]', sender.replyTo], ['[Postal address]', sender.postalAddress]]
  const fill = (text) => fields.reduce((t, [mark, value]) => (typeof value === 'string' && value.trim() ? t.split(mark).join(value.trim()) : t), text)
  mkdirSync(LOCAL, { recursive: true })
  // Who to write to, in order, kept beside the sender details and out of the repository.
  const CONTACTS_FILE = join(ROOT, 'outreach-local', 'contacts.json')
  const contacts = existsSync(CONTACTS_FILE) ? JSON.parse(readFileSync(CONTACTS_FILE, 'utf8')) : {}
  const withContacts = (text) =>
    text.replace(/<!--contacts:([a-z0-9-]+)-->[^|]*/, (all, id) => {
      const list = contacts[id]
      if (!list?.length) return all.replace(/<!--.*?-->/, '')
      return list.map((c, i) => `${i + 1}. ${cell([c.name, c.role].filter(Boolean).join(', '))}: ${cell(c.email ?? c.route ?? 'no published address')}`).join('<br>') + ' '
    })
  let n = 0
  for (const f of readdirSync(DRAFTS).filter((x) => x.endsWith('.md') && written.has(x))) {
    const text = withContacts(fill(readFileSync(join(DRAFTS, f), 'utf8'))).replace('Do not edit by hand: change the record or the script and run `npm run outreach`.', 'A local copy with the sender filled in. It is not committed. Run `npm run outreach` to refresh it.')
    const body = /```text\n([\s\S]*?)```/.exec(text)?.[1] ?? ''
    if (f.startsWith('printer-') && words(body) > MAX_BODY_WORDS + 6) throw new Error(`${f}: the filled-in message is ${words(body)} words; shorten the sender details`)
    writeFileSync(join(LOCAL, f), text)
    n++
  }
  const left = fields.filter(([, v]) => !(typeof v === 'string' && v.trim())).map(([mark]) => mark)
  localNote = `Wrote ${n} filled-in drafts to outreach-local/drafts/ (not committed).${left.length ? ` Still to fill in by hand: ${left.join(', ')}.` : ''}`
}

console.log(`Wrote docs/outreach/vendors.md (${suppliers.length} suppliers, ${brands.length} printer brands).`)
console.log(`Wrote ${draftCount} drafts to docs/outreach/drafts/ (${suppliers.length} suppliers, ${brands.length} printer brands).`)
for (const w of [1, 2, 4]) console.log(`  Wave ${w}: ${suppliers.filter((a) => a.wave === w).length} suppliers (${WAVE_NOTE[w]}).`)
console.log(`  Wave 3: ${brands.length} printer brands.`)
console.log(refreshQuestionnaire() + '.')
if (stale.length) console.log(`Left alone, no longer generated (delete by hand if unwanted): ${stale.join(', ')}`)
for (const w of styleWarnings) console.log(`Style warning, ${w}`)
console.log(localNote)
console.log('Nothing was sent.')
