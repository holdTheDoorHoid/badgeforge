<script lang="ts">
  import { ROUTE_CLASS_LABEL } from '../data'
  import type { Issue } from '../engine/lint'
  import { BASIS_LABEL, formatMoney } from '../engine/pricing'
  import type { RouteFit } from '../engine/routes'
  import { TIER_LABEL } from '../engine/security'
  import { app } from '../state.svelte'
  import Explain from '../ui/Explain.svelte'

  const SEV = { error: { label: 'Fix', chip: 'bad' }, warning: { label: 'Check', chip: 'warn' }, tip: { label: 'Tip', chip: 'accent' } } as const
  const tierClass = $derived({ minimal: 'bad', basic: 'warn', enhanced: 'accent', high: 'good' }[app.rating.tier])

  function show(i: Issue) {
    if (!i.elementId) return app.go('layout')
    const hit = app.find(i.elementId)
    if (hit) app.side = hit.side
    app.selected = i.elementId
    app.go('layout')
  }

  function applyFix(i: Issue) {
    if (i.fix) app.replaceDesign(i.fix.apply($state.snapshot(app.design) as never))
  }

  const fixable = $derived(app.issues.filter((i) => i.fix && i.severity !== 'tip'))
  function fixAll() {
    let d = $state.snapshot(app.design) as never
    for (const i of fixable) d = i.fix!.apply(d) as never
    app.replaceDesign(d)
  }

  const okPrinters = $derived(app.fits.printers.filter((f) => !f.blockers.length).sort((a, b) => a.cautions.length - b.cautions.length))
  // Suppliers that publicly confirm everything come first; the rest need a question or two.
  const okMakers = $derived(app.fits.manufacturers.filter((f) => !f.blockers.length).sort((a, b) => a.cautions.length - b.cautions.length))
  const sureMakers = $derived(okMakers.filter((f) => !f.cautions.length).length)
  const badPrinters = $derived(app.fits.printers.filter((f) => f.blockers.length))
  const badMakers = $derived(app.fits.manufacturers.filter((f) => f.blockers.length))
</script>

