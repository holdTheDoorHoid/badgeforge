<script lang="ts">
  import { features } from '../data'
  import Canvas from '../editor/Canvas.svelte'
  import Inspector from '../editor/Inspector.svelte'
  import { sizedSvg } from '../model/assets'
  import { cardSize } from '../model/card'
  import { addedOnSite } from '../render/elements'
  import { barcodeEl, defaultHoloArt, guillocheEl, hologramEl, markEl, microtextEl, newId, patternEl, photo, shape, text, type GeneratorKind } from '../model/templates'
  import type { Asset, Element, ImageEl } from '../model/types'
  import { tick } from 'svelte'
  import { app } from '../state.svelte'
  import BrandPanel from '../ui/BrandPanel.svelte'
  import Explain from '../ui/Explain.svelte'
  import Summary from '../ui/Summary.svelte'

  let zoom = $state(1)
  let addOpen = $state(false)
  let settings: HTMLElement | undefined = $state()
  let menu: HTMLElement | undefined = $state()

  /** Chosen from the list with the keyboard: go straight to its settings instead of tabbing past every item. */
  async function pickFromList(e: MouseEvent, id: string) {
    app.selected = id
    if (e.detail !== 0) return
    await tick()
    settings?.focus()
  }

  /** The same keys as on the card, for an item chosen in the list. */
  function listKey(e: KeyboardEvent, el: Element) {
    const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (el.id !== app.selected) return
    if (dir[e.key] && !el.locked) {
      e.preventDefault()
      const step = e.altKey ? 0.1 : 0.5
      el.x = Math.round((el.x + dir[e.key][0] * step) * 10) / 10
      el.y = Math.round((el.y + dir[e.key][1] * step) * 10) / 10
      app.commit()
    } else if (e.key === 'Delete') {
      e.preventDefault()
      const list = (e.currentTarget as HTMLElement).closest('ul')
      app.deleteElement(el.id)
      // Keep the keyboard in the list, on whatever now stands where the deleted item was.
      void tick().then(() => list?.querySelector<HTMLElement>('button.pick')?.focus())
    } else if (e.key === 'Escape') app.selected = null
  }

  function menuKey(e: KeyboardEvent) {
    const items = [...(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      addOpen = false
      menu?.parentElement?.querySelector<HTMLElement>('button')?.focus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }
  }
  let fileInput: HTMLInputElement | undefined = $state()
  let uploadNote = $state<string | null>(null)

  const size = $derived(cardSize(app.design.card))
  const els = $derived(app.design.sides[app.side])
  const hasUv = $derived(els.some((e) => e.layer === 'uv'))
  const sideIssues = $derived(app.issues.filter((i) => i.side === app.side || (!i.side && app.side === 'front')))

  /** Add an element; for security artwork, also record the matching feature. */
  function add(make: () => Element, generator?: GeneratorKind) {
    addOpen = false
    if (generator) {
      const f = features.find((x) => x.generator === generator && (generator !== 'hologram' || x.placement !== 'full-face'))
      if (f && !app.hasFeature(f.id)) {
        app.addFeature(f.id)
        const added = [...app.design.sides.front, ...app.design.sides.back].filter((e) => e.feature === f.id).pop()
        if (added) {
          app.side = app.design.sides.front.includes(added) ? 'front' : 'back'
          app.selected = added.id
        }
        return
      }
      const el = make()
      if (f) el.feature = f.id
      app.addElement(el)
      return
    }
    const el = make()
    if (el.type === 'mark') {
      // A secret mark is one form of the "deliberate error" feature; record it so the rating,
      // the specification and the playbook all know about it.
      if (!app.hasFeature('deliberate-error')) app.addFeature('deliberate-error', false)
      el.feature = 'deliberate-error'
    }
    app.addElement(el)
  }

  const cx = (w: number) => (size.w - w) / 2
  const cy = (h: number) => (size.h - h) / 2

  const ADD: { group: string; items: { label: string; hint: string; make: () => Element; generator?: GeneratorKind }[] }[] = [
    {
      group: 'Content',
      items: [
        { label: 'Text', hint: 'Fixed wording, the same on every card', make: () => text('Text', cx(36), cy(5), 36, 5, 'New text', { size: 9 }) },
        { label: 'Personal field', hint: 'Text that changes per person', make: () => text('Field', cx(40), cy(5), 40, 5, '{{first_name}} {{last_name}}', { size: 10, weight: 700 }) },
        { label: 'Portrait', hint: 'Where each person’s photo goes', make: () => photo('Portrait', cx(27.75), cy(37), 27.75, 37) },
        { label: 'Rectangle', hint: 'Colour block or band', make: () => shape('Rectangle', cx(30), cy(10), 30, 10) },
        { label: 'Oval', hint: 'Circle or ellipse', make: () => shape('Oval', cx(14), cy(14), 14, 14, { shape: 'ellipse' }) },
        { label: 'Line', hint: 'Divider rule', make: () => shape('Line', cx(40), cy(1), 40, 1, { shape: 'line', fill: null, stroke: '#1b1f24', strokeW: 0.3 }) },
        { label: 'QR code or barcode', hint: 'Machine-readable serial or link', make: () => barcodeEl('Barcode', cx(18), cy(18), 18, 18) },
      ],
    },
    {
      group: 'Security artwork',
      items: [
        { label: 'Guilloche', hint: 'Interwoven fine-line pattern', generator: 'guilloche', make: () => guillocheEl('Guilloche', cx(30), cy(30), 30, 30) },
        { label: 'Microtext', hint: 'Lettering too small to copy', generator: 'microtext', make: () => microtextEl('Microtext', cx(44), cy(0.7), 44, 0.7) },
        { label: 'Anti-copy pattern', hint: 'Hidden word shows on photocopies', generator: 'pattern', make: () => patternEl('Anti-copy pattern', cx(40), cy(12), 40, 12) },
        { label: 'UV ink text', hint: 'Invisible until lit with a UV lamp', generator: 'uv', make: () => ({ ...text('UV text', cx(40), cy(10), 40, 10, 'GENUINE', { weight: 700, size: 20, align: 'center', color: '#000000' }), layer: 'uv', uvInk: 'UV-Yellow' }) },
        { label: 'Ghost image', hint: 'Faded second portrait', generator: 'ghost', make: () => photo('Ghost image', cx(13), cy(16.5), 13, 16.5, { ghost: true, shape: 'rect' }) },
        { label: 'Hologram', hint: 'Design your own, or mark where a stock one goes', generator: 'hologram', make: () => hologramEl('Hologram', cx(16), cy(16), 16, 16, { art: defaultHoloArt() }) },
        { label: 'Secret mark', hint: 'A tiny deliberate flaw at an exact spot', make: () => markEl('Secret mark', cx(0.35), cy(0.35)) },
      ],
    },
  ]

  async function upload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]
    ;(e.currentTarget as HTMLInputElement).value = ''
    if (!file) return
    uploadNote = null
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) {
      uploadNote = 'Use a PNG, JPEG, WebP or SVG image.'
      return
    }
    const read = await new Promise<string>((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.onerror = () => rej(r.error)
      r.readAsDataURL(file)
    })
    // An SVG with no stated size would not draw on the card; give it the size of its drawing area.
    const svg = file.type === 'image/svg+xml' ? sizedSvg(read) : null
    const dataUrl = svg?.dataUrl ?? read
    const img = new Image()
    await new Promise((res, rej) => {
      img.onload = res
      img.onerror = rej
      img.src = dataUrl
    }).catch(() => (uploadNote = 'That image could not be read.'))
    if (uploadNote) return
    const asset: Asset = { id: newId(), name: file.name, mime: file.type, dataUrl, w: img.naturalWidth || 300, h: img.naturalHeight || 300 }
    app.design.assets[asset.id] = asset
    const w = Math.min(30, size.w - 10)
    const h = (w * asset.h) / asset.w
    const el: ImageEl = { id: newId(), name: file.name.replace(/\.\w+$/, ''), type: 'image', asset: asset.id, fit: 'contain', x: cx(w), y: 6, w, h, rot: 0, opacity: 1, layer: 'art' }
    app.addElement(el)
    addOpen = false
    // 300 dpi at the placed size is the floor for a clean print.
    if (file.type !== 'image/svg+xml' && asset.w / (w / 25.4) < 300) {
      uploadNote = `“${file.name}” is only ${Math.round(asset.w / (w / 25.4))} dpi at this size. Use a larger file or an SVG so the logo prints sharply.`
    } else if (file.type !== 'image/svg+xml') {
      uploadNote = 'Tip: if you have the logo as an SVG, use that. Manufacturers prefer logos as vector artwork.'
    } else if (svg?.liveText) {
      uploadNote = 'The picture contains live text, which is drawn with whatever typeface this computer has. Ask your designer for a copy with the text converted to outlines so the wording prints exactly as designed.'
    }
  }

  const TYPE_LABEL: Record<Element['type'], string> = { text: 'Text', photo: 'Portrait', image: 'Image', shape: 'Shape', barcode: 'Code', guilloche: 'Guilloche', microtext: 'Microtext', pattern: 'Pattern', hologram: 'Hologram', mark: 'Secret mark' }
