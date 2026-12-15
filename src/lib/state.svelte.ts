// Application state: the design being edited plus everything derived from it (issues, rating,
// price, compatible routes). One instance, imported wherever it is needed.

import { feature as featureById } from './data'
import { lint } from './engine/lint'
import { estimate } from './engine/pricing'
import { allFits, currentFit, routeSpec } from './engine/routes'
import { rate } from './engine/security'
import { defaultDesign, featureElements, newId, reorient } from './model/templates'
import type { CardSpec, Design, Element, PersonRecord, Route, SideId } from './model/types'
import type { PhotoSource } from './render/elements'
import { FontSet, type FontKey } from './render/fonts'
import { FONT_URLS } from './render/fonts.browser'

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

const STORE_KEY = 'badgeforge.design.v1'
const PREFS_KEY = 'badgeforge.prefs.v1'

function loadDesign(): Design | null {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return null
    const d = JSON.parse(raw) as Design
    return d && d.schema === 1 && d.sides?.front ? d : null
  } catch {
    return null
  }
}

function loadPrefs(): { explain: boolean; step: StepId; visited: StepId[] } {
  try {
    return { explain: true, step: 'start', visited: ['start'], ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return { explain: true, step: 'start', visited: ['start'] }
  }
}

class App {
  design = $state<Design>(loadDesign() ?? defaultDesign())
  step = $state<StepId>('start')
  visited = $state<StepId[]>(['start'])
  /** Explanations shown inline for newcomers; experts can switch them off. */
  explain = $state(true)
  side = $state<SideId>('front')
  selected = $state<string | null>(null)
  view = $state<'normal' | 'uv' | 'technical'>('normal')

  fonts = new FontSet()
  fontsReady = $state(false)

  /** People for batch printing. Kept in memory only; never saved with the design. */
  people = $state<PersonRecord[]>([])
  photos = $state<Record<string, PhotoSource>>({})

  saveError = $state<string | null>(null)
  private undoStack: string[] = []
  private redoStack: string[] = []
  canUndo = $state(false)
  canRedo = $state(false)
  private lastSnapshot = ''

  spec = $derived(routeSpec(this.design.route))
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
    this.lastSnapshot = JSON.stringify(this.design)
  }

  async loadFonts() {
    const entries = Object.entries(FONT_URLS) as [FontKey, string][]
    await Promise.all(
      entries.map(async ([key, url]) => {
        const res = await fetch(url)
        if (res.ok) this.fonts.add(key, await res.arrayBuffer())
      }),
    )
    this.fontsReady = this.fonts.size > 0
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
      localStorage.setItem(PREFS_KEY, JSON.stringify({ explain: this.explain, step: this.step, visited: this.visited }))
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
    try {
      localStorage.setItem(STORE_KEY, snap)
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

  reset() {
    this.replaceDesign(defaultDesign())
    this.people = []
    this.photos = {}
    this.visited = ['start']
    this.go('start')
  }

  // --- Choices -------------------------------------------------------------------------------

  setRoute(route: Route) {
    this.design.route = route
    const spec = routeSpec(route)
    // A single-sided printer still prints two sides by hand; leave `sides` to the user.
    if (spec.desktop && !this.design.ownsPrinter && route.kind === 'printer') this.design.ownsPrinter = false
    this.commit()
  }

  setOrientation(o: CardSpec['orientation']) {
    if (o === this.design.card.orientation) return
    const kept = this.design.features
    this.design = reorient($state.snapshot(this.design) as Design, o)
    // Re-place the drawn features on the new layout.
    this.design.features = []
    for (const id of kept) this.addFeature(id, false)
    this.selected = null
    this.commit()
  }

  toggleTech(id: string) {
    const i = this.design.techs.indexOf(id)
    if (i >= 0) this.design.techs.splice(i, 1)
    else this.design.techs.push(id)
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
        if (el.type === 'hologram' && f.placement === 'full-face') {
          el.shape = 'full-face'
          el.x = 0
          el.y = 0
          el.w = this.design.card.orientation === 'portrait' ? 53.98 : 85.6
          el.h = this.design.card.orientation === 'portrait' ? 85.6 : 53.98
          el.opacity = 0.35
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
