<script lang="ts">
  // The editing surface. Elements are drawn by CardPreview; this adds a transparent, focusable
  // hit target per element, a selection frame with resize handles, and snapping guides.
  //
  // Everything that can be done by dragging can also be done from the keyboard (arrow keys to
  // move, Shift+arrows to resize) and with the number fields in the inspector.
  import { cardSize } from '../model/card'
  import type { Element } from '../model/types'
  import { tick } from 'svelte'
  import { app } from '../state.svelte'
  import CardPreview from '../ui/CardPreview.svelte'

  let { zoom = 1 }: { zoom?: number } = $props()

  let svg: SVGSVGElement | undefined = $state()
  const size = $derived(cardSize(app.design.card))
  const els = $derived(app.design.sides[app.side].filter((e) => !e.hidden))
  const sel = $derived(app.selectedEl && els.includes(app.selectedEl) ? app.selectedEl : null)
  const PAD = 6

  type Drag = { mode: 'move' | 'resize'; handle: string; startX: number; startY: number; orig: { x: number; y: number; w: number; h: number }; moved: boolean }
  let drag: Drag | null = null
  let guides = $state<{ x?: number; y?: number }>({})

  function toCard(e: PointerEvent): [number, number] {
    const ctm = svg!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm)
    return [p.x, p.y]
  }

  function down(e: PointerEvent, el: Element, handle = '') {
    if (e.button !== 0) return
    e.stopPropagation()
    app.selected = el.id
    if (el.locked) return
    const [x, y] = toCard(e)
    drag = { mode: handle ? 'resize' : 'move', handle, startX: x, startY: y, orig: { x: el.x, y: el.y, w: el.w, h: el.h }, moved: false }
    ;(e.currentTarget as globalThis.Element).setPointerCapture(e.pointerId)
  }

  // Snap targets: card edges, centre lines and the safe area.
  const snapsX = $derived([0, app.spec.safeMm, size.w / 2, size.w - app.spec.safeMm, size.w])
  const snapsY = $derived([0, app.spec.safeMm, size.h / 2, size.h - app.spec.safeMm, size.h])

  function snap(v: number, w: number, targets: number[], free: boolean): [number, number | undefined] {
    if (free) return [v, undefined]
    const tol = 0.8 / zoom
    for (const t of targets) {
      for (const off of [0, w / 2, w]) {
        if (Math.abs(v + off - t) < tol) return [t - off, t]
      }
    }
    return [v, undefined]
  }

  function move(e: PointerEvent) {
    if (!drag || !sel) return
    const [x, y] = toCard(e)
    const dx = x - drag.startX
    const dy = y - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < 0.3) return
    drag.moved = true
    const o = drag.orig
    const free = e.altKey
    if (drag.mode === 'move') {
      const [nx, gx] = snap(o.x + dx, o.w, snapsX, free)
      const [ny, gy] = snap(o.y + dy, o.h, snapsY, free)
      sel.x = round(nx)
      sel.y = round(ny)
      guides = { x: gx, y: gy }
    } else {
      let { x: nx, y: ny, w: nw, h: nh } = o
      const h = drag.handle
      if (h.includes('e')) nw = Math.max(1, o.w + dx)
      if (h.includes('s')) nh = Math.max(0.5, o.h + dy)
      if (h.includes('w')) {
        nw = Math.max(1, o.w - dx)
        nx = o.x + o.w - nw
      }
      if (h.includes('n')) {
        nh = Math.max(0.5, o.h - dy)
        ny = o.y + o.h - nh
      }
      // Corners keep the shape of photos, barcodes and holograms unless Shift is held.
      if (h.length === 2 && !e.shiftKey && (sel.type === 'photo' || sel.type === 'barcode' || sel.type === 'hologram' || sel.type === 'image')) {
        const ratio = o.w / o.h
        if (nw / nh > ratio) nw = nh * ratio
        else nh = nw / ratio
        if (h.includes('w')) nx = o.x + o.w - nw
        if (h.includes('n')) ny = o.y + o.h - nh
      }
      sel.x = round(nx)
      sel.y = round(ny)
      sel.w = round(nw)
      sel.h = round(nh)
    }
  }

  function up() {
    if (drag?.moved) app.commit()
    drag = null
    guides = {}
  }

  const round = (v: number) => Math.round(v * 10) / 10

  function key(e: KeyboardEvent, el: Element) {
    const step = e.altKey ? 0.1 : e.ctrlKey || e.metaKey ? 5 : 0.5
    const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (dir[e.key]) {
      e.preventDefault()
      if (el.locked) return
      const [dx, dy] = dir[e.key]
      if (e.shiftKey) {
        el.w = round(Math.max(1, el.w + dx * step))
        el.h = round(Math.max(0.5, el.h + dy * step))
      } else {
        el.x = round(el.x + dx * step)
        el.y = round(el.y + dy * step)
      }
      app.commit()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      const all = [...document.querySelectorAll<SVGElement>('[data-el]')]
      const next = all[all.findIndex((n) => n.dataset.el === el.id) - 1] ?? all[1]
      app.deleteElement(el.id)
      next?.focus()
    } else if (e.key === 'Escape') {
      app.selected = null
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault()
      app.duplicateElement(el.id)
      // Focus follows the copy, so the next key acts on it and not on the original.
      const id = app.selected
      void tick().then(() => document.querySelector<SVGElement>(`[data-el="${id}"]`)?.focus())
    } else if (e.key === ']') {
      app.reorder(el.id, 'up')
    } else if (e.key === '[') {
      app.reorder(el.id, 'down')
    }
  }

  const HANDLES = [
    ['nw', 0, 0],
    ['n', 0.5, 0],
    ['ne', 1, 0],
    ['e', 1, 0.5],
    ['se', 1, 1],
    ['s', 0.5, 1],
    ['sw', 0, 1],
    ['w', 0, 0.5],
  ] as const
  const CURSOR: Record<string, string> = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' }
  const hs = $derived(1.5 / zoom)
  const rot = (el: Element) => (el.rot ? `rotate(${el.rot} ${el.x + el.w / 2} ${el.y + el.h / 2})` : undefined)
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="canvas" style:width={`${zoom * 100}%`} onpointerdown={() => (app.selected = null)}>
  <CardPreview bind:svg side={app.side} view={app.view} part={app.twoStage ? app.part : 'all'} pad={PAD} showInvisible label={`Editing the ${app.side} of the card`}>
    <g class="hits">
      {#each els as el (el.id)}
        <rect
          x={el.x}
          y={el.y}
          width={Math.max(el.w, 1)}
          height={Math.max(el.h, 1)}
          transform={rot(el)}
          class="hit"
          class:locked={el.locked}
          class:selected={el.id === app.selected}
          role="button"
          tabindex="0"
          data-el={el.id}
          aria-label={`${el.name}, ${el.type}${el.locked ? ', locked' : ''}`}
          aria-pressed={el.id === app.selected}
          onpointerdown={(e) => down(e, el)}
          onpointermove={move}
          onpointerup={up}
          onpointercancel={up}
          onfocus={() => (app.selected = el.id)}
          onkeydown={(e) => key(e, el)}
        />
      {/each}
    </g>

    {#if guides.x !== undefined}<line x1={guides.x} y1={-PAD} x2={guides.x} y2={size.h + PAD} class="guide" />{/if}
    {#if guides.y !== undefined}<line x1={-PAD} y1={guides.y} x2={size.w + PAD} y2={guides.y} class="guide" />{/if}

    {#if sel}
      <g transform={rot(sel)} class="frame">
        <rect x={sel.x} y={sel.y} width={sel.w} height={sel.h} class="box" />
        {#if !sel.locked}
          {#each HANDLES as [h, fx, fy] (h)}
            <rect
              x={sel.x + sel.w * fx - hs / 2}
              y={sel.y + sel.h * fy - hs / 2}
              width={hs}
              height={hs}
              class="handle"
              style:cursor={CURSOR[h]}
              aria-hidden="true"
              onpointerdown={(e) => down(e, sel, h)}
              onpointermove={move}
              onpointerup={up}
              onpointercancel={up}
            />
          {/each}
        {/if}
      </g>
    {/if}
  </CardPreview>
</div>

<style>
  .canvas {
    margin: 0 auto;
  }
  .hit,
  .handle {
    /* Dragging an item must not scroll the page, but empty canvas still scrolls on touch screens. */
    touch-action: none;
  }
  .hit {
    fill: transparent;
    stroke: transparent;
    cursor: move;
    vector-effect: non-scaling-stroke;
    stroke-width: 1px;
  }
  .hit.locked {
    /* Locked items let clicks through to whatever is beneath; pick them from the list. */
    pointer-events: none;
  }
  .hit:hover:not(.selected) {
    stroke: var(--accent);
    stroke-dasharray: 3 2;
  }
  .hit:focus-visible {
    outline: none;
    stroke: var(--focus);
    stroke-width: 3px;
  }
  .frame .box {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
  .handle {
    fill: #fff;
    stroke: var(--accent);
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
  }
  .guide {
    stroke: #e6007e;
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
</style>
