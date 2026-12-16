// Dataset integrity. Every record must be complete, sourced and internally consistent, because
// the interface shows these values to people making purchasing and security decisions.
import { describe, expect, it } from 'vitest'
import { features, glossary, guidance, layoutRules, manufacturers, presets, pricing, printers, techs } from '../src/lib/data'
import type { Money, Source } from '../src/lib/model/types'

const ROUTE_CLASSES = ['desktop-dtc', 'desktop-retransfer', 'desktop-inkjet', 'desktop-laser', 'bureau', 'commercial', 'high-security']
const PRINTER_FLAGS = ['uv-panel', 'lamination', 'holo-overlay', 'custom-holo-overlay', 'tactile-impression', 'laser-engraving', 'dpi-600', 'over-the-edge', 'dual-sided', 'k-resin', 'mag-encoder', 'contact-encoder', 'contactless-encoder', 'colour-shift-ribbon']
const MATERIALS = ['pvc', 'composite', 'petg', 'polycarbonate', 'teslin', 'eco']
const THREATS = ['counterfeit', 'alteration', 'photo-swap', 'copying', 'blank-theft', 'impostor', 'delamination']
const BASES = ['published', 'derived', 'estimate']
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

const problems: string[] = []
const bad = (where: string, what: string) => problems.push(`${where}: ${what}`)

function sources(where: string, list: Source[] | undefined, min = 1) {
  if (!Array.isArray(list) || list.length < min) return bad(where, `needs at least ${min} source(s)`)
  for (const s of list) {
    if (!s.title || typeof s.title !== 'string') bad(where, 'source without title')
    if (!/^https?:\/\/\S+$/.test(s.url ?? '')) bad(where, `bad source url "${s.url}"`)
    if (!DATE.test(s.retrieved ?? '')) bad(where, `bad retrieved date "${s.retrieved}"`)
  }
}

function money(where: string, m: Money | undefined) {
  if (m === undefined) return
  if (typeof m.low !== 'number' || typeof m.high !== 'number' || m.low < 0 || m.high < m.low) bad(where, `bad money range ${JSON.stringify(m)}`)
  if (!BASES.includes(m.basis)) bad(where, `bad basis "${m.basis}"`)
}

function unique(where: string, ids: string[]) {
  const seen = new Set<string>()
  for (const id of ids) {
    if (!ID.test(id)) bad(where, `id "${id}" is not kebab-case`)
    if (seen.has(id)) bad(where, `duplicate id "${id}"`)
    seen.add(id)
  }
}

const text = (where: string, field: string, v: unknown, min = 20, max = 2000) => {
  if (typeof v !== 'string' || v.trim().length < min) bad(where, `${field} is missing or too short`)
  else if (v.length > max) bad(where, `${field} is longer than ${max} characters`)
  else if (/[—]/.test(v)) bad(where, `${field} contains an em dash; rephrase`)
}

const subset = (where: string, field: string, list: unknown, allowed: string[]) => {
  if (!Array.isArray(list)) return bad(where, `${field} must be an array`)
  for (const v of list) if (!allowed.includes(v as string)) bad(where, `${field} has unknown value "${v}"`)
}