</script>

<svelte:window onpointerdown={(e) => addOpen && menu && !menu.parentElement?.contains(e.target as Node) && (addOpen = false)} />

<div class="stack">
  <div class="row head">
    <h1>Lay out the card</h1>
    <div class="grow"></div>
    <Summary compact />
  </div>
  <Explain>
    <p>
      Click an item to select it, then drag it, pull its corners, or change its settings on the right. Arrow keys move the selected item; hold Shift to
      resize. Text in double braces such as <code>{'{{first_name}}'}</code> is replaced with each person’s details.
    </p>
    <p>
      The pink line is where the card is cut and the dashed green line is the safe area: keep text and photos inside it. Background colour should run past
      the cut line.
    </p>
  </Explain>

  <div class="toolbar row" role="toolbar" aria-label="Editor tools">
    <div class="seg" role="group" aria-label="Side">
      <button aria-pressed={app.side === 'front'} class:on={app.side === 'front'} onclick={() => ((app.side = 'front'), (app.selected = null))}>Front</button>
      <button aria-pressed={app.side === 'back'} class:on={app.side === 'back'} onclick={() => ((app.side = 'back'), (app.selected = null))} disabled={app.design.card.sides === 1}>Back</button>
    </div>
    <div class="seg" role="group" aria-label="View">
      <button aria-pressed={app.view === 'normal'} class:on={app.view === 'normal'} onclick={() => (app.view = 'normal')}>Normal</button>
      <button aria-pressed={app.view === 'technical'} class:on={app.view === 'technical'} onclick={() => (app.view = 'technical')} title="Show cut line, bleed, safe area and keep-out zones">Guides</button>
      <button aria-pressed={app.view === 'uv'} class:on={app.view === 'uv'} onclick={() => (app.view = 'uv')} disabled={!hasUv} title={hasUv ? 'Preview under an ultraviolet lamp' : 'Add UV ink artwork to use this view'}>UV light</button>
    </div>
    {#if app.twoStage}
      <div class="seg" role="group" aria-label="Production stage">
        <button aria-pressed={app.part === 'all'} class:on={app.part === 'all'} onclick={() => (app.part = 'all')} title="The finished card">Whole card</button>
        <button aria-pressed={app.part === 'shell'} class:on={app.part === 'shell'} onclick={() => (app.part = 'shell')} title="What the supplier prints: the card as it arrives, without names or photos">From the factory</button>
        <button aria-pressed={app.part === 'onsite'} class:on={app.part === 'onsite'} onclick={() => (app.part = 'onsite')} title={`What ${app.siteSpec.label} adds for each person`}>Added on site</button>
      </div>
    {/if}
    <div class="seg" role="group" aria-label="Zoom">
      <button onclick={() => (zoom = Math.max(0.5, +(zoom - 0.25).toFixed(2)))} aria-label="Zoom out">−</button>
      <button onclick={() => (zoom = 1)} aria-label="Reset zoom">{Math.round(zoom * 100)}%</button>
      <button onclick={() => (zoom = Math.min(6, +(zoom + (zoom >= 2 ? 1 : 0.25)).toFixed(2)))} aria-label="Zoom in">+</button>
    </div>
    <div class="grow"></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="menu" onkeydown={menuKey}>
      <button class="btn primary" aria-expanded={addOpen} aria-haspopup="true" onclick={async () => ((addOpen = !addOpen), await tick(), addOpen && menu?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())}>+ Add</button>
      {#if addOpen}
        <div class="drop" role="menu" bind:this={menu}>
          {#each ADD as g (g.group)}
            <p class="grp">{g.group}</p>
            {#each g.items as it (it.label)}
              <button role="menuitem" onclick={() => add(it.make, it.generator)}>
                <strong>{it.label}</strong>
                <span>{it.hint}</span>
              </button>
            {/each}
          {/each}
          <p class="grp">Your files</p>
          <button role="menuitem" onclick={() => fileInput?.click()}>
            <strong>Logo or image…</strong>
            <span>SVG preferred; PNG or JPEG at 300 dpi or more</span>
          </button>
        </div>
      {/if}
      <input bind:this={fileInput} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onchange={upload} />
    </div>
  </div>
  {#if uploadNote}<p class="small note" role="status">{uploadNote}</p>{/if}

  <div class="editor">
    <section class="panel layers" aria-label="Items on this side">
      <h2>Items on the {app.side}</h2>
      <p class="tiny muted">Top of the list is in front.</p>
      <ul>
        {#each [...els].reverse() as el (el.id)}
          <li class:selected={el.id === app.selected}>
            <button class="pick" onclick={(e) => pickFromList(e, el.id)} onkeydown={(e) => listKey(e, el)} aria-pressed={el.id === app.selected}>
              <span class="kind">{TYPE_LABEL[el.type]}</span>
              <span class="nm">{el.name}</span>
              {#if el.layer === 'uv'}<span class="chip accent">UV</span>{/if}
              {#if app.twoStage && addedOnSite(el, app.design)}<span class="chip" title="Added on site, not printed at the factory">On site</span>{/if}
              {#if app.issues.some((i) => i.elementId === el.id && i.severity !== 'tip')}<span class="chip warn" aria-label="has issues">!</span>{/if}
            </button>
            <button class="btn quiet icon" aria-label={el.hidden ? `Show ${el.name}` : `Hide ${el.name}`} aria-pressed={!!el.hidden} onclick={() => ((el.hidden = !el.hidden), app.commit())} title={el.hidden ? 'Show' : 'Hide'}>
              {el.hidden ? '○' : '●'}
            </button>
          </li>
        {/each}
      </ul>
      {#if !els.length}<p class="small muted">Nothing here yet. Use Add.</p>{/if}
    </section>

    <section class="stagewrap" aria-label="Card">
      <div class="scroller">
        <div class="stage" style:--ratio={(size.w + 12) / (size.h + 12)}>
          <Canvas {zoom} />
        </div>
      </div>
      <p class="tiny muted dims">
        {size.w.toFixed(2)} × {size.h.toFixed(2)} mm · safe area {app.spec.safeMm} mm{app.spec.bleedMm ? ` · bleed ${app.spec.bleedMm} mm` : ''}{app.spec.dpi ? ` · ${app.spec.dpi} dpi` : ''}
      </p>
      {#if sideIssues.length && !app.selected}
        <div class="sideissues">
          <p class="label">{sideIssues.length} thing{sideIssues.length > 1 ? 's' : ''} to look at on this side</p>
          <ul>
            {#each sideIssues.slice(0, 4) as i (i.rule + i.message)}
              <li>
                <span class={`chip ${i.severity === 'error' ? 'bad' : i.severity === 'warning' ? 'warn' : 'accent'}`}>{i.severity === 'error' ? 'Fix' : i.severity === 'warning' ? 'Check' : 'Tip'}</span>
                {#if i.elementId}
                  <button class="link" onclick={() => (app.selected = i.elementId!)}>{i.message}</button>
                {:else}{i.message}{/if}
              </li>
            {/each}
          </ul>
          {#if sideIssues.length > 4}<button class="btn small quiet" onclick={() => app.go('review')}>See all in Review</button>{/if}
        </div>
      {/if}
    </section>

    <section class="panel" aria-label="Settings for the selected item" tabindex="-1" bind:this={settings}>
      {#if app.selectedEl}
        {#key app.selectedEl.id}
          <Inspector el={app.selectedEl} />
        {/key}
      {:else}
        <h2>Nothing selected</h2>
        <p class="small muted">Click an item on the card or in the list to change it. Use <strong>Add</strong> for text, a portrait, shapes, codes and security artwork.</p>
        <div class="swatch">
          <p class="label">Brand</p>
          <BrandPanel compact />
        </div>
      {/if}
    </section>
  </div>
</div>

<style>
  .head {
    align-items: center;
  }
  code {
    font-size: 0.85em;
    background: var(--surface);
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
  }
  .toolbar {
    padding: 0.5rem 0.6rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
  }
  .seg button {
    min-height: 36px;
    min-width: 36px;
    padding: 0.2rem 0.75rem;
    border: 0;
    border-right: 1px solid var(--line);
    background: var(--surface);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
  }
  .seg button:last-child {
    border-right: 0;
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .seg button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .menu {
    position: relative;
  }
  .drop {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 50;
    display: grid;
    width: 20rem;
    max-height: 70vh;
    overflow-y: auto;
    padding: 0.35rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: var(--shadow);
  }
  .drop button {
    display: grid;
    gap: 0.05rem;
    padding: 0.4rem 0.6rem;
    border: 0;
    border-radius: 7px;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }
  .drop button:hover {
    background: var(--line-2);
  }
  .drop button span {
    font-size: 0.78rem;
    color: var(--muted);
  }
  .grp {
    padding: 0.45rem 0.6rem 0.15rem;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .note {
    padding: 0.45rem 0.7rem;
    background: var(--warn-soft);
    color: var(--warn);
    border-radius: 8px;
  }
  .editor {
    display: grid;
    grid-template-columns: 250px minmax(0, 1fr) 330px;
    gap: 0.9rem;
    align-items: start;
  }
  .panel {
    display: grid;
    gap: 0.6rem;
    padding: 0.85rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    max-height: calc(100vh - 150px);
    overflow-x: hidden;
    overflow-y: auto;
    position: sticky;
    top: 0.6rem;
  }
  .panel > :global(*) {
    min-width: 0;
  }
  .panel h2 {
    font-size: 0.95rem;
  }
  .layers ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }
  .layers li {
    display: flex;
    align-items: center;
    border-radius: 7px;
  }
  .layers li.selected {
    background: var(--accent-soft);
  }
  .pick {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex: 1;
    min-width: 0;
    min-height: 34px;
    padding: 0.2rem 0.4rem;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
    border-radius: 7px;
  }
  .pick:hover {
    background: var(--line-2);
  }
  .kind {
    flex: none;
    width: 4.6rem;
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .nm {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.86rem;
  }
  .stagewrap {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }
  .scroller {
    overflow: auto;
    max-height: calc(100vh - 110px);
    padding: 0.5rem;
    background:
      linear-gradient(45deg, var(--line-2) 25%, transparent 25%, transparent 75%, var(--line-2) 75%) 0 0 / 16px 16px,
      linear-gradient(45deg, var(--line-2) 25%, transparent 25%, transparent 75%, var(--line-2) 75%) 8px 8px / 16px 16px,
      var(--bg);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .stage {
    /* Fit the whole card in view at 100% zoom, whatever its orientation. */
    width: min(100%, calc((100vh - 230px) * var(--ratio)));
    min-width: 240px;
    margin: 0 auto;
  }
  .dims {
    text-align: center;
  }
  .sideissues {
    padding: 0.7rem 0.85rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .sideissues ul {
    list-style: none;
    margin: 0.3rem 0 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
    font-size: 0.86rem;
  }
  .sideissues li {
    display: flex;
    gap: 0.5rem;
    align-items: baseline;
  }
  .link {
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    text-align: left;
    text-decoration: underline;
    text-decoration-color: var(--line);
    cursor: pointer;
    font-size: inherit;
  }
  .link:hover {
    text-decoration-color: currentColor;
  }
  .swatch {
    border: 0;
    margin: 0.4rem 0 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
  }
  @media (max-width: 1150px) {
    .editor {
      grid-template-columns: minmax(0, 1fr);
    }
    .panel {
      position: static;
      max-height: none;
    }
    .stagewrap {
      order: -1;
    }
  }
</style>
