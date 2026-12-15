<script lang="ts">
  // Always-visible running summary: what the card looks like, how secure it is, what it costs
  // and who can make it. Every choice in every step updates it immediately.
  import { BASIS_LABEL, formatMoney, headline } from '../engine/pricing'
  import { TIER_LABEL } from '../engine/security'
  import { app } from '../state.svelte'
  import CardPreview from './CardPreview.svelte'
  import Help from './Help.svelte'

  let { compact = false }: { compact?: boolean } = $props()

  let side = $state<'front' | 'back'>('front')
  let uv = $state(false)
  const hasUv = $derived([...app.design.sides.front, ...app.design.sides.back].some((e) => e.layer === 'uv'))
  const errors = $derived(app.issues.filter((i) => i.severity === 'error').length)
  const warnings = $derived(app.issues.filter((i) => i.severity === 'warning').length)
  const okPrinters = $derived(app.fits.printers.filter((f) => !f.blockers.length).length)
  const okMakers = $derived(app.fits.manufacturers.filter((f) => !f.blockers.length).length)
  const tierClass = $derived({ minimal: 'bad', basic: 'warn', enhanced: 'accent', high: 'good' }[app.rating.tier])
</script>

{#if compact}
  <div class="strip" aria-label="Design summary">
    <button class="pill" onclick={() => app.go('review')}>
      <span class={`chip ${tierClass}`}>{TIER_LABEL[app.rating.tier]}</span>
      <span class="muted tiny">security</span>
    </button>
    <button class="pill" onclick={() => app.go('review')}>
      <strong>{headline(app.price)}</strong>
      <span class="muted tiny">per card</span>
    </button>
    <button class="pill" onclick={() => app.go('review')}>
      {#if errors}<span class="chip bad">{errors} to fix</span>{/if}
      {#if warnings}<span class="chip warn">{warnings} to check</span>{/if}
      {#if !errors && !warnings}<span class="chip good">No issues</span>{/if}
    </button>
  </div>
{:else}
  <aside class="summary" aria-label="Design summary">
    <section class="preview">
      <div class="stage" class:landscape={app.design.card.orientation === 'landscape'}>
        <CardPreview {side} view={uv ? 'uv' : 'normal'} />
      </div>
      <div class="row tools">
        <div class="seg" role="group" aria-label="Side shown">
          <button class:on={side === 'front'} aria-pressed={side === 'front'} onclick={() => (side = 'front')}>Front</button>
          <button class:on={side === 'back'} aria-pressed={side === 'back'} onclick={() => (side = 'back')}>Back</button>
        </div>
        {#if hasUv}
          <button class="btn small" aria-pressed={uv} class:on={uv} onclick={() => (uv = !uv)}>{uv ? 'Normal light' : 'UV light'}</button>
        {/if}
      </div>
    </section>

    <section>
      <h3><Help term="Security rating" text="A checklist-based rating of how hard this card is to copy or alter. It looks at the chip technology first, then at whether the printed features cover a quick glance check, a closer check with a simple tool, and something a forger cannot make on ordinary equipment. Open Review to see every item.">Security</Help></h3>
      <div class="row">
        <span class={`chip big ${tierClass}`}>{TIER_LABEL[app.rating.tier]}</span>
        <div class="meter grow" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow={app.rating.score} aria-label="Security checklist score">
          <span style:width={`${app.rating.score}%`} class={tierClass}></span>
        </div>
      </div>
      <p class="small">{app.rating.headline}</p>
      {#if app.rating.next}
        <p class="small next"><strong>Next:</strong> {app.rating.next}</p>
      {/if}
    </section>

    <section>
      <h3><Help term="Estimated cost" text="A planning figure built from published prices and trade estimates, to compare options and sanity-check quotes. It is a range because real quotes vary by supplier, region and order size. It is not a quotation.">Estimated cost</Help></h3>
      <p class="price">
        <strong>{headline(app.price)}</strong> <span class="muted">per card</span>
      </p>
      <p class="small muted">
        {#if app.price.total.high > 0}
          {formatMoney(app.price.total)} for {app.price.quantity === 1 ? '1 card' : `${app.price.quantity.toLocaleString()} cards`}{#if app.price.setup.high > 0}, including {formatMoney(app.price.setup)} one-off setup{/if}{#if app.price.unpriced}, plus {app.price.unpriced} item{app.price.unpriced > 1 ? 's' : ''} with no public price{/if}. Paid to {app.spec.desktop ? 'whoever sells your cards and ribbons' : app.twoStage ? 'the supplier, plus your own supplies on site' : 'the supplier'}.
        {:else}
          No public prices for this combination. Ask suppliers for quotes.
        {/if}
      </p>
      {#if app.price.hardware}
        <p class="small muted">Plus printer: {formatMoney(app.price.hardware)}</p>
      {/if}
      <details>
        <summary>How this is worked out</summary>
        <table>
          <tbody>
            {#each app.price.lines as l (l.id)}
              <tr>
                <th scope="row">{l.label}</th>
                <td>
                  {#if l.perCard}{formatMoney(l.perCard, { perCard: true })}{/if}
                  {#if l.setup}<span class="muted">{l.perCard ? ' + ' : ''}{formatMoney(l.setup)} setup</span>{/if}
                  {#if !l.perCard && !l.setup}<span class="muted">Quote only</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <p class="tiny muted">{BASIS_LABEL[app.price.effectivePerCard.basis]}. Prices as of {app.price.asOf}. {app.price.caveats.join(' ')}</p>
      </details>
    </section>

    <section>
      <h3>Who can make it</h3>
      <p class="small">
        {#if app.design.route.kind === 'undecided'}
          <span class="muted">No route chosen yet.</span>
        {:else}
          <strong>{app.spec.label}</strong>{#if app.twoStage}, then names and photos added on site with <strong>{app.siteSpec.label}</strong>{/if}
          {#if app.fit?.blockers.length}
            <span class="chip bad">{app.fit.blockers.length} conflict{app.fit.blockers.length > 1 ? 's' : ''}</span>
          {:else if app.fit?.cautions.length}
            <button class="chip warn asbtn" onclick={() => app.go('review')}>{app.fit.cautions.length} thing{app.fit.cautions.length > 1 ? 's' : ''} to confirm</button>
          {:else}
            <span class="chip good">Can make this</span>
          {/if}
        {/if}
      </p>
      <p class="small muted">
        {okPrinters} of {app.fits.printers.length} printers and {okMakers} of {app.fits.manufacturers.length} suppliers in the database could produce this design. <button class="linkish" onclick={() => app.go('review')}>See which</button>
      </p>
    </section>

    <section>
      <h3>Checks</h3>
      <div class="row">
        {#if errors}<span class="chip bad">{errors} to fix</span>{/if}
        {#if warnings}<span class="chip warn">{warnings} to check</span>{/if}
        {#if !errors && !warnings}<span class="chip good">No issues found</span>{/if}
        <button class="btn small quiet" onclick={() => app.go('review')}>Open review</button>
      </div>
    </section>
  </aside>
{/if}

<style>
  .summary {
    display: grid;
    gap: 0;
    align-content: start;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    overflow: hidden;
  }
  section {
    display: grid;
    gap: 0.4rem;
    padding: 0.85rem 1rem;
    border-top: 1px solid var(--line-2);
  }
  section:first-child {
    border-top: 0;
  }
  h3 {
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .preview {
    background: var(--surface-2);
  }
  .stage {
    width: 58%;
    margin: 0.3rem auto 0.2rem;
  }
  .stage.landscape {
    width: 88%;
  }
  .tools {
    justify-content: center;
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
  }
  .seg button {
    min-height: 30px;
    padding: 0.15rem 0.7rem;
    border: 0;
    background: var(--surface);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
  }
  .seg button.on,
  .btn.on {
    background: var(--accent);
    color: var(--accent-ink);
    border-color: var(--accent);
  }
  .chip.big {
    font-size: 0.85rem;
    padding: 0.2rem 0.7rem;
  }
  .meter {
    height: 8px;
    border-radius: 999px;
    background: var(--line-2);
    overflow: hidden;
    min-width: 60px;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s;
  }
  .meter .bad {
    background: var(--bad);
  }
  .meter .warn {
    background: var(--warn);
  }
  .meter .accent {
    background: var(--accent);
  }
  .meter .good {
    background: var(--good);
  }
  .next {
    color: var(--ink-2);
  }
  .price strong {
    font-size: 1.35rem;
    letter-spacing: -0.01em;
  }
  details summary {
    cursor: pointer;
    font-size: 0.82rem;
    color: var(--accent);
    font-weight: 600;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 0.4rem 0;
    font-size: 0.8rem;
  }
  th {
    text-align: left;
    font-weight: 400;
    padding: 0.2rem 0.4rem 0.2rem 0;
    vertical-align: top;
  }
  td {
    text-align: right;
    padding: 0.2rem 0;
    white-space: nowrap;
    vertical-align: top;
    font-variant-numeric: tabular-nums;
  }
  tr + tr th,
  tr + tr td {
    border-top: 1px solid var(--line-2);
  }
  .strip {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 34px;
    padding: 0.2rem 0.7rem;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    cursor: pointer;
    font-size: 0.85rem;
  }
  .pill:hover {
    border-color: var(--ink-2);
  }
  .linkish {
    border: 0;
    padding: 0;
    background: none;
    color: var(--accent);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    text-decoration: underline;
  }
  .asbtn {
    min-height: 24px;
    border: 0;
    cursor: pointer;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
  }
</style>