{#snippet fitList(list: RouteFit[], ok: boolean)}
  <ul class="fits">
    {#each list as f (f.key)}
      <li>
        <div class="row">
          <strong>{f.label}</strong>
          <span class="chip">{ROUTE_CLASS_LABEL[f.cls]}</span>
          {#if app.spec.key === f.key}
            <span class="chip accent">Your choice</span>
          {:else if ok}
            <button class="btn small" onclick={() => app.setRoute(f.route)}>Use this</button>
          {/if}
        </div>
        {#if f.blockers.length}
          <ul class="why">{#each f.blockers as b (b)}<li>{b}</li>{/each}</ul>
        {/if}
        {#if ok && f.cautions.length}
          <ul class="why caution">{#each f.cautions as c (c)}<li>{c}</li>{/each}</ul>
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

<div class="stack">
  <h1>Review</h1>
  <Explain>
    <p>
      Everything the tool has checked, in one place: problems in the layout, how the design scores against the security checklist, what it should cost, and
      who can make it. Nothing here stops you exporting; it tells you what to expect.
    </p>
  </Explain>

  <section class="card stack">
    <div class="row">
      <h2>Design checks</h2>
      <div class="grow"></div>
      {#if fixable.length > 1}<button class="btn small" onclick={fixAll}>Apply all {fixable.length} suggested fixes</button>{/if}
    </div>
    {#if !app.fontsReady}
      <p class="muted">Loading…</p>
    {:else if !app.issues.length}
      <p><span class="chip good">No issues found</span> The layout passes every automatic check.</p>
    {:else}
      <ul class="issues">
        {#each app.issues as i (i.rule + i.message)}
          <li>
            <span class={`chip ${SEV[i.severity].chip}`}>{SEV[i.severity].label}</span>
            <div class="grow">
              <p>{i.message}</p>
              {#if app.explain && i.rationale}<p class="small muted">{i.rationale}</p>{/if}
            </div>
            <div class="row">
              {#if i.fix}<button class="btn small" onclick={() => applyFix(i)}>{i.fix.label}</button>{/if}
              <button class="btn small quiet" onclick={() => show(i)}>Show me</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="card stack">
    <div class="row">
      <h2>Security checklist</h2>
      <span class={`chip ${tierClass}`}>{TIER_LABEL[app.rating.tier]}</span>
      <span class="muted small">{app.rating.score} of 100</span>
    </div>
    <p class="small">{app.rating.headline}</p>
    <ul class="checklist">
      {#each app.rating.items as it (it.id)}
        <li class:ok={it.ok}>
          <span class="tick" aria-hidden="true">{it.ok ? '✓' : '○'}</span>
          <div class="grow">
            <p><strong>{it.title}</strong> <span class="sr-only">{it.ok ? '(met)' : '(not met)'}</span></p>
            {#if app.explain || !it.ok}<p class="small muted">{it.why}</p>{/if}
            {#if !it.ok && it.todo}<p class="small todo">{it.todo}</p>{/if}
          </div>
          {#if !it.ok}<button class="btn small" onclick={() => app.go(it.step)}>Go to {it.step === 'features' ? 'security features' : it.step}</button>{/if}
        </li>
      {/each}
    </ul>
    <p class="small muted">
      A printed card on its own gives limited assurance: studies show people miss a sizeable share of fake photo IDs, and US federal guidance (FIPS 201-3)
      no longer treats a visual check as authentication. The strongest protection is a credential that readers verify electronically, backed by printed
      features that staff are trained to check.
    </p>
  </section>

  <section class="card stack">
    <h2>Cost estimate</h2>
    <div class="tablewrap">
      <table class="cost">
        <thead><tr><th>Item</th><th class="r">Per card</th><th class="r">One-off</th><th>Basis and notes</th></tr></thead>
        <tbody>
          {#each app.price.lines as l (l.id)}
            <tr>
              <th scope="row">{l.label}</th>
              <td class="r">{l.perCard ? formatMoney(l.perCard, { perCard: true }) : l.setup ? '' : 'Quote only'}</td>
              <td class="r">{l.setup ? formatMoney(l.setup) : ''}</td>
              <td class="small muted">{[l.perCard && l.perCard.high === 0 && !l.setup ? 'No separate charge: part of the artwork or the normal process' : l.perCard ? BASIS_LABEL[l.perCard.basis] : l.setup ? BASIS_LABEL[l.setup.basis] : '', l.note].filter(Boolean).join('. ')}</td>
            </tr>
          {/each}
        </tbody>
        <tfoot>
          <tr><th scope="row">Per card</th><td class="r">{app.price.perCard.high > 0 ? formatMoney(app.price.perCard, { perCard: true }) : app.price.unpriced ? 'Quote only' : '$0.00'}</td><td class="r">{app.price.setup.high > 0 ? formatMoney(app.price.setup) : ''}</td><td></td></tr>
          <tr class="total">
            <th scope="row">Total for {app.price.quantity === 1 ? '1 card' : `${app.price.quantity.toLocaleString()} cards`}</th>
            <td class="r" colspan="2">{app.price.total.high > 0 ? formatMoney(app.price.total) : app.price.unpriced ? 'Quote only' : '$0'}</td>
            <td class="small">{formatMoney(app.price.effectivePerCard, { perCard: true })} per card with one-off costs spread{#if app.price.unpriced}. Excludes {app.price.unpriced} quote-only item{app.price.unpriced > 1 ? 's' : ''}{/if}</td>
          </tr>
          {#if app.price.hardware}
            <tr><th scope="row">Printer purchase</th><td class="r" colspan="2">{formatMoney(app.price.hardware)}</td><td class="small muted">Not included in the total</td></tr>
          {/if}
        </tfoot>
      </table>
    </div>
    <p class="small muted">US dollars, from price research dated {app.price.asOf}. A planning estimate, not a quotation. {app.price.caveats.join(' ')}</p>
  </section>

  <section class="card stack">
    <h2>Who can make this design</h2>
    {#if app.fit}
      <div class={`route ${app.fit.blockers.length ? 'bad' : 'good'}`}>
        <p>
          <strong>{app.fit.label}</strong>{#if app.twoStage}, with <strong>{app.siteSpec.label}</strong> adding names and photos on site,{/if}
          {#if app.fit.blockers.length}cannot make the design as it stands:{:else}can make this design.{/if}
        </p>
        {#if app.fit.blockers.length}<ul class="why">{#each app.fit.blockers as b (b)}<li>{b}</li>{/each}</ul>{/if}
        {#if app.fit.cautions.length}<ul class="why caution">{#each app.fit.cautions as c (c)}<li>{c}</li>{/each}</ul>{/if}
        {#if app.fit.blockers.length}<p class="small">Remove those features, or choose a route from the lists below.</p>{/if}
      </div>
    {:else}
      <p class="small muted">You have not chosen a production route. These lists show every printer and supplier in the database that could produce the design.</p>
    {/if}

    <details open={!app.fit || app.fit.blockers.length > 0}>
      <summary>Desktop printers: {okPrinters.length} of {app.fits.printers.length} could {app.twoStage ? `add the names and photos on cards from ${app.spec.label}` : 'make it'}</summary>
      {@render fitList(okPrinters, true)}
      {#if badPrinters.length}
        <details class="inner">
          <summary>{badPrinters.length} that cannot, and why</summary>
          {@render fitList(badPrinters, false)}
        </details>
      {/if}
    </details>
    <details open={!app.fit || app.fit.blockers.length > 0}>
      <summary>Manufacturers and bureaus: {okMakers.length} of {app.fits.manufacturers.length} could make {app.twoStage ? `the cards for ${app.siteSpec.label} to finish` : 'it'} ({sureMakers} list everything publicly)</summary>
      {@render fitList(okMakers, true)}
      {#if badMakers.length}
        <details class="inner">
          <summary>{badMakers.length} that cannot, and why</summary>
          {@render fitList(badMakers, false)}
        </details>
      {/if}
    </details>
    <p class="small muted">“Could” means nothing in the published information rules it out. Most suppliers do not publish a full list of what they offer, so each entry says what to ask. Ranges change; confirm before ordering.</p>
  </section>
</div>

<style>
  .issues,
  .checklist,
  .fits,
  .why {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }
  .issues li,
  .checklist li {
    display: flex;
    gap: 0.7rem;
    align-items: flex-start;
    padding: 0.6rem 0.2rem;
    border-top: 1px solid var(--line-2);
    flex-wrap: wrap;
  }
  .issues li:first-child,
  .checklist li:first-child {
    border-top: 0;
  }
  .issues .grow,
  .checklist .grow {
    min-width: 240px;
    flex: 1;
  }
  .tick {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--line-2);
    color: var(--muted);
    font-weight: 700;
    flex: none;
  }
  .ok .tick {
    background: var(--good-soft);
    color: var(--good);
  }
  .todo {
    color: var(--warn);
    font-weight: 600;
  }
  .tablewrap {
    overflow-x: auto;
  }
  table.cost {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
  }
  .cost th,
  .cost td {
    padding: 0.4rem 0.5rem;
    border-top: 1px solid var(--line-2);
    text-align: left;
    vertical-align: top;
  }
  .cost thead th {
    border-top: 0;
    font-size: 0.76rem;
    color: var(--muted);
  }
  .cost tbody th,
  .cost tfoot th {
    font-weight: 400;
  }
  .cost .r {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .cost tfoot th,
  .cost tfoot td {
    font-weight: 600;
  }
  .cost .total th,
  .cost .total td {
    border-top: 2px solid var(--ink-2);
    font-size: 1rem;
  }
  .route {
    padding: 0.7rem 0.9rem;
    border-radius: var(--radius);
    display: grid;
    gap: 0.4rem;
  }
  .route.good {
    background: var(--good-soft);
  }
  .route.bad {
    background: var(--bad-soft);
  }
  details > summary {
    cursor: pointer;
    font-weight: 600;
    min-height: 32px;
  }
  details.inner {
    margin-top: 0.6rem;
  }
  details.inner > summary {
    color: var(--muted);
    font-size: 0.88rem;
  }
  .fits {
    margin-top: 0.4rem;
    gap: 0.3rem;
  }
  .fits > li {
    padding: 0.4rem 0.5rem;
    border-radius: 8px;
    background: var(--surface-2);
    font-size: 0.9rem;
  }
  .why {
    gap: 0.15rem;
    padding-left: 1rem;
    list-style: disc;
    font-size: 0.84rem;
    color: var(--bad);
  }
  .why.caution {
    color: var(--warn);
  }
</style>
