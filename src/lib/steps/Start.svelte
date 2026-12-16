<script lang="ts">
  import { feature as featureById, guidanceFor, levels, manufacturers, printers, ROUTE_CLASS_HELP, ROUTE_CLASS_LABEL, tech as techById, type SecurityLevel } from '../data'
  import { levelById, levelInUse, levelMinQuantity } from '../engine/levels'
  import { formatMoney } from '../engine/pricing'
  import { onsiteRoute, routeSpec } from '../engine/routes'
  import type { Manufacturer, Route, RouteClass } from '../model/types'
  import { KIND_LABEL, template as templateById } from '../model/templates'
  import { app } from '../state.svelte'
  import BrandPanel from '../ui/BrandPanel.svelte'
  import Explain from '../ui/Explain.svelte'
  import Gallery from '../ui/Gallery.svelte'
  import Help from '../ui/Help.svelte'
  import OptionCard from '../ui/OptionCard.svelte'
  import Sources from '../ui/Sources.svelte'

  type Mode = 'undecided' | 'desktop' | 'supplier'
  const route = $derived(app.design.route)
  const mode = $derived<Mode>(route.kind === 'undecided' ? 'undecided' : app.spec.desktop ? 'desktop' : 'supplier')

  const DESKTOP: RouteClass[] = ['desktop-dtc', 'desktop-retransfer', 'desktop-inkjet', 'desktop-laser']
  const SUPPLIER: RouteClass[] = ['bureau', 'commercial', 'high-security']

  const printerBrands = $derived([...new Set(printers.map((p) => p.brand))].sort())
  let region = $state('any')

  function leadTime(m: Manufacturer): string {
    if (!m.leadTimeDays) return 'Not published'
    const [a, b] = m.leadTimeDays
    const span = a === b ? `${a}` : `${a}–${b}`
    if (m.leadTimeUnit === 'working') return `${span} working days`
    if (m.leadTimeUnit === 'calendar') return `${span} days (about ${Math.round(a / 7) === Math.round(b / 7) ? Math.round(a / 7) : `${Math.round(a / 7)} to ${Math.round(b / 7)}`} weeks)`
    return `${span} days (working or calendar days not stated)`
  }
  const REGION: Record<string, string> = { 'north-america': 'North America', europe: 'Europe', uk: 'United Kingdom', 'asia-pacific': 'Asia Pacific', 'latin-america': 'Latin America', 'middle-east-africa': 'Middle East and Africa', global: 'Worldwide', unknown: 'Location not stated' }
  const regions = $derived([...new Set(manufacturers.map((m) => m.region))].sort())
  const makers = $derived(manufacturers.filter((m) => region === 'any' || m.region === region || m.region === 'global'))

  function pick(r: Route) {
    app.setRoute(r)
  }

  const sameRoute = (r: Route) => JSON.stringify(r) === JSON.stringify(route)

  // A nudge, not a rule: what organisations of this size usually do.
  const suggestion = $derived.by(() => {
    const q = app.design.quantity
    if (q <= 50) return 'For a few dozen cards, an online print bureau is usually cheapest: no equipment, and you can reorder singles for new starters.'
    if (q <= 1500) return 'At this size most organisations print in-house on a desktop printer, so that new starters and replacements get a card the same day. Blank cards with the chip already inside can be bought in boxes.'
    return 'At this volume, having a manufacturer pre-print the secure background (special inks, hologram, microtext) and then adding each person’s name and photo on a desktop printer gives the best security for the money. Choose “Order from a manufacturer”, then “We do, on site”.'
  })

  const kind = $derived(app.design.kind ?? 'staff')
  const tpl = $derived(templateById(app.design.template))
  // Open the gallery for a design nobody has touched yet; afterwards it stays out of the way.
  let galleryOpen = $state(!app.canUndo && app.design.features.length === 0)

  const onsite = $derived(app.design.personalise === 'onsite')
  const siteRoute = $derived(onsiteRoute(app.design))
  const siteSpec = $derived(routeSpec(siteRoute))

  // --- Security level: one choice that sets up route, chip and features ---
  const levelNow = $derived(levels.find((l) => levelInUse(app.design, l)))
  const names = (ids: string[]) => ids.map((id) => featureById(id)?.name ?? id)
  const madeBy = (l: SecurityLevel) => (l.routes.every((r) => r.startsWith('desktop')) ? 'your own desktop card printer' : l.routes.includes('desktop-dtc') ? 'your own card printer, a print bureau or a manufacturer' : l.routes.length === 1 ? 'a high-security manufacturer' : 'a card manufacturer')
  const report = $derived(app.levelReport && levelNow?.id === app.levelReport.level ? app.levelReport : null)

  const selectedPrinter = $derived(route.kind === 'printer' ? app.spec.printer : undefined)
  const selectedMaker = $derived(route.kind === 'manufacturer' ? app.spec.manufacturer : undefined)
