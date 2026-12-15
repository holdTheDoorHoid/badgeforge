<script lang="ts">
  import { features, presets, type FeaturePreset } from '../data'
  import { formatMoney } from '../engine/pricing'
  import { featureAvailabilityIn, MATERIAL_LABEL, type Availability } from '../engine/routes'
  import type { FeatureCategory, Material, SecurityFeature } from '../model/types'
  import { app } from '../state.svelte'
  import Explain from '../ui/Explain.svelte'
  import Help from '../ui/Help.svelte'
  import OptionCard from '../ui/OptionCard.svelte'
  import Sources from '../ui/Sources.svelte'

  let query = $state('')
  let category = $state<FeatureCategory | 'all'>('all')
  let onlyPossible = $state(true)
  let expanded = $state<Record<number, boolean>>({})
  const PAGE = 8

  const LEVELS = [
    { n: 1, title: 'Seen or felt at a glance', who: 'Anyone, in a second or two, with no tools', term: 'Overt feature' },
    { n: 2, title: 'Checked with a simple tool', who: 'Security staff with a UV torch, magnifier or phone', term: 'Covert feature' },
    { n: 3, title: 'Proven in a laboratory', who: 'Specialists, when a card is disputed', term: 'Forensic feature' },
  ] as const

  const CATEGORY: Record<FeatureCategory, string> = {
    print: 'Printed patterns',
    ink: 'Special inks',
    ovd: 'Holograms and optical devices',
    laser: 'Laser features',
    substrate: 'Card body',
    personalisation: 'Added when personalising',
    data: 'Data and codes',
  }
  const ORIGIN: Record<SecurityFeature['origin'], string> = {
    drawn: 'You draw it here',
    brief: 'Supplier creates it from your brief',
    stock: 'Chosen from the supplier’s catalogue',
    hardware: 'Comes from the printer, film or card',
  }
  const RESIST: Record<SecurityFeature['resistance'], { label: string; chip: string }> = {
    low: { label: 'Easy to imitate', chip: 'bad' },
    medium: { label: 'Moderately hard to imitate', chip: 'warn' },
    high: { label: 'Hard to imitate', chip: 'good' },
  }

  /** Features that are only real once something on the layout carries them. */
  const NEEDS_ITEM: Record<string, string> = {
    'deliberate-error': 'Not on the card yet: in the Layout step, add microtext or a hologram and type the deliberate error into it, or place a secret mark.',
    'redundant-data': 'In the Layout step, make sure a detail from the front (name or card number) is repeated on the back.',
    'uv-personal-data': 'In the Layout step, add UV ink text that uses a personal field, such as the surname.',
    'serial-numbered-blanks': 'Ask the card supplier to number the blank cards. A serial printed together with the name does not count.',
  }

  const avail = (f: SecurityFeature): Availability => featureAvailabilityIn(app.design, f)

  const visible = $derived.by(() => {
    const q = query.trim().toLowerCase()
    return features
      .map((f) => ({ f, a: avail(f), on: app.design.features.includes(f.id) }))
      .filter(({ f, a, on }) => {
        if (category !== 'all' && f.category !== category) return false
        if (q && ![f.name, ...f.aka, f.summary].some((s) => s.toLowerCase().includes(q))) return false
        if (onlyPossible && !on && (a.state === 'no' || tooFew(f))) return false
        return true
      })
  })
  /** Made to order by a supplier, and only from a larger order than this one. */
  const tooFew = (f: SecurityFeature) => !app.spec.desktop && app.design.route.kind !== 'undecided' && f.minQuantity > app.design.quantity
  const hiddenCount = $derived(features.filter((f) => (avail(f).state === 'no' || tooFew(f)) && !app.design.features.includes(f.id)).length)
  const myPresets = $derived(presets.filter((p) => app.design.route.kind === 'undecided' || (app.spec.cls && p.routes.includes(app.spec.cls)) || (app.twoStage && p.id === 'manufactured')))
  const stage = (a: Availability) => (app.twoStage && 'stage' in a ? ((a as Availability & { stage: string }).stage === 'onsite' ? 'On site' : 'Factory') : null)
  const routeChosen = $derived(app.design.route.kind !== 'undecided')

  const availWith = (f: SecurityFeature, material: Material | undefined): Availability =>
    featureAvailabilityIn(app.design, f, material ? { ...app.design.card, material } : app.design.card)

  function applyPreset(p: FeaturePreset) {
    if (p.material) app.design.card.material = p.material
    for (const id of p.features) {
      const f = features.find((x) => x.id === id)
      if (f && !app.hasFeature(id) && avail(f).state !== 'no' && !tooFew(f)) app.addFeature(id, false)
    }
    app.commit()
  }
  const presetCount = (p: FeaturePreset) => p.features.filter((id) => features.some((f) => f.id === id && !app.hasFeature(id) && availWith(f, p.material).state !== 'no' && !tooFew(f))).length
