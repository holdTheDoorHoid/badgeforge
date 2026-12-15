// Application state: the design being edited plus everything derived from it (issues, rating,
// price, compatible routes). One instance, imported wherever it is needed.

import { feature as featureById } from './data'
import { lint } from './engine/lint'
import { estimate } from './engine/pricing'
import { allFits, currentFit, DEFAULT_ONSITE, featureAvailabilityIn, onsiteRoute, routeSpec, twoStage } from './engine/routes'
import { rate } from './engine/security'
import { applyBrand, DEFAULT_BRAND, tintElement } from './model/brand'
import { repairAssets } from './model/assets'
import { defaultDesign, defaultHoloArt, featureElements, fromTemplate, newId, reorient, template as templateById } from './model/templates'
import type { Asset, BadgeKind, BrandKit, CardSpec, Design, Element, PersonRecord, Route, SideId } from './model/types'
import type { PhotoSource } from './render/elements'
import { CUSTOM, FALLBACK, FontSet, FONTS, isCustomFont, type FontKey } from './render/fonts'
import { FONT_URLS } from './render/fonts.browser'
import { FontFileError, pickWeights, readFontFile, type FontFileInfo } from './render/fontfile'
import { forgetFont, storedFonts, storeFont, type StoredFont } from './fontstore'
import { fontsUsed } from './render/elements'

export type StepId = 'start' | 'technology' | 'features' | 'layout' | 'people' | 'review' | 'export'

export const STEPS: { id: StepId; label: string; hint: string }[] = [
  { id: 'start', label: 'Start', hint: 'How the cards will be made' },
  { id: 'technology', label: 'Technology', hint: 'What opens the door' },
  { id: 'features', label: 'Security features', hint: 'What makes it hard to fake' },
  { id: 'layout', label: 'Layout', hint: 'Design the front and back' },
  { id: 'people', label: 'People', hint: 'Names and photos' },
  { id: 'review', label: 'Review', hint: 'Checks, rating and cost' },
  { id: 'export', label: 'Export', hint: 'Files for print or manufacture' },
]

// Storage layout: a small index of the designs kept in this browser, one entry per design, plus
// the brand kit last used (so a second design starts in the same colours) and preferences.
const LEGACY_KEY = 'badgeforge.design.v1'
const LIBRARY_KEY = 'badgeforge.library.v1'
const DESIGN_KEY = (id: string) => `badgeforge.design.${id}`
const BRAND_KEY = 'badgeforge.brand.v1'
const PREFS_KEY = 'badgeforge.prefs.v1'

export type Theme = 'auto' | 'light' | 'dark'

export interface LibraryEntry {
  id: string
  name: string
  kind: BadgeKind
  /** ISO time of the last change. */
  updated: string
}

interface Library {
  current: string
  items: LibraryEntry[]
}

const valid = (d: Design | null | undefined): d is Design => !!d && d.schema === 1 && !!d.sides?.front && !!d.card

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** A stored design by id, or null if it is missing or unreadable. */
export function storedDesign(id: string): Design | null {
  const d = read<Design>(DESIGN_KEY(id))
  return valid(d) ? d : null
}

function loadLibrary(): { library: Library; design: Design } {
  const lib = read<Library>(LIBRARY_KEY)
  if (lib?.items?.length) {
    const items = lib.items.filter((i) => storedDesign(i.id))
    const current = items.find((i) => i.id === lib.current) ?? items[0]
    if (current) return { library: { current: current.id, items }, design: storedDesign(current.id)! }
  }
  // First visit, or a design saved by the first version of the tool.
  const legacy = read<Design>(LEGACY_KEY)
  const design = valid(legacy) ? legacy : defaultDesign()
  const id = newId()
  return { library: { current: id, items: [{ id, name: design.name, kind: design.kind ?? 'staff', updated: new Date().toISOString() }] }, design }
}