</script>

<div class="stack">
  <h1>Set up your badge</h1>
  <Explain>
    <p>
      Three things to settle first: what your organisation looks like, which layout to start from, and how the cards will be made. Everything here can be
      changed later, and nothing leaves this browser.
    </p>
  </Explain>

  <section class="card stack">
    <h2>Your brand</h2>
    <BrandPanel />
  </section>

  <section class="card stack">
    <div class="row">
      <h2>Starting layout</h2>
      <span class="chip">{KIND_LABEL[kind]}</span>
      {#if tpl}<span class="small muted">{tpl.label}</span>{/if}
    </div>
    {#if kind !== 'staff'}
      <details class="practice" open={app.explain}>
        <summary>Good practice for a {KIND_LABEL[kind].toLowerCase()} pass</summary>
        <ul class="plain small">
          {#each guidanceFor(kind === 'contractor' ? 'contractor' : 'visitor').filter((g) => kind !== 'temporary' || ['visitor-distinct', 'visitor-expires', 'visitor-return', 'visitor-worn'].includes(g.id)) as g (g.id)}
            <li><strong>{g.title}.</strong> {kind === 'temporary' ? g.text.replaceAll('visitor pass', 'temporary pass').replaceAll('visitor', 'holder') : g.text} <Sources sources={g.sources} /></li>
          {/each}
        </ul>
        <p class="tiny muted">The security rating in the side panel uses this list for {KIND_LABEL[kind].toLowerCase()} passes, not the staff-badge checklist.</p>
      </details>
    {/if}
    <details bind:open={galleryOpen}>
      <summary>{galleryOpen ? 'Sample cards in your brand' : 'Choose a different layout, or add a visitor or contractor pass'}</summary>
      <div class="gal"><Gallery /></div>
    </details>
  </section>

  {#if kind === 'staff' || kind === 'contractor'}
    <section class="card stack">
      <div class="row">
        <h2>How secure should it be?</h2>
        {#if levelNow}<span class="chip">{levelNow.label}</span>{/if}
      </div>
      <p class="small">
        Pick a level and the rest is set up for you: how the card is made, the chip inside it, and the security features, each put in the place this layout keeps
        for it. You can stop there, or change any single choice on the later steps.
      </p>
      <div class="levels" role="radiogroup" aria-label="Security level">
        {#each levels as l (l.id)}
          {@const min = levelMinQuantity(l)}
          <OptionCard selected={levelNow?.id === l.id} onselect={() => app.applyLevel(l.id)} title={l.label}>
            <span class="lead">{l.summary}</span>
            <span class="more">{l.description}</span>
            <span class="facts2">
              <span>Made by {madeBy(l)}</span>
              <span>{l.tech ? `Chip: ${techById(l.tech)?.name ?? l.tech}` : 'No chip'}</span>
              {#if min > 1}<span class:short={app.design.quantity < min}>From about {min.toLocaleString('en-GB')} cards</span>{/if}
            </span>
            {#if min > 1 && app.design.quantity < min}
              <span class="more short">You have asked for {app.design.quantity.toLocaleString('en-GB')} cards. Suppliers may turn a smaller order down or charge more for it.</span>
            {/if}
          </OptionCard>
        {/each}
      </div>
      {#if report}
        <p class="small done" role="status">
          Set up at {levelNow?.label}: {app.design.features.length} security features are on the design{report.tech ? `, with a ${techById(report.tech)?.name ?? report.tech} chip` : ''}.
          {#if report.route}How the cards are made is now “{ROUTE_CLASS_LABEL[report.route]}”; name your own printer or supplier below if you have one.{/if}
          {#if report.dropped.length}Taken off, because this way of making the card cannot produce {report.dropped.length === 1 ? 'it' : 'them'}: {names(report.dropped).join(', ')}.{/if}
          {#if report.tech}If your door readers use a different card technology, change the chip on the Technology step.{/if}
        </p>
      {:else if !levelNow && levelById(app.design.level)}
        <p class="small muted">This design started from {levelById(app.design.level)?.label} and has been changed since. Pick a level again to reset it.</p>
      {/if}
    </section>
  {/if}

  <h2>How will the cards be made?</h2>
  <Explain>
    <p>
      This decides what is possible. A desktop card printer and a card factory can do very different things, so choosing here means later steps only offer
      what your route can actually produce, and the files at the end come out in the right format.
    </p>
    <p>You can change this at any time. If you are not sure, leave it open and decide once you have seen the options and prices.</p>
  </Explain>

  <section class="card stack">
    <h2>The basics</h2>
    <div class="basics">
      <label class="field">
        <span>How many cards?</span>
        <input type="number" min="1" max="1000000" step="1" bind:value={app.design.quantity} onchange={() => ((app.design.quantity = Math.max(1, Math.round(app.design.quantity || 1))), app.commit())} />
      </label>
      <fieldset class="field">
        <legend class="label">Worn which way up?</legend>
        <div class="row">
          <label class="radio"><input type="radio" name="orient" checked={app.design.card.orientation === 'portrait'} onchange={() => app.setOrientation('portrait')} /> Portrait (tall)</label>
          <label class="radio"><input type="radio" name="orient" checked={app.design.card.orientation === 'landscape'} onchange={() => app.setOrientation('landscape')} /> Landscape (wide)</label>
        </div>
      </fieldset>
      <fieldset class="field">
        <legend class="label">Printed on</legend>
        <div class="row">
          <label class="radio"><input type="radio" name="sides" checked={app.design.card.sides === 2} onchange={() => ((app.design.card.sides = 2), app.commit())} /> Both sides</label>
          <label class="radio"><input type="radio" name="sides" checked={app.design.card.sides === 1} onchange={() => ((app.design.card.sides = 1), app.commit())} /> Front only</label>
        </div>
      </fieldset>
    </div>
    {#if app.explain}
      <p class="small muted">
        Portrait suits badges worn on a lanyard or clip, which is most staff badges. Changing the orientation rebuilds the layout, so choose before you
        start designing. The card is the standard credit-card size (<Help term="CR80">CR80</Help>).
      </p>
    {/if}
  </section>

  <div class="stack" role="radiogroup" aria-label="Production route">
    <h3>Production route</h3>
    <p class="small suggestion"><strong>For {app.design.quantity === 1 ? '1 card' : `${app.design.quantity.toLocaleString()} cards`}:</strong> {suggestion}</p>

    <OptionCard selected={mode === 'desktop'} onselect={() => mode !== 'desktop' && pick(app.routeFor('desktop') ?? { kind: 'generic', cls: 'desktop-dtc' })} title="Print them myself on a desktop card printer">
      A machine about the size of a shoebox that prints one card at a time. Best when you issue cards regularly.
    </OptionCard>
    {#if mode === 'desktop'}
      <div class="sub stack">
        <label class="check">
          <input type="checkbox" bind:checked={app.design.ownsPrinter} onchange={() => app.commit()} />
          I already own the printer (leave its purchase price out of the estimate)
        </label>
        <label class="field">
          <span>Which printer?</span>
          <select
            value={route.kind === 'printer' ? `p:${route.id}` : route.kind === 'generic' ? `g:${route.cls}` : ''}
            onchange={(e) => {
              const v = e.currentTarget.value
              pick(v.startsWith('p:') ? { kind: 'printer', id: v.slice(2) } : { kind: 'generic', cls: v.slice(2) as RouteClass })
            }}
          >
            <optgroup label="Not chosen yet, or not listed">
              {#each DESKTOP as cls (cls)}
                <option value={`g:${cls}`}>Any {ROUTE_CLASS_LABEL[cls].toLowerCase()}</option>
              {/each}
            </optgroup>
            {#each printerBrands as brand (brand)}
              <optgroup label={brand}>
                {#each printers.filter((p) => p.brand === brand) as p (p.id)}
                  <option value={`p:${p.id}`}>{p.brand} {p.model}{p.status === 'discontinued' ? ' (discontinued)' : ''}</option>
                {/each}
              </optgroup>
            {/each}
          </select>
        </label>
        {#if app.spec.cls}
          <p class="small"><strong>{ROUTE_CLASS_LABEL[app.spec.cls]}.</strong> {ROUTE_CLASS_HELP[app.spec.cls]}</p>
        {/if}
        {#if selectedPrinter}
          <dl class="facts">
            <div><dt>Resolution</dt><dd>{selectedPrinter.dpi} dpi</dd></div>
            <div><dt>Edge</dt><dd>{selectedPrinter.marginMm === undefined ? (app.spec.marginMm > 0 ? `Not published; ${app.spec.marginMm} mm unprinted border assumed` : 'Not published; assumed to print over the edge') : selectedPrinter.marginMm > 0 ? `${selectedPrinter.marginMm} mm unprinted border` : selectedPrinter.cls === 'desktop-retransfer' ? 'Prints over the edge' : 'Prints to the edge; a hairline border can show'}</dd></div>
            <div><dt>Printer price</dt><dd>{formatMoney(selectedPrinter.price)}</dd></div>
            <div><dt>Supplies per card</dt><dd>{formatMoney(selectedPrinter.costPerCard, { perCard: true })}</dd></div>
          </dl>
          {#if selectedPrinter.notes}<p class="small muted">{selectedPrinter.notes}</p>{/if}
          <Sources sources={selectedPrinter.sources} />
        {/if}
      </div>
    {/if}

    <OptionCard selected={mode === 'supplier'} onselect={() => mode !== 'supplier' && pick(app.routeFor('supplier') ?? { kind: 'generic', cls: app.design.quantity <= 100 ? 'bureau' : 'commercial' })} title="Order from a manufacturer or print bureau">
      You send files; they send cards. Needed for holograms, special inks and anything else a desktop printer cannot do.
    </OptionCard>
    {#if mode === 'supplier'}
      <div class="sub stack">
        <div class="row">
          <label class="field grow">
            <span>Which supplier?</span>
            <select
              value={route.kind === 'manufacturer' ? `m:${route.id}` : route.kind === 'generic' ? `g:${route.cls}` : ''}
              onchange={(e) => {
                const v = e.currentTarget.value
                pick(v.startsWith('m:') ? { kind: 'manufacturer', id: v.slice(2) } : { kind: 'generic', cls: v.slice(2) as RouteClass })
              }}
            >
              <optgroup label="Not chosen yet, or not listed">
                {#each SUPPLIER as cls (cls)}
                  <option value={`g:${cls}`}>Any {ROUTE_CLASS_LABEL[cls].toLowerCase()}</option>
                {/each}
              </optgroup>
              {#each SUPPLIER as cls (cls)}
                {@const list = makers.filter((m) => m.cls === cls)}
                {#if list.length}
                  <optgroup label={ROUTE_CLASS_LABEL[cls] + 's'}>
                    {#each list as m (m.id)}
                      <option value={`m:${m.id}`}>{m.name} ({m.country})</option>
                    {/each}
                  </optgroup>
                {/if}
              {/each}
            </select>
          </label>
          <label class="field">
            <span>Region</span>
            <select bind:value={region}>
              <option value="any">Anywhere</option>
              {#each regions as r (r)}
                <option value={r}>{REGION[r] ?? r}</option>
              {/each}
            </select>
          </label>
        </div>
        {#if app.spec.cls}
          <p class="small"><strong>{ROUTE_CLASS_LABEL[app.spec.cls]}.</strong> {ROUTE_CLASS_HELP[app.spec.cls]}</p>
        {/if}
        {#if selectedMaker}
          <p class="small">{selectedMaker.summary} <a href={selectedMaker.url} target="_blank" rel="noopener noreferrer">Website</a></p>
          <dl class="facts">
            <div><dt>Minimum order</dt><dd>{selectedMaker.moq ? selectedMaker.moq.toLocaleString() + (selectedMaker.moq === 1 ? ' card' : ' cards') : 'Not published'}</dd></div>
            <div><dt>Lead time</dt><dd>{leadTime(selectedMaker)}</dd></div>
            <div><dt>Artwork files</dt><dd>{selectedMaker.artwork.formats.join(', ') || 'Not published'}</dd></div>
            {#if selectedMaker.mentions?.length}
              <div><dt>Also mentions</dt><dd>{selectedMaker.mentions.join(', ')}. Not described on the pages read: ask for details.</dd></div>
            {/if}
            <div><dt>Bleed / safe margin</dt><dd>{app.spec.bleedMm} mm / {app.spec.safeMm} mm{selectedMaker.artwork.published ? '' : ' (our defaults)'}</dd></div>
          </dl>
          {#if !selectedMaker.artwork.published}
            <p class="small muted">This supplier does not publish artwork requirements, so the export uses the settings nearly every card maker accepts. Confirm with them before ordering.</p>
          {:else if selectedMaker.artwork.notes}
            <p class="small muted">{selectedMaker.artwork.notes}</p>
          {/if}
          <Sources sources={selectedMaker.sources} />
        {/if}

        <fieldset class="field who">
          <legend class="label">Who adds each person’s name and photo?</legend>
          <label class="radio">
            <input type="radio" name="personalise" checked={!onsite} onchange={() => app.setPersonalise('supplier')} />
            <span><strong>The supplier.</strong> You send a list and photos, and finished cards come back.</span>
          </label>
          <label class="radio">
            <input type="radio" name="personalise" checked={onsite} onchange={() => app.setPersonalise('onsite')} />
            <span><strong>We do, on site.</strong> The supplier delivers cards with the design but no names. You add the name, role and photo on your own card printer when someone joins.</span>
          </label>
        </fieldset>
        {#if onsite}
          <div class="sub stack">
            {#if app.explain}
              <p class="small muted">
                The factory print carries the parts a desktop printer cannot make (fine line patterns, special inks, a hologram), and a new starter still gets
                a card the same day. The design needs a blank space wherever a name or photo will go, because a card printer’s colour ribbon has no white: white
                is the bare card. The Layout step lets you see the two stages separately, and the checks point out anything that will not work.
              </p>
            {/if}
            <label class="check">
              <input type="checkbox" bind:checked={app.design.ownsPrinter} onchange={() => app.commit()} />
              We already own the printer (leave its purchase price out of the estimate)
            </label>
            <label class="field">
              <span>Which printer will add the names and photos?</span>
              <select
                value={siteRoute.kind === 'printer' ? `p:${siteRoute.id}` : siteRoute.kind === 'generic' ? `g:${siteRoute.cls}` : ''}
                onchange={(e) => {
                  const v = e.currentTarget.value
                  app.setOnsite(v.startsWith('p:') ? { kind: 'printer', id: v.slice(2) } : { kind: 'generic', cls: v.slice(2) as RouteClass })
                }}
              >
                <optgroup label="Not chosen yet, or not listed">
                  {#each DESKTOP as cls (cls)}
                    <option value={`g:${cls}`}>Any {ROUTE_CLASS_LABEL[cls].toLowerCase()}</option>
                  {/each}
                </optgroup>
                {#each printerBrands as brand (brand)}
                  <optgroup label={brand}>
                    {#each printers.filter((p) => p.brand === brand) as p (p.id)}
                      <option value={`p:${p.id}`}>{p.brand} {p.model}{p.status === 'discontinued' ? ' (discontinued)' : ''}</option>
                    {/each}
                  </optgroup>
                {/each}
              </select>
            </label>
            {#if siteSpec.cls}
              <p class="small"><strong>{ROUTE_CLASS_LABEL[siteSpec.cls]}.</strong> {ROUTE_CLASS_HELP[siteSpec.cls]}</p>
            {/if}
            {#if siteSpec.printer}
              <dl class="facts">
                <div><dt>Resolution</dt><dd>{siteSpec.printer.dpi} dpi</dd></div>
                <div><dt>Printer price</dt><dd>{formatMoney(siteSpec.printer.price)}</dd></div>
                <div><dt>Supplies per card</dt><dd>{formatMoney(siteSpec.printer.costPerCard, { perCard: true })}</dd></div>
              </dl>
              <Sources sources={siteSpec.printer.sources} />
            {/if}
            <ul class="plain small">
              {#each guidanceFor('shell') as g (g.id)}
                <li><strong>{g.title}.</strong> {g.text} <Sources sources={g.sources} /></li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    {/if}

    <OptionCard selected={mode === 'undecided'} onselect={() => pick({ kind: 'undecided' })} title="Not sure yet">
      Design first and decide later. Every option stays available, and the summary shows which printers and suppliers can still make your design as you
      add to it.
    </OptionCard>
  </div>
</div>

<style>
  .levels {
    display: grid;
    gap: 0.6rem;
  }
  .lead {
    display: block;
    font-weight: 600;
  }
  .more {
    display: block;
    margin-top: 0.2rem;
  }
  .facts2 {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 0.4rem;
    margin-top: 0.5rem;
    font-size: 0.8rem;
  }
  .facts2 span {
    border: 1px solid var(--line, currentColor);
    border-radius: 999px;
    padding: 0.05rem 0.55rem;
    opacity: 0.9;
  }
  .short {
    color: var(--warn);
  }
  .done {
    border-left: 3px solid var(--accent);
    padding-left: 0.6rem;
    margin: 0;
  }
  .who {
    display: grid;
    gap: 0.4rem;
  }
  .who .radio {
    align-items: flex-start;
  }
  .basics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 1rem;
    align-items: start;
  }
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 0.25rem;
  }
  .radio,
  .check {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 36px;
    font-size: 0.92rem;
    cursor: pointer;
  }
  .suggestion {
    padding: 0.6rem 0.8rem;
    border: 1px dashed var(--line);
    border-radius: 8px;
    background: var(--surface);
    max-width: 80ch;
  }
  .sub {
    margin: -0.3rem 0 0.2rem 1.2rem;
    padding: 0.9rem 1rem;
    border-left: 3px solid var(--accent);
    background: var(--surface);
    border-radius: 0 var(--radius) var(--radius) 0;
  }
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 0.5rem 1rem;
    margin: 0;
  }
  .facts dt {
    font-size: 0.75rem;
    color: var(--muted);
    font-weight: 600;
  }
  .facts dd {
    margin: 0;
    font-size: 0.9rem;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    font-size: 0.92rem;
  }
  .gal {
    padding-top: 0.8rem;
  }
  .practice ul {
    display: grid;
    gap: 0.5rem;
    padding-top: 0.6rem;
  }
</style>
