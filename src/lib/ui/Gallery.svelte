<script lang="ts">
  // Template gallery: every starting layout drawn in the user's own brand, so the thumbnails are
  // sample cards rather than generic pictures.
  import { DEFAULT_BRAND } from '../model/brand'
  import { fromTemplate, KIND_LABEL, TEMPLATES, type Template } from '../model/templates'
  import type { BadgeKind, BrandKit, Design } from '../model/types'
  import { app } from '../state.svelte'
  import Thumb from './Thumb.svelte'

  // `addOnly`: every pick becomes a new design (the New design dialog). Otherwise the user is
  // asked whether to add it or to replace the layout they are working on.
  let { onpicked, addOnly = false }: { onpicked?: () => void; addOnly?: boolean } = $props()

  const brand = $derived<BrandKit>(app.design.brand ?? { ...DEFAULT_BRAND, primary: app.design.swatches[0]?.hex ?? DEFAULT_BRAND.primary })
  const logo = $derived(brand.logo ? app.design.assets[brand.logo] : undefined)

  /** One sample per template and orientation, in the current brand. */
  const samples = $derived.by(() => {
    const b = $state.snapshot(brand) as BrandKit
    const out: { t: Template; orientation: 'portrait' | 'landscape'; design: Design }[] = []
    for (const t of TEMPLATES) {
      for (const orientation of t.orientations) {
        const d = fromTemplate(t.id, b, orientation)
        if (logo) d.assets[logo.id] = logo
        out.push({ t, orientation, design: d })
      }
    }
    return out
  })

  const KINDS: { kind: BadgeKind; creative?: boolean; title?: string; blurb: string }[] = [
    { kind: 'staff', blurb: 'For employees. The portrait and first name dominate; category and expiry are on the front.' },
    { kind: 'staff', creative: true, title: 'Staff, with more character', blurb: 'The same rules in a less ordinary shape: curves, slopes, colour blends and fine line work. Every shape prints on any card printer; the fine line work only counts as a security feature when a factory prints it.' },
    { kind: 'contractor', blurb: 'For people who work on site but are employed elsewhere. A different colour, a named sponsor and a real end date.' },
    { kind: 'visitor', blurb: 'For people who are let in for a visit. Made to look unlike a staff badge from a distance, and valid for a stated day or days.' },
    { kind: 'temporary', blurb: 'For staff without their badge today.' },
  ]

  let pending = $state<{ id: string; orientation: 'portrait' | 'landscape' } | null>(null)
  const isCurrent = (t: Template, o: string) => app.design.template === t.id && app.design.card.orientation === o
  // An untouched design can simply be swapped; anything edited gets the choice.
  const untouched = $derived(!app.canUndo && app.design.features.length === 0 && app.design.techs.length === 0)

  function pick(t: Template, orientation: 'portrait' | 'landscape') {
    if (addOnly) return asNew(t.id, orientation)
    if (untouched && app.library.length === 1) {
      replace(t.id, orientation)
      return
    }
    pending = { id: t.id, orientation }
  }

  function replace(id: string, orientation: 'portrait' | 'landscape') {
    app.applyTemplate(id)
    if (app.design.card.orientation !== orientation) app.setOrientation(orientation)
    pending = null
    onpicked?.()
  }

  function asNew(id: string, orientation: 'portrait' | 'landscape') {
    app.newDesign(id, orientation)
    pending = null
    onpicked?.()
  }
</script>

<div class="gallery stack">
  {#each KINDS as k (k.kind + (k.creative ? '+' : ''))}
    <section class="stack kind">
      <div>
        <h3>{k.title ?? KIND_LABEL[k.kind]}</h3>
        <p class="small muted">{k.blurb}</p>
      </div>
      <ul class="grid">
        {#each samples.filter((s) => s.t.kind === k.kind && (s.t.style === 'creative') === !!k.creative) as s (s.t.id + s.orientation)}
          {@const here = pending?.id === s.t.id && pending.orientation === s.orientation}
          <li class:current={isCurrent(s.t, s.orientation)} class:wide={s.orientation === 'landscape'}>
            <button class="pick" onclick={() => pick(s.t, s.orientation)} aria-pressed={isCurrent(s.t, s.orientation)}>
              <span class="frame"><Thumb design={s.design} label={`${s.t.label}, ${s.orientation}`} /></span>
              <span class="cap">
                <strong>{s.t.label}</strong>
                {#if s.t.orientations.length > 1}<span class="tiny muted">{s.orientation}</span>{/if}
                {#if isCurrent(s.t, s.orientation)}<span class="chip accent">In use</span>{/if}
              </span>
              <span class="tiny muted desc">{s.t.description}</span>
            </button>
            {#if here}
              <div class="choose" role="group" aria-label={`Use the ${s.t.label} template`}>
                <button class="btn small primary" onclick={() => asNew(s.t.id, s.orientation)}>Add as a new design</button>
                <button class="btn small" onclick={() => replace(s.t.id, s.orientation)} title="Keeps your route, technology, features and brand; replaces the layout">Replace this layout</button>
                <button class="btn small quiet" onclick={() => (pending = null)}>Cancel</button>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .kind h3 {
    font-size: 0.95rem;
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    align-items: flex-start;
  }
  li {
    width: 150px;
    border-radius: 10px;
  }
  li.wide {
    width: 205px;
  }
  .pick {
    display: grid;
    gap: 0.3rem;
    width: 100%;
    padding: 0.45rem;
    border: 1.5px solid transparent;
    border-radius: 10px;
    background: transparent;
    text-align: left;
    cursor: pointer;
  }
  .pick:hover {
    background: var(--line-2);
  }
  li.current .pick {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .frame {
    display: block;
    padding: 4px;
    border-radius: 8px;
    background: var(--surface-2);
  }
  .cap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.86rem;
  }
  .desc {
    line-height: 1.35;
  }
  .choose {
    display: grid;
    gap: 0.3rem;
    padding: 0.2rem 0.45rem 0.5rem;
  }
</style>