</script>

<div class="stack">
  <h1>What makes it hard to fake?</h1>
  <Explain>
    <p>
      Security features are things built into the card that a forger cannot easily reproduce. No single feature is enough. Good cards
      <strong>layer</strong> several unrelated ones: something anyone can see at a glance, something hidden for a closer check, and at least one thing that
      cannot be made on ordinary equipment.
    </p>
    <p>
      Be realistic about people: studies find that even trained officers miss a sizeable share of fake photo IDs, and features nobody checks protect
      nothing. Pick a few that your staff will actually look at, and tell them what to look for.
    </p>
  </Explain>

  {#if app.design.visualOnly || (app.spec.cls === 'bureau' && app.design.quantity <= 50)}
    <p class="small muted">For a simple name badge you can skip this step. Nothing here is required, and the set below costs nothing extra.</p>
  {/if}

  {#if myPresets.length}
    <section class="card stack">
      <h2>Start from a recommended set</h2>
      <p class="small muted">Each set adds features that your production route can make. You can add or remove individual features afterwards.</p>
      <div class="presets">
        {#each myPresets as p (p.id)}
          <div class="preset">
            <strong>{p.label}</strong>
            <p class="small">{p.description}</p>
            {#if p.material && p.material !== app.design.card.material}
              <p class="tiny muted">Also switches the card body to {MATERIAL_LABEL[p.material]}.</p>
            {/if}
            <button class="btn small" onclick={() => applyPreset(p)} disabled={!presetCount(p)}>
              {presetCount(p) ? `Add ${presetCount(p)} feature${presetCount(p) === 1 ? '' : 's'}` : p.features.every((id) => app.hasFeature(id)) ? 'All added' : 'Not available on your route'}
            </button>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <section class="filters row" aria-label="Filter the catalogue">
    <label class="field grow">
      <span>Search</span>
      <input type="search" bind:value={query} placeholder="for example hologram, UV, microtext" />
    </label>
    <label class="field">
      <span>Kind</span>
      <select bind:value={category}>
        <option value="all">All kinds</option>
        {#each Object.entries(CATEGORY) as [id, label] (id)}<option value={id}>{label}</option>{/each}
      </select>
    </label>
    {#if routeChosen}
      <label class="check">
        <input type="checkbox" bind:checked={onlyPossible} />
        Only show what {app.spec.label}{app.twoStage ? ` and ${app.siteSpec.label}` : ''} can make
        {#if onlyPossible && hiddenCount}<span class="muted">({hiddenCount} hidden)</span>{/if}
      </label>
    {/if}
  </section>

  {#each LEVELS as lv (lv.n)}
    {@const list = visible.filter((v) => v.f.level === lv.n)}
    {@const shown = expanded[lv.n] || query.trim() ? list : list.slice(0, PAGE)}
    <section class="stack">
      <div>
        <h2>
          <Help term={lv.term}>Level {lv.n}: {lv.title}</Help>
          <span class="chip">{list.filter((v) => v.on).length} chosen</span>
        </h2>
        <p class="small muted">{lv.who}.</p>
      </div>
      {#each shown as { f, a, on } (f.id)}
        <div class="item">
          <OptionCard role="checkbox" selected={on} disabled={a.state === 'no' && !on} onselect={() => (on ? app.removeFeature(f.id) : app.addFeature(f.id))} title={f.name}>
            {#snippet badge()}
              <span class="chip">
                {#if f.cost.perCard || f.cost.setup}
                  {#if f.cost.perCard}{f.cost.perCard.high === 0 ? 'No extra per card' : `+${formatMoney(f.cost.perCard, { perCard: true })} per card`}{/if}{#if f.cost.perCard && f.cost.setup}, {/if}{#if f.cost.setup}{formatMoney(f.cost.setup)} setup{/if}
                {:else}Quote only{/if}
              </span>
              <span class={`chip ${RESIST[f.resistance].chip}`}>{RESIST[f.resistance].label}</span>
              {#if f.minQuantity > app.design.quantity}<span class="chip warn">From about {f.minQuantity.toLocaleString()} cards</span>{/if}
              {#if stage(a)}<span class="chip">{stage(a)}</span>{/if}
              {#if f.leadTimeWeeks}<span class="chip">Adds {f.leadTimeWeeks[0]}–{f.leadTimeWeeks[1]} weeks</span>{/if}
            {/snippet}
            {f.summary}
            {#if a.state === 'no'}
              <span class="avail no">Not available: {a.note}</span>
            {:else if a.state === 'option' || a.state === 'ask'}
              <span class="avail">{a.note}</span>
            {/if}
            {#if on && f.generator}
              <span class="added">Added to the layout. Adjust it in the Layout step.</span>
            {:else if on && NEEDS_ITEM[f.id]}
              <span class="added">{NEEDS_ITEM[f.id]}</span>
            {/if}
          </OptionCard>
          <details class="more">
            <summary>Details and evidence</summary>
            <div class="stack">
              <p class="small"><span class="label">How to check it:</span> {f.howToCheck}</p>
              <p class="small"><span class="label">How it is made:</span> {ORIGIN[f.origin]}. {CATEGORY[f.category]}.</p>
              <p class="small">{f.detail}</p>
              {#if f.cost.note}<p class="small"><span class="label">Cost:</span> {f.cost.note}</p>{/if}
              {#if f.aka.length}<p class="small muted">Also called: {f.aka.join(', ')}</p>{/if}
              <Sources sources={f.sources} />
            </div>
          </details>
        </div>
      {/each}
      {#if list.length > shown.length}
        <button class="btn" onclick={() => (expanded[lv.n] = true)}>Show {list.length - shown.length} more level {lv.n} features</button>
      {/if}
      {#if !list.length}
        <p class="small muted">No level {lv.n} features match{routeChosen && onlyPossible ? ' for this production route' : ''}.</p>
      {/if}
    </section>
  {/each}
</div>

<style>
  .presets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.8rem;
  }
  .preset {
    display: grid;
    gap: 0.4rem;
    align-content: start;
    padding: 0.8rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface-2);
  }
  .preset .btn {
    justify-self: start;
  }
  .filters {
    align-items: end;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 36px;
    font-size: 0.9rem;
    cursor: pointer;
  }
  h2 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .item {
    display: grid;
  }
  .more {
    margin: 0 0 0 2.6rem;
    padding: 0.3rem 0 0.2rem;
    font-size: 0.88rem;
  }
  .more summary {
    cursor: pointer;
    color: var(--accent);
    font-weight: 600;
    width: fit-content;
    min-height: 28px;
  }
  .more > .stack {
    padding: 0.5rem 0 0.6rem;
    max-width: 85ch;
  }
  .avail {
    display: block;
    margin-top: 0.25rem;
    color: var(--warn);
    font-weight: 600;
  }
  .avail.no {
    color: var(--bad);
  }
  .added {
    display: block;
    margin-top: 0.25rem;
    color: var(--good);
    font-weight: 600;
  }
</style>