function loadPrefs(): { explain: boolean; step: StepId; visited: StepId[]; theme: Theme } {
  try {
    return { explain: true, step: 'start', visited: ['start'], theme: 'auto', ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return { explain: true, step: 'start', visited: ['start'], theme: 'auto' }
  }
}

const initial = loadLibrary()

class App {
  design = $state<Design>(initial.design)
  /** Designs kept in this browser. The one being edited is `designId`. */
  library = $state<LibraryEntry[]>(initial.library.items)
  designId = $state(initial.library.current)
  theme = $state<Theme>('auto')
  /** Viewing angle for hologram previews, 0 to 1. */
  tilt = $state(0.25)
  /** Which production stage the editor shows, for cards made in two stages. */
  part = $state<'all' | 'shell' | 'onsite'>('all')
  step = $state<StepId>('start')
  visited = $state<StepId[]>(['start'])
  /** Explanations shown inline for newcomers; experts can switch them off. */
  explain = $state(true)
  side = $state<SideId>('front')
  selected = $state<string | null>(null)
  view = $state<'normal' | 'uv' | 'technical'>('normal')

  private fontSet = new FontSet()
  /** Goes up each time font files arrive, so everything drawn with `fonts` is drawn again. */
  private fontsTick = $state(0)
  get fonts(): FontSet {
    void this.fontsTick
    return this.fontSet
  }
  fontsReady = $state(false)
  /** Fonts the user has uploaded. The files stay in this browser. */
  customFonts = $state<{ id: string; family: string; weights: (400 | 600 | 700)[]; styles: string[]; restricted: boolean }[]>([])
  private fontJobs = new Map<string, Promise<void>>()

  /** People for batch printing. Kept in memory only; never saved with the design. */
  people = $state<PersonRecord[]>([])
  photos = $state<Record<string, PhotoSource>>({})

  saveError = $state<string | null>(null)
  /** Who puts names and photos on cards a supplier makes. */
  setPersonalise(who: 'supplier' | 'onsite') {
    this.design.personalise = who
    if (who === 'onsite' && !this.design.onsite) this.design.onsite = { ...DEFAULT_ONSITE }
    if (who !== 'onsite') this.part = 'all'
    this.commit()
  }

  /** The desktop printer that adds names and photos on site. */
  setOnsite(route: Route) {
    this.design.onsite = route
    this.commit()
  }

  /** People and photos of the designs not on screen, so switching designs does not lose them. In memory only. */
  private shelved = new Map<string, { people: PersonRecord[]; photos: Record<string, PhotoSource> }>()
  /** The last printer and the last supplier chosen, so changing your mind and back does not forget them. */
  private lastRoute: { desktop?: Route; supplier?: Route } = {}
  routeFor(kind: 'desktop' | 'supplier'): Route | undefined {
    return this.lastRoute[kind]
  }

  private undoStack: string[] = []
  private redoStack: string[] = []
  canUndo = $state(false)
  canRedo = $state(false)
  private lastSnapshot = ''

  spec = $derived(routeSpec(this.design.route))
  /** True when a supplier makes the cards and names are added on site. */
  twoStage = $derived(twoStage(this.design))
  siteSpec = $derived(routeSpec(onsiteRoute(this.design)))
  rating = $derived(rate(this.design))
  price = $derived(estimate(this.design))
  fits = $derived(allFits(this.design))
  fit = $derived(currentFit(this.design))
  issues = $derived(this.fontsReady ? lint(this.design, this.fonts) : [])

  constructor() {
    const prefs = loadPrefs()
    this.explain = prefs.explain
    this.step = prefs.step
    this.visited = prefs.visited
    this.theme = prefs.theme
    this.applyTheme()
    repairAssets(this.design)
    this.lastSnapshot = JSON.stringify(this.design)
    this.persist(this.lastSnapshot)
  }

  setTheme(t: Theme) {
    this.theme = t
    this.applyTheme()
    this.savePrefs()
  }

  private applyTheme() {
    if (typeof document === 'undefined') return
    if (this.theme === 'auto') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = this.theme
  }

  /** At start: the fallback face, whatever the open design uses, and the user's own fonts. */
  async loadFonts() {
    await this.loadCustomFonts()
    await this.ensureFonts([FALLBACK, 'atkinson', 'plex-mono', ...fontsUsed(this.design)])
    this.fontsReady = this.fontSet.size > 0
  }

  /**
   * Fetch the files of these typefaces if they are not loaded yet. Bundled faces are fetched the
   * first time something uses them, not all at once: there are several hundred files.
   */
  async ensureFonts(ids: Iterable<string>) {
    const jobs: Promise<void>[] = []
    for (const id of new Set(ids)) {
      if (isCustomFont(id) || !FONTS.some((f) => f.id === id)) continue
      let job = this.fontJobs.get(id)
      if (!job) {
        job = this.fetchFace(id)
        this.fontJobs.set(id, job)
      }
      jobs.push(job)
    }
    await Promise.all(jobs)
  }

  private async fetchFace(id: string) {
    const keys = ([400, 600, 700] as const).map((w) => `${id}-${w}` as FontKey).filter((k) => FONT_URLS[k])
    // Files of one weight must be added in order (Latin first), so fetch them all, then add.
    const loaded = await Promise.all(
      keys.map(async (key) => {
        const bufs = await Promise.all(
          FONT_URLS[key].map(async (url) => {
            try {
              const res = await fetch(url)
              return res.ok ? await res.arrayBuffer() : null
            } catch {
              return null
            }
          }),
        )
        return [key, bufs] as const
      }),
    )
    let got = false
    for (const [key, bufs] of loaded) {
      // Without its Latin file a weight is useless; leave it out and let the nearest weight stand in.
      if (!bufs[0]) continue
      for (const b of bufs) if (b) this.fontSet.add(key, b)
      got = true
    }
    if (got) this.fontsTick++
    // A failed fetch (offline, say) may be tried again later.
    else this.fontJobs.delete(id)
  }

  private useStored(f: StoredFont) {
    this.fontSet.removeFace(f.id)
    for (const file of f.files) this.fontSet.add(`${f.id}-${file.slot}` as FontKey, file.data.slice(0))
    const entry = { id: f.id, family: f.family, weights: f.files.map((x) => x.slot).sort(), styles: f.files.map((x) => x.styleName), restricted: f.restricted }
    const at = this.customFonts.findIndex((c) => c.id === f.id)
    if (at >= 0) this.customFonts[at] = entry
    else this.customFonts.push(entry)
    this.customFonts.sort((a, b) => a.family.localeCompare(b.family))
  }

  private async loadCustomFonts() {
    for (const f of await storedFonts()) {
      try {
        this.useStored(f)
      } catch {
        // A stored file that no longer reads is skipped; the design checks say the font is missing.
      }
    }
    this.fontsTick++
  }

  /**
   * Take font files the user chose. Files are grouped by the family name inside them; a family
   * already here gains or replaces weights. Returns what was added and what was turned away.
   */
  async addFontFiles(files: File[]): Promise<{ added: { id: string; family: string; weights: (400 | 600 | 700)[] }[]; notes: string[] }> {
    const notes: string[] = []
    const read: { info: FontFileInfo; data: ArrayBuffer; fileName: string }[] = []
    for (const file of files) {
      try {
        const data = await file.arrayBuffer()
        read.push({ info: readFontFile(data, `“${file.name}”`), data, fileName: file.name })
      } catch (e) {
        notes.push(e instanceof FontFileError ? e.message : `“${file.name}” could not be read.`)
      }
    }
    const added: { id: string; family: string; weights: (400 | 600 | 700)[] }[] = []
    const existing = await storedFonts()
    for (const id of new Set(read.map((r) => r.info.id))) {
      const mine = read.filter((r) => r.info.id === id)
      const family = mine[0].info.family
      const picked = pickWeights(mine)
      const unused = mine.filter((m) => !Object.values(picked).includes(m))
      if (unused.length) notes.push(`Not used from ${family}: ${unused.map((u) => u.info.styleName).join(', ')}. The tool has three weights (regular, semibold, bold) and no italics.`)
      if (mine.some((m) => !m.info.latin)) notes.push(`${family} lacks some ordinary letters or digits. It may be a symbol font; missing letters are drawn in Inter.`)
      if (mine.some((m) => m.info.variable)) notes.push(`${family} is a variable font. Only its default weight is used; upload separate files for bold if you have them.`)
      const before = existing.find((f) => f.id === id)
      const merged = new Map<number, StoredFont['files'][number]>((before?.files ?? []).map((f) => [f.slot, f]))
      for (const slot of [400, 600, 700] as const) {
        const p = picked[slot]
        if (p) merged.set(slot, { slot, styleName: p.info.styleName, fileName: p.fileName, data: p.data })
      }
      const stored: StoredFont = {
        id,
        family,
        files: [...merged.values()].sort((a, b) => a.slot - b.slot),
        restricted: mine.some((m) => m.info.restricted) || !!before?.restricted,
        added: new Date().toISOString().slice(0, 10),
      }
      try {
        await storeFont(stored)
      } catch {
        notes.push(`${family} is in use now, but this browser would not keep it. You will have to upload it again next time.`)
      }
      this.useStored(stored)
      added.push({ id, family, weights: stored.files.map((f) => f.slot) })
    }
    if (added.length) this.fontsTick++
    return { added, notes }
  }

  /** Remove an uploaded font from this browser. Text set in it is then drawn in the fallback face and flagged. */
  async removeFont(id: string) {
    if (!id.startsWith(CUSTOM)) return
    await forgetFont(id).catch(() => undefined)
    this.fontSet.removeFace(id)
    this.customFonts = this.customFonts.filter((f) => f.id !== id)
    this.fontsTick++
  }

  go(step: StepId) {
    this.step = step
    if (!this.visited.includes(step)) this.visited.push(step)
    this.savePrefs()
    document.getElementById('main')?.focus()
    window.scrollTo({ top: 0 })
  }

  next() {
    const i = STEPS.findIndex((s) => s.id === this.step)
    if (i < STEPS.length - 1) this.go(STEPS[i + 1].id)
  }

  prev() {
    const i = STEPS.findIndex((s) => s.id === this.step)
    if (i > 0) this.go(STEPS[i - 1].id)
  }

  savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ explain: this.explain, step: this.step, visited: this.visited, theme: this.theme }))
    } catch {
      /* storage unavailable: preferences simply do not persist */
    }
  }

  /**
   * Record the current design as an undo point and save it in this browser. Called after each
   * completed change (not on every mouse move during a drag).
   */
  commit() {
    const snap = JSON.stringify(this.design)
    if (snap === this.lastSnapshot) return
    this.undoStack.push(this.lastSnapshot)
    if (this.undoStack.length > 100) this.undoStack.shift()
    this.redoStack = []
    this.lastSnapshot = snap
    this.canUndo = true
    this.canRedo = false
    this.persist(snap)
  }

  private persist(snap: string) {
    const entry = this.library.find((e) => e.id === this.designId)
    if (entry) {
      entry.name = this.design.name
      entry.kind = this.design.kind ?? 'staff'
      entry.updated = new Date().toISOString()
    }
    try {
      localStorage.setItem(DESIGN_KEY(this.designId), snap)
      localStorage.setItem(LIBRARY_KEY, JSON.stringify({ current: this.designId, items: this.library }))
      this.saveError = null
    } catch {
      this.saveError = 'This design is too large to keep in browser storage (usually because of big images). Use Save to file so you do not lose it.'
    }
  }

  undo() {
    const prev = this.undoStack.pop()
    if (prev === undefined) return
    this.redoStack.push(this.lastSnapshot)
    this.restore(prev)
  }

  redo() {
    const next = this.redoStack.pop()
    if (next === undefined) return
    this.undoStack.push(this.lastSnapshot)
    this.restore(next)
  }

  private restore(snap: string) {
    this.design = JSON.parse(snap)
    this.lastSnapshot = snap
    this.canUndo = this.undoStack.length > 0
    this.canRedo = this.redoStack.length > 0
    if (this.selected && !this.find(this.selected)) this.selected = null
    this.persist(snap)
  }

  replaceDesign(d: Design) {
    this.design = d
    this.selected = null
    this.commit()
  }

  // --- Designs kept in this browser ------------------------------------------------------------

  /** Make `d` the design being edited, as a new entry in the library. */
  private open(d: Design, id: string, startAt: StepId | null = 'start') {
    // Keep the list of people and their photos with the design they were loaded for.
    if (this.designId !== id && (this.people.length || Object.keys(this.photos).length)) this.shelved.set(this.designId, { people: this.people, photos: this.photos })
    repairAssets(d)
    this.design = d
    this.designId = id
    this.selected = null
    this.side = 'front'
    this.view = 'normal'
    const kept = this.shelved.get(id)
    this.shelved.delete(id)
    this.people = kept?.people ?? []
    this.photos = kept?.photos ?? {}
    this.undoStack = []
    this.redoStack = []
    this.canUndo = false
    this.canRedo = false
    this.lastSnapshot = JSON.stringify(d)
    this.persist(this.lastSnapshot)
    if (startAt) {
      this.visited = [startAt]
      this.go(startAt)
    }
  }

  /** A unique name: "Visitor pass", then "Visitor pass 2", and so on. */
  private freeName(name: string): string {
    const taken = new Set(this.library.map((e) => e.name))
    if (!taken.has(name)) return name
    const stem = name.replace(/ \d+$/, '')
    for (let n = 2; ; n++) if (!taken.has(`${stem} ${n}`)) return `${stem} ${n}`
  }

  private add(d: Design, startAt: StepId | null = 'start') {
    const id = newId()
    d.name = this.freeName(d.name)
    this.library.push({ id, name: d.name, kind: d.kind ?? 'staff', updated: new Date().toISOString() })
    this.open(d, id, startAt)
  }

  /** The brand kit to start a new design with: this design's, else the last one used. */
  get brandForNew(): { brand: BrandKit; logo?: Asset } {
    const b = this.design.brand
    if (b) return { brand: $state.snapshot(b) as BrandKit, logo: b.logo ? ($state.snapshot(this.design.assets[b.logo]) as Asset | undefined) : undefined }
    return read<{ brand: BrandKit; logo?: Asset }>(BRAND_KEY) ?? { brand: DEFAULT_BRAND }
  }

  /** Start another design from a template, keeping the brand kit. The current design stays in the library. */
  newDesign(templateId = 'classic', orientation?: CardSpec['orientation']) {
    const { brand, logo } = this.brandForNew
    const d = fromTemplate(templateId, { ...brand, logo: logo ? logo.id : undefined }, orientation)
    if (logo) d.assets[logo.id] = logo
    // Carry the practical choices across: a visitor pass is usually printed on the same printer.
    d.route = $state.snapshot(this.design.route) as Route
    d.ownsPrinter = this.design.ownsPrinter
    d.quantity = this.design.quantity
    // A visitor or temporary pass is printed where it is handed out, whoever makes the staff card.
    if ((d.kind === 'visitor' || d.kind === 'temporary') && !routeSpec(d.route).desktop && d.route.kind !== 'undecided') d.route = this.lastRoute.desktop ?? (this.design.onsite ? ($state.snapshot(this.design.onsite) as Route) : { kind: 'generic', cls: 'desktop-dtc' })
    d.features = d.features.filter((fid) => this.canMake(d, fid))
    this.add(d)
  }

  /** Open a design that came from a file, as a new entry. */
  importDesign(d: Design) {
    this.add(d, null)
  }

  duplicateDesign() {
    const d = $state.snapshot(this.design) as Design
    d.name = `${d.name} copy`
    this.add(d, null)
  }

  switchTo(id: string) {
    if (id === this.designId) return
    const d = storedDesign(id)
    if (!d) {
      this.library = this.library.filter((e) => e.id !== id)
      return
    }
    this.open(d, id, null)
    this.visited = [...new Set<StepId>(['start', this.step])]
  }

  /** Remove a design from this browser. The last one is replaced by a fresh staff badge. */
  deleteDesign(id: string) {
    try {
      localStorage.removeItem(DESIGN_KEY(id))
    } catch {
      /* nothing to remove */
    }
    this.library = this.library.filter((e) => e.id !== id)
    this.shelved.delete(id)
    if (id !== this.designId) {
      this.persist(this.lastSnapshot)
      return
    }
    const next = this.library.map((e) => ({ e, d: storedDesign(e.id) })).find((x) => x.d)
    if (next) this.open(next.d!, next.e.id, null)
    else {
      const { brand, logo } = read<{ brand: BrandKit; logo?: Asset }>(BRAND_KEY) ?? { brand: DEFAULT_BRAND }
      const d = fromTemplate('classic', { ...brand, logo: logo?.id })
      if (logo) d.assets[logo.id] = logo
      this.add(d)
    }
  }

  /** Clear the current design back to an untouched template, keeping its place in the library. */
  reset() {
    const { brand, logo } = this.brandForNew
    const d = fromTemplate(this.design.template ?? 'classic', { ...brand, logo: logo?.id }, this.design.card.orientation)
    if (logo) d.assets[logo.id] = logo
    d.name = this.design.name
    this.replaceDesign(d)
    this.people = []
    this.photos = {}
    this.visited = ['start']
    this.go('start')
  }

  /** Swap the layout for another template, keeping route, technology, features and brand. */
  applyTemplate(templateId: string) {
    const t = templateById(templateId)
    if (!t) return
    const brand = this.ensureBrand()
    const kept = this.design.features
    const card: CardSpec = { ...this.design.card, orientation: t.orientations.includes(this.design.card.orientation) ? this.design.card.orientation : t.orientations[0], sides: t.sides }
    const b = $state.snapshot(brand) as BrandKit
    const sameKind = (this.design.kind ?? 'staff') === t.kind
    this.design.template = t.id
    this.design.kind = t.kind
    this.design.card = card
    this.design.fields = structuredClone(t.fields)
    this.design.sides = { front: t.front(card, b), back: t.back(card, b) }
    if (!sameKind || /^(Staff badge|Contractor badge|Visitor pass|Temporary pass)/.test(this.design.name)) this.design.name = this.freeName(t.name)
    // What the layout supplies itself comes first, so it is not added a second time.
    this.design.features = (templateById(this.design.template)?.features ?? []).filter((fid) => this.canMake(this.design, fid))
    for (const id of kept) this.addFeature(id, false)
    this.selected = null
    this.people = []
    this.commit()
  }

  // --- Brand kit -------------------------------------------------------------------------------

  /**
   * Whether the design's production route can make a feature at all. A layout's fine lines and
   * tiny lettering stay in the artwork either way, but only count as security features on a
   * route that can print them as such.
   */
  private canMake(d: Design, fid: string): boolean {
    const f = featureById(fid)
    return !!f && (d.route.kind === 'undecided' || featureAvailabilityIn(d, f).state !== 'no')
  }

  /** Designs from before brand kits get one made from their colours, and their blocks linked to it. */
  ensureBrand(): BrandKit {
    if (!this.design.brand) {
      const primary = this.design.swatches[0]?.hex ?? DEFAULT_BRAND.primary
      this.design.brand = { ...DEFAULT_BRAND, primary, pantone: { primary: this.design.swatches[0]?.pantone } }
      for (const side of ['front', 'back'] as const) {
        for (const el of this.design.sides[side]) {
          if (el.type === 'shape' && el.fill === primary && !el.fill2) el.tint = 'primary'
          if (el.type === 'text' && el.name === 'Organisation') {
            el.role = 'org'
            this.design.brand.org = el.text
          }
        }
      }
    }
    return this.design.brand
  }

  setBrand(patch: Partial<BrandKit>) {
    const brand = this.ensureBrand()
    const fontWas = brand.font
    Object.assign(brand, patch)
    applyBrand(this.design, { fontWas })
    this.rememberBrand()
    this.commit()
  }

  setLogo(asset: Asset | null) {
    const brand = this.ensureBrand()
    const had = !!brand.logo
    if (brand.logo) delete this.design.assets[brand.logo]
    if (asset) {
      this.design.assets[asset.id] = asset
      brand.logo = asset.id
    } else delete brand.logo
    applyBrand(this.design, { logoChanged: had !== !!asset })
    this.rememberBrand()
    this.commit()
  }

  private rememberBrand() {
    const b = this.design.brand
    if (!b) return
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify({ brand: b, logo: b.logo ? this.design.assets[b.logo] : undefined }))
    } catch {
      /* a very large logo may not fit; the design itself still holds it */
    }
  }

  // --- Choices -------------------------------------------------------------------------------

  setRoute(route: Route) {
    this.design.route = route
    const spec = routeSpec(route)
    if (route.kind !== 'undecided') this.lastRoute[spec.desktop ? 'desktop' : 'supplier'] = $state.snapshot(route) as Route
    // A single-sided printer still prints two sides by hand; leave `sides` to the user.
    if (spec.desktop && !this.design.ownsPrinter && route.kind === 'printer') this.design.ownsPrinter = false
    this.commit()
  }

  setOrientation(o: CardSpec['orientation']) {
    if (o === this.design.card.orientation) return
    const kept = this.design.features
    this.ensureBrand()
    this.design = reorient($state.snapshot(this.design) as Design, o)
    // Re-place the drawn features on the new layout.
    // What the layout supplies itself comes first, so it is not added a second time.
    this.design.features = (templateById(this.design.template)?.features ?? []).filter((fid) => this.canMake(this.design, fid))
    for (const id of kept) this.addFeature(id, false)
    this.selected = null
    this.commit()
  }

  toggleTech(id: string) {
    const i = this.design.techs.indexOf(id)
    if (i >= 0) this.design.techs.splice(i, 1)
    else {
      this.design.techs.push(id)
      delete this.design.visualOnly
    }
    this.commit()
  }

  /** A photo badge checked by eye: no chip, and the owner knows what that means. */
  setVisualOnly(on: boolean) {
    if (on) {
      this.design.visualOnly = true
      this.design.techs = []
    } else delete this.design.visualOnly
    this.commit()
  }

  hasFeature(id: string) {
    return this.design.features.includes(id)
  }

  addFeature(id: string, commit = true) {
    if (this.design.features.includes(id)) return
    const f = featureById(id)
    if (!f) return
    this.design.features.push(id)
    if (f.generator) {
      for (const { side, el, toBack } of featureElements(f.generator, f.name, this.design.card, id)) {
        el.feature = id
        if (this.design.brand) tintElement(el, this.design.brand)
        if (el.type === 'hologram' && f.placement === 'full-face') {
          el.shape = 'full-face'
          el.x = 0
          el.y = 0
          el.w = this.design.card.orientation === 'portrait' ? 53.98 : 85.6
          el.h = this.design.card.orientation === 'portrait' ? 85.6 : 53.98
          el.opacity = 0.35
        }
        // A custom hologram (made from a brief) starts with a design to edit; a stock one is
        // only a position, because its image is whatever the supplier's catalogue offers.
        if (el.type === 'hologram' && f.origin === 'brief') {
          const logo = !!this.design.brand?.logo
          if (el.shape === 'full-face') el.art = defaultHoloArt({ finish: 'transparent', background: 'wallpaper', backgroundEffect: 'rainbow', motif: 'none', flipText: '', ringText: '', wallpaperText: 'GENUINE' })
          else {
            el.art = defaultHoloArt({ motif: logo ? 'logo' : 'shield' })
            el.x -= 2
            el.y -= 2
            el.w = 16
            el.h = 16
          }
        }
        if (el.type === 'hologram' && el.shape !== 'full-face') {
          // A second patch must not land on top of the first.
          const taken = this.design.sides[side].filter((e) => e.type === 'hologram' && e.shape !== 'full-face')
          const hits = () => taken.some((e) => Math.abs(e.x - el.x) < Math.min(e.w, el.w) * 0.8 && Math.abs(e.y - el.y) < Math.min(e.h, el.h) * 0.8)
          for (let n = 0; n < 6 && hits(); n++) {
            if (el.x - el.w - 2 >= 3) el.x -= el.w + 2
            else el.y = Math.max(3, el.y - el.h - 2)
          }
        }
        if (f.generator === 'uv' && el.layer === 'uv' && id !== 'uv-multicolour') {
          // A second UV feature gets a different ink so the two are distinguishable.
          const used = new Set(this.design.sides[side].filter((e) => e.layer === 'uv').map((e) => e.uvInk))
          el.uvInk = (['UV-Blue', 'UV-Yellow', 'UV-Red', 'UV-Green'] as const).find((c) => !used.has(c)) ?? 'UV-Blue'
          if (used.size) el.y += 14
        }
        const list = this.design.sides[side]
        // Backgrounds are locked so they are not dragged by accident; select them in the list.
        if (toBack || (el.type === 'hologram' && el.shape === 'full-face')) el.locked = true
        if (toBack) {
          // Above full-bleed colour blends, below everything else.
          let i = 0
          while (i < list.length && list[i].type === 'shape' && (list[i] as Element & { fill2?: string | null }).fill2) i++
          list.splice(f.generator === 'rainbow' ? 0 : i, 0, el)
        } else list.push(el)
      }
    }
    if (commit) this.commit()
  }

  removeFeature(id: string) {
    this.design.features = this.design.features.filter((x) => x !== id)
    for (const side of ['front', 'back'] as const) {
      this.design.sides[side] = this.design.sides[side].filter((el) => el.feature !== id)
    }
    if (this.selected && !this.find(this.selected)) this.selected = null
    this.commit()
  }

  // --- Elements ------------------------------------------------------------------------------

  find(id: string): { el: Element; side: SideId } | null {
    for (const side of ['front', 'back'] as const) {
      const el = this.design.sides[side].find((e) => e.id === id)
      if (el) return { el, side }
    }
    return null
  }

  get selectedEl(): Element | null {
    return this.selected ? (this.find(this.selected)?.el ?? null) : null
  }

  addElement(el: Element, side: SideId = this.side) {
    this.design.sides[side].push(el)
    this.selected = el.id
    this.commit()
  }

  deleteElement(id: string) {
    const hit = this.find(id)
    if (!hit) return
    this.design.sides[hit.side] = this.design.sides[hit.side].filter((e) => e.id !== id)
    // Removing the last element of a drawn feature removes the feature too.
    const f = hit.el.feature
    if (f && ![...this.design.sides.front, ...this.design.sides.back].some((e) => e.feature === f)) {
      this.design.features = this.design.features.filter((x) => x !== f)
    }
    if (this.selected === id) this.selected = null
    this.commit()
  }

  duplicateElement(id: string) {
    const hit = this.find(id)
    if (!hit) return
    const copy = { ...($state.snapshot(hit.el) as Element), id: newId(), name: hit.el.name + ' copy', x: hit.el.x + 2, y: hit.el.y + 2 }
    this.design.sides[hit.side].push(copy)
    this.selected = copy.id
    this.commit()
  }

  reorder(id: string, dir: 'up' | 'down' | 'top' | 'bottom') {
    const hit = this.find(id)
    if (!hit) return
    const list = this.design.sides[hit.side]
    const i = list.findIndex((e) => e.id === id)
    const j = dir === 'up' ? i + 1 : dir === 'down' ? i - 1 : dir === 'top' ? list.length - 1 : 0
    if (j < 0 || j >= list.length || j === i) return
    const [el] = list.splice(i, 1)
    list.splice(j, 0, el)
    this.commit()
  }
}

export const app = new App()