describe('datasets', () => {
  it('are complete and consistent', () => {
    const techIds = techs.map((t) => t.id)
    const featureIds = features.map((f) => f.id)

    unique('guidance', guidance.map((g) => g.id))
    for (const g of guidance) {
      const w = `guidance ${g.id}`
      text(w, 'title', g.title, 3, 80)
      text(w, 'text', g.text, 40, 520)
      if (!['routine', 'face', 'tools', 'tamper', 'failed', 'secrets', 'visitor', 'contractor', 'hologram', 'shell'].includes(g.group)) bad(w, `group "${g.group}"`)
      sources(w, g.sources)
    }

    unique('credential-techs', techIds)
    for (const t of techs) {
      const w = `tech ${t.id}`
      text(w, 'name', t.name, 2, 80)
      text(w, 'summary', t.summary, 40, 420)
      text(w, 'detail', t.detail, 40)
      text(w, 'keyModel', t.keyModel, 3, 300)
      if (!['125kHz', '13.56MHz', 'UHF', 'mobile', 'contact', 'magstripe', 'none'].includes(t.band)) bad(w, `band "${t.band}"`)
      if (!['active', 'legacy', 'end-of-life'].includes(t.status)) bad(w, `status "${t.status}"`)
      if (!['avoid', 'conditional', 'recommended'].includes(t.verdict)) bad(w, `verdict "${t.verdict}"`)
      if (![0, 1, 2, 3, 4, 5].includes(t.strength)) bad(w, `strength "${t.strength}"`)
      if (t.verdict === 'recommended' && t.strength < 4) bad(w, 'recommended but strength below 4')
      if (t.verdict === 'avoid' && t.strength > 2) bad(w, 'avoid but strength above 2')
      if (!Array.isArray(t.knownIssues)) bad(w, 'knownIssues must be an array')
      for (const k of t.knownIssues ?? []) {
        text(w, 'knownIssues.summary', k.summary, 15, 500)
        if (k.sourceIndex !== undefined && !t.sources?.[k.sourceIndex]) bad(w, `knownIssues.sourceIndex ${k.sourceIndex} out of range`)
      }
      for (const u of t.upgradeTo ?? []) if (!techIds.includes(u)) bad(w, `upgradeTo unknown tech "${u}"`)
      if (t.verdict !== 'recommended' && t.band !== 'none' && !(t.upgradeTo ?? []).length) bad(w, 'needs upgradeTo')
      money(w, t.cardPrice?.q100)
      money(w, t.cardPrice?.q1000)
      if (!t.physical || !['good', 'visible-artifacts', 'no'].includes(t.physical.dtcPrintable)) bad(w, 'physical.dtcPrintable')
      text(w, 'physical.slotPunch', t.physical?.slotPunch, 10, 400)
      sources(w, t.sources)
    }

    unique('security-features', featureIds)
    for (const f of features) {
      const w = `feature ${f.id}`
      text(w, 'name', f.name, 3, 70)
      text(w, 'summary', f.summary, 40, 380)
      text(w, 'detail', f.detail, 40)
      text(w, 'howToCheck', f.howToCheck, 15, 320)
      if (![1, 2, 3].includes(f.level)) bad(w, `level "${f.level}"`)
      if (!['print', 'ink', 'ovd', 'laser', 'substrate', 'personalisation', 'data'].includes(f.category)) bad(w, `category "${f.category}"`)
      if (!['drawn', 'brief', 'stock', 'hardware'].includes(f.origin)) bad(w, `origin "${f.origin}"`)
      if (!['low', 'medium', 'high'].includes(f.resistance)) bad(w, `resistance "${f.resistance}"`)
      subset(w, 'threats', f.threats, THREATS)
      if (!f.threats?.length) bad(w, 'needs at least one threat')
      subset(w, 'routes', f.routes, ROUTE_CLASSES)
      if (!f.routes?.length) bad(w, 'needs at least one route')
      subset(w, 'needsPrinterFlags', f.needsPrinterFlags, PRINTER_FLAGS)
      subset(w, 'materials', f.materials, MATERIALS)
      if (!Array.isArray(f.aka)) bad(w, 'aka must be an array')
      for (const c of f.conflicts ?? []) if (!featureIds.includes(c)) bad(w, `conflicts unknown feature "${c}"`)
      money(w, f.cost?.setup)
      money(w, f.cost?.perCard)
      if (!f.cost) bad(w, 'cost object missing')
      else if (!f.cost.setup && !f.cost.perCard && !f.cost.note) bad(w, 'cost needs a note when no price is given')
      if (typeof f.minQuantity !== 'number' || f.minQuantity < 1) bad(w, 'minQuantity')
      if (f.generator && !['guilloche', 'microtext', 'uv', 'ghost', 'rainbow', 'pattern', 'hologram', 'barcode', 'repeat', 'mark'].includes(f.generator)) bad(w, `generator "${f.generator}"`)
      if (f.generator && f.generator !== 'hologram' && f.origin !== 'drawn') bad(w, 'has a generator, so origin should be "drawn"')
      sources(w, f.sources)
    }

    unique('printers', printers.map((p) => p.id))
    for (const p of printers) {
      const w = `printer ${p.id}`
      text(w, 'brand', p.brand, 2, 40)
      text(w, 'model', p.model, 1, 60)
      if (!['desktop-dtc', 'desktop-retransfer', 'desktop-inkjet', 'desktop-laser'].includes(p.cls)) bad(w, `cls "${p.cls}"`)
      if (!['current', 'discontinued'].includes(p.status)) bad(w, `status "${p.status}"`)
      if (![300, 400, 600, 1200].includes(p.dpi)) bad(w, `dpi ${p.dpi}`)
      if (p.marginMm !== undefined && (typeof p.marginMm !== 'number' || p.marginMm < 0 || p.marginMm > 5)) bad(w, 'marginMm')
      if (p.marginMm === undefined && !/margin not published/i.test(p.notes ?? '')) bad(w, 'a missing marginMm needs "margin not published" in the notes')
      if (/assum/i.test(p.notes ?? '') && /\bmm\b/.test((p.notes ?? '').match(/[^.]*assum[^.]*/i)?.[0] ?? '')) bad(w, 'notes record an assumed measurement; leave the field out')
      subset(w, 'flags', p.flags, PRINTER_FLAGS)
      subset(w, 'optionalFlags', p.optionalFlags, PRINTER_FLAGS)
      for (const fl of p.optionalFlags ?? []) if (p.flags?.includes(fl)) bad(w, `flag "${fl}" is both standard and optional`)
      if (p.cls === 'desktop-retransfer' && !p.flags?.includes('over-the-edge')) bad(w, 'retransfer printer should have over-the-edge')
      subset(w, 'materials', p.materials, MATERIALS)
      money(w, p.price)
      money(w, p.costPerCard)
      sources(w, p.sources)
    }

    unique('manufacturers', manufacturers.map((m) => m.id))
    for (const m of manufacturers) {
      const w = `manufacturer ${m.id}`
      text(w, 'name', m.name, 2, 80)
      text(w, 'summary', m.summary, 30, 400)
      text(w, 'country', m.country, 2, 60)
      if (!/^https?:\/\//.test(m.url ?? '')) bad(w, 'url')
      if (!['bureau', 'commercial', 'high-security'].includes(m.cls)) bad(w, `cls "${m.cls}"`)
      if (!['north-america', 'europe', 'uk', 'asia-pacific', 'latin-america', 'middle-east-africa', 'global', 'unknown'].includes(m.region)) bad(w, `region "${m.region}"`)
      if ((m.region === 'unknown') !== (m.country === 'Not stated')) bad(w, 'region "unknown" and country "Not stated" go together')
      if (m.materials?.length === 1 && m.materials[0] === 'eco') bad(w, 'materials lists only "eco"; leave it empty unless ordinary card bodies are ruled out')
      for (const x of m.mentions ?? []) if (typeof x !== 'string' || x.length < 3 || x.length > 60) bad(w, `mentions "${x}"`)
      if (m.leadTimeUnit !== undefined && (!m.leadTimeDays || !['working', 'calendar'].includes(m.leadTimeUnit))) bad(w, `leadTimeUnit "${m.leadTimeUnit}"`)
      if (m.leadTimeDays && !(m.leadTimeDays.length === 2 && m.leadTimeDays[0] > 0 && m.leadTimeDays[0] <= m.leadTimeDays[1])) bad(w, 'leadTimeDays')
      for (const t of m.techs ?? []) if (techIds.length && !techIds.includes(t)) bad(w, `unknown tech "${t}"`)
      for (const f of m.features ?? []) if (featureIds.length && !featureIds.includes(f)) bad(w, `unknown feature "${f}"`)
      subset(w, 'materials', m.materials, MATERIALS)
      if (typeof m.featuresComplete !== 'boolean') bad(w, 'featuresComplete')
      const a = m.artwork
      if (!a || typeof a.published !== 'boolean' || !Array.isArray(a.formats)) bad(w, 'artwork')
      else {
        if (a.colourMode !== undefined && !['CMYK', 'RGB', 'either'].includes(a.colourMode)) bad(w, `artwork.colourMode "${a.colourMode}"`)
        if (a.colourMode === 'either' && !/RGB/.test(a.notes ?? '')) bad(w, 'colourMode "either" needs notes saying both are accepted; leave it out when not stated')
        if (a.published && !a.specUrl && !a.templateUrl) bad(w, 'published artwork spec needs specUrl or templateUrl')
        if (a.bleedMm !== undefined && (a.bleedMm < 0 || a.bleedMm > 8)) bad(w, `artwork.bleedMm ${a.bleedMm}`)
      }
      sources(w, m.sources)
    }

    for (const r of layoutRules) {
      const w = `rule ${r.id}`
      text(w, 'message', r.message, 10, 300)
      text(w, 'rationale', r.rationale, 30, 600)
      sources(w, r.sources)
    }

    const terms = new Set<string>()
    for (const g of glossary) {
      const w = `glossary ${g.term}`
      text(w, 'definition', g.definition, 30, 420)
      const key = g.term.toLowerCase()
      if (terms.has(key)) bad(w, 'duplicate term')
      terms.add(key)
    }

    for (const cls of ROUTE_CLASSES) {
      const b = pricing.base[cls as keyof typeof pricing.base]
      if (!b || !Array.isArray(b.points)) bad(`pricing ${cls}`, 'missing base entry')
      // An empty list is allowed (quote only), but the note must then say why.
      else if (!b.points.length && (b.note ?? '').length < 30) bad(`pricing ${cls}`, 'no price points and no explanation')
    }

    for (const cls of ROUTE_CLASSES) {
      const b = pricing.base[cls as keyof typeof pricing.base]
      if (!b) continue
      for (const pt of b.points) if (pt.low < 0 || pt.high < pt.low || pt.q < 1) bad(`pricing ${cls}`, `bad point ${JSON.stringify(pt)}`)
      // A priced class must say where the numbers came from.
      if (b.points.some((pt) => pt.high > 0)) sources(`pricing ${cls}`, b.sources)
      if (/placeholder/i.test(b.note ?? '')) bad(`pricing ${cls}`, 'still a placeholder')
    }

    money('pricing blankCard', pricing.blankCard)
    money('pricing personalisation', pricing.personalisation)
    for (const [cls, m] of Object.entries(pricing.printerHardware)) money(`pricing hardware ${cls}`, m)
    if (pricing.blankCard || pricing.personalisation || Object.keys(pricing.printerHardware).length) sources('pricing', pricing.sources)

    const presetFeatureIds = new Set(features.map((f) => f.id))
    for (const p of presets) {
      const w = `preset ${p.id}`
      if (!ID.test(p.id)) bad(w, 'id')
      text(w, 'description', p.description, 40, 420)
      for (const id of p.features) if (!presetFeatureIds.has(id)) bad(w, `unknown feature "${id}"`)
      if (p.material && !MATERIALS.includes(p.material)) bad(w, `material "${p.material}"`)
      // Everything in a set must be makeable together on at least one production class.
      const common = ROUTE_CLASSES.filter((c) => p.features.every((id) => features.find((f) => f.id === id)?.routes.includes(c as never)))
      if (!common.length && !p.features.some((id) => features.find((f) => f.id === id)?.routes.includes('desktop-dtc'))) bad(w, 'no production class can make every feature in this set')
    }

    expect(problems, problems.join('\n')).toEqual([])
  })
})
