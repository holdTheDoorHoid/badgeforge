<script lang="ts">
  import type { PackageInput } from '../export/package'
  import { checkpoints } from '../export/checks'
  import { pixelSize, today } from '../export/template'
  import { download } from '../export/raster'
  import { specHtml, specMarkdown } from '../export/spec'
  import { personProblems } from '../engine/people'
  import type { Design } from '../model/types'
  import { fontsUsed } from '../render/elements'
  import { app, storedDesign } from '../state.svelte'
  import Explain from '../ui/Explain.svelte'
  import Help from '../ui/Help.svelte'

  let busy = $state<string | null>(null)
  let progress = $state('')
  let error = $state<string | null>(null)
  let done = $state<string | null>(null)
  let batch = $state(true)
  /** Leave out people whose card would print wrong (no photo, a missing letter, text that does not fit). */
  let skipUnready = $state(true)
  /** Supplier package: add the people list, photos and finished cards. */
  let withPeople = $state(true)
  /** Supplier package: a copy without the hidden checks, for comparing suppliers. */
  let tender = $state(false)
  const SAVED = 'has been handed to your browser to save. Look in your downloads folder; if it is not there, the browser may have blocked the download.'
  const unready = $derived(app.people.filter((p) => personProblems(app.design, p, app.photos, app.fontsReady ? app.fonts : null).length))
  const chip = $derived(app.design.techs.length > 0)
  /** How many people go into the files. */
  const ready = $derived(app.people.length - (skipUnready ? unready.length : 0))

  const errors = $derived(app.issues.filter((i) => i.severity === 'error').length)
  const blockers = $derived(app.fit?.blockers.length ?? 0)
  const two = $derived(app.twoStage)
  const desktop = $derived(app.spec.desktop || two)
  const pspec = $derived(two ? app.siteSpec : app.spec)
  const px = $derived(pixelSize(app.design, pspec.dpi ?? 300, pspec.printer?.canvasPx))
  const checkCount = $derived.by(() => {
    if (!app.fontsReady) return { open: 0, secret: 0 }
    const all = checkpoints(app.design, app.fonts)
    return { open: all.filter((c) => !c.restricted).length, secret: all.filter((c) => c.restricted).length }
  })
  const hasUv = $derived([...app.design.sides.front, ...app.design.sides.back].some((e) => e.layer === 'uv' && !e.hidden))

  function input(): PackageInput {
    return {
      design: $state.snapshot(app.design) as Design,
      spec: app.spec,
      rating: app.rating,
      price: app.price,
      issues: app.issues,
      fonts: app.fonts,
      people: $state.snapshot(skipUnready ? app.people.filter((p) => !unready.includes(p)) : app.people),
      photos: $state.snapshot(app.photos),
      onProgress: (m) => (progress = m),
    }
  }

  async function run(kind: 'manufacturer' | 'printer') {
    busy = kind
    error = null
    done = null
    progress = 'Starting'
    try {
      await app.ensureFonts(fontsUsed(app.design))
      // Let the "working" state paint before the heavy lifting starts.
      await new Promise((r) => setTimeout(r, 30))
      // The package builder (PDF writer, zip) is loaded only when it is first needed.
      const { manufacturerPackage, printerPackage } = await import('../export/package')
      const pkg = kind === 'manufacturer' ? await manufacturerPackage(input(), { people: withPeople, tender }) : await printerPackage(input(), { batch })
      download(pkg.name, pkg.bytes, 'application/zip')
      done = `${pkg.name} (${(pkg.bytes.length / 1024 / 1024).toFixed(1)} MB) ${SAVED}`
    } catch (e) {
      error = `The package could not be built: ${e instanceof Error ? e.message : String(e)}`
    } finally {
      busy = null
    }
  }

  // --- Checking playbook -------------------------------------------------------------------
  let paper = $state<'a4' | 'letter'>('a4')
  let withOthers = $state(true)
  /** Designs left out of the page of other passes (drafts and trial copies). */
  let leftOut = $state<string[]>([])
  const otherDesigns = $derived(app.library.filter((e) => e.id !== app.designId))
  const hologramDesigned = $derived([...app.design.sides.front, ...app.design.sides.back].some((e) => e.type === 'hologram' && !e.hidden && e.art))

  async function playbook(edition: 'guard' | 'supervisor') {
    busy = edition
    error = null
    done = null
    progress = 'Working out the checks'
    try {
      await new Promise((r) => setTimeout(r, 30))
      const [{ playbookPdf }, { resolveImage }] = await Promise.all([import('../export/playbook'), import('../export/raster')])
      const design = $state.snapshot(app.design) as Design
      const others = withOthers ? otherDesigns.filter((e) => !leftOut.includes(e.id)).map((e) => storedDesign(e.id)).filter((d): d is Design => !!d) : []
      // The page of other passes draws designs that are not open, in typefaces that may not be loaded yet.
      await app.ensureFonts([design, ...others].flatMap(fontsUsed))
      const bytes = await playbookPdf({ design, others, fonts: app.fonts, image: resolveImage, edition, paper, date: today() })
      const name = `${design.name.replace(/[^\w-]+/g, '-').toLowerCase()}-playbook-${edition}.pdf`
      download(name, bytes, 'application/pdf')
      done =
        edition === 'guard'
          ? `${name} ${SAVED} It contains none of the hidden checks.`
          : `${name} ${SAVED} It shows where the hidden checks are: store it as you would a key.`
    } catch (e) {
      error = `The playbook could not be built: ${e instanceof Error ? e.message : String(e)}`
    } finally {
      busy = null
    }
  }

  function specOnly() {
    const i = input()
    const md = specMarkdown({ design: i.design, spec: i.spec, rating: i.rating, price: i.price, issues: i.issues, files: [], date: today() })
    const name = `${app.design.name.replace(/[^\w-]+/g, '-').toLowerCase()}-specification.html`
    download(name, specHtml(md, `${app.design.name}: card specification`), 'text/html')
    done = `${name} ${SAVED}`
  }
</script>

<div class="stack">
  <h1>Export</h1>
  <Explain>
    <p>
      Choose the package that matches how the cards will be made. Each is a single zip file with a README that says which file to send or print first. You
      can come back and export again whenever the design changes.
    </p>
  </Explain>

  {#if errors || blockers}
    <div class="warnbox" role="status">
      <strong>Worth a look before you export</strong>
      <ul>
        {#if errors}<li>{errors} design problem{errors > 1 ? 's' : ''} marked “Fix”.</li>{/if}
        {#if blockers}<li>{app.spec.label}{two ? ` and ${app.siteSpec.label} between them` : ''} cannot make {blockers} of the chosen feature{blockers > 1 ? 's' : ''}.</li>{/if}
      </ul>
      <button class="btn small" onclick={() => app.go('review')}>Open review</button>
    </div>
  {/if}

  {#if unready.length}
    <div class="warnbox stack" role="status">
      <p>
        <strong>{unready.length} of {app.people.length} {app.people.length === 1 ? 'person is' : 'people are'} not ready to print.</strong>
        A missing photo prints as a grey outline, and a letter the typeface lacks prints as an empty box. The People step says what is wrong for each.
      </p>
      <label class="check"><input type="checkbox" bind:checked={skipUnready} /> Leave {unready.length === 1 ? 'that person' : `those ${unready.length} people`} out of the files</label>
      <p><button class="btn small" onclick={() => app.go('people')}>Go to People</button></p>
    </div>
  {/if}

  <div class="packs">
    <section class="card stack" class:rec={!app.spec.desktop}>
      <div class="row">
        <h2>{two ? 'For the supplier: cards without names' : 'For a manufacturer or bureau'}</h2>
        {#if !app.spec.desktop && app.design.route.kind !== 'undecided'}<span class="chip accent">{two ? 'Stage 1' : 'Matches your route'}</span>{/if}
      </div>
      {#if two}
        <p class="small">The press artwork leaves out names, photos and anything else marked as added on site. Their areas are outlined on the guide layer so the supplier keeps them clear.</p>
      {/if}
      <ul class="plain small">
        <li><strong>Press artwork (PDF)</strong>: <Help term="CMYK">CMYK</Help>, text and shapes as vector outlines, {app.spec.desktop ? 3 : app.spec.bleedMm} mm <Help term="Bleed">bleed</Help>, crop marks, <Help term="Outlined fonts">fonts outlined</Help></li>
        <li><strong>Special inks as <Help term="Spot colour">spot colours</Help></strong> on named layers{hasUv ? ' (your UV artwork is included)' : ''}</li>
        <li><strong>Layered guide (PDF)</strong>: {two ? 'a sample of the on-site print' : 'sample data'} plus a non-printing layer with cut line, safe area and chip positions</li>
        <li><strong>SVG artwork and PNG proofs</strong>{hasUv ? ', including a UV-light simulation' : ''}</li>
        <li><strong>Specification sheet</strong>: card build, technology, feature briefs, colours, photo and data requirements, questions to ask</li>
        <li>{#if two}The editable design file{:else}<strong>Data template</strong> (CSV) and the editable design file{/if}</li>
        <li>Your <strong>security checklist and cost estimate</strong> in a separate folder, kept out of what the supplier sees</li>
      </ul>
      {#if !two && ready}
        <label class="check">
          <input type="checkbox" bind:checked={withPeople} disabled={tender} />
          Include your list of {ready} {ready === 1 ? 'person' : 'people'}, their photos and a finished card for each
        </label>
        {#if withPeople && !tender}<p class="small muted">For a supplier or bureau that prints the names. Those files contain personal data: send them only by a method you both trust.</p>{/if}
      {:else if !two && app.people.length}
        <p class="small muted">None of your people are ready to print yet, so the package will not include them. The People step says what each one needs.</p>
      {:else if !two}
        <p class="small muted">If the supplier prints the names, load your list and photos in the People step first: the package can then include the filled-in list, the photos and a finished card for each person.</p>
      {/if}
      {#if checkCount.secret}
        <label class="check">
          <input type="checkbox" bind:checked={tender} />
          Make a copy for comparing suppliers: leave out the {checkCount.secret === 1 ? 'hidden check' : `${checkCount.secret} hidden checks`} and the design file
        </label>
      {/if}
      <button class="btn primary" onclick={() => run('manufacturer')} disabled={!!busy || !app.fontsReady}>
        {busy === 'manufacturer' ? `Working: ${progress}…` : two ? 'Download factory package' : 'Download manufacturer package'}
      </button>
    </section>

    <section class="card stack" class:rec={desktop}>
      <div class="row">
        <h2>{two ? 'For adding names and photos on site' : 'For a desktop card printer'}</h2>
        {#if desktop}<span class="chip accent">{two ? 'Stage 2' : 'Matches your route'}</span>{/if}
      </div>
      <ul class="plain small">
        {#if two}
          <li><strong>Only what {pspec.label} adds</strong>: names, photos and other personal details, with the rest of the card left white so the factory print is untouched</li>
          <li><strong>Images</strong> at {px.w} × {px.h} pixels ({pspec.dpi ?? 300} <Help term="dpi">dpi</Help>), a <strong>black (K) panel image</strong> for text and barcodes, and a <strong>print-at-size PDF</strong></li>
          <li><strong>Alignment test</strong> to print on one pre-printed card before the real ones</li>
          <li><strong>Picture of the finished card</strong> for comparison, and the specification sheet with field positions</li>
        {:else}
          <li><strong>Card images</strong> at {px.w} × {px.h} pixels ({app.spec.dpi ?? 300} <Help term="dpi">dpi</Help>) for each side</li>
          <li><strong>Background image</strong> without any person on it, to import into your card software</li>
          <li><strong>Black (K) panel image</strong> for text and barcodes{#if hasUv}, and a <strong>UV panel image</strong>{/if}</li>
          <li><strong>Print-at-size PDF</strong> of a sample card to test colours and alignment</li>
          <li><strong>Specification sheet</strong> with field positions for your card software</li>
        {/if}
        {#if hologramDesigned}<li class="muted">Your custom hologram is not printed by a card printer. Its artwork and brief are in the manufacturer package, for the hologram maker.</li>{/if}
      </ul>
      {#if ready}
        <label class="check">
          <input type="checkbox" bind:checked={batch} />
          {two ? 'Include the names and photos' : 'Include finished cards'} for {ready === app.people.length ? 'all ' : ''}{ready} {ready === 1 ? 'person' : 'people'} (one PDF, ready to print{two ? ' onto the pre-printed cards' : ''})
        </label>
        {#if batch}<p class="small muted">That file will contain names and photos. Store and delete it as you would any personal data.</p>{/if}
      {:else}
        <p class="small muted">To get finished cards for real people, load a list and photos in the People step first.</p>
      {/if}
      <button class="btn primary" onclick={() => run('printer')} disabled={!!busy || !app.fontsReady}>
        {busy === 'printer' ? `Working: ${progress}…` : two ? 'Download on-site printing package' : 'Download printer package'}
      </button>
    </section>
  </div>

  {#if error}<p class="msg bad" role="alert">{error}</p>{/if}
  {#if done}<p class="msg good" role="status">{done}</p>{/if}

  <section class="card stack">
    <div class="row">
      <h2>Checking playbook</h2>
      <span class="chip">PDF</span>
    </div>
    <p class="small">
      A document for the people who check passes: a one-page cheat sheet, then every security feature on this card with a picture of where it is, how to
      check it, what a genuine card shows and what gives a copy away. It is written from your design, so it always matches the card.
    </p>
    <ul class="plain small">
      <li><strong>{checkCount.open} checks</strong> for everyone: the quick ones first, then the closer checks with a UV lamp or magnifier</li>
      <li>
        <strong>{checkCount.secret} hidden {checkCount.secret === 1 ? 'check' : 'checks'}</strong> for supervisors only
        {#if !checkCount.secret}<span class="muted">(add a <Help term="Deliberate error">deliberate error</Help> to the microtext or a secret mark in the Layout step)</span>{/if}
      </li>
      <li>Signs of tampering, what to do when a check fails, and the sources the advice rests on</li>
    </ul>
    <div class="row opts">
      <label class="field inline">
        <span>Paper</span>
        <select bind:value={paper}><option value="a4">A4</option><option value="letter">US Letter</option></select>
      </label>
      {#if otherDesigns.length}
        <label class="check"><input type="checkbox" bind:checked={withOthers} /> Include a page showing the other passes in use at this site</label>
      {/if}
    </div>
    {#if otherDesigns.length && withOthers}
      <fieldset class="others small">
        <legend>Which of your other designs are real passes? Untick drafts and trial copies.</legend>
        {#each otherDesigns as e (e.id)}
          <label class="check"><input type="checkbox" checked={!leftOut.includes(e.id)} onchange={(ev) => (leftOut = ev.currentTarget.checked ? leftOut.filter((x) => x !== e.id) : [...leftOut, e.id])} /> {e.name}</label>
        {/each}
      </fieldset>
    {/if}
    <div class="row">
      <button class="btn primary" onclick={() => playbook('guard')} disabled={!!busy || !app.fontsReady}>{busy === 'guard' ? `Working: ${progress}…` : 'Download guard copy'}</button>
      <button class="btn" onclick={() => playbook('supervisor')} disabled={!!busy || !app.fontsReady}>{busy === 'supervisor' ? `Working: ${progress}…` : 'Download supervisor copy'}</button>
    </div>
    <p class="small muted">
      The guard copy is safe to keep at a desk: its pictures are drawn without the hidden checks, so nothing can be found by enlarging them. The supervisor
      copy gives their exact positions. Print few, number them, and keep them locked away.
    </p>
  </section>

  <section class="card stack">
    <h2>Other downloads</h2>
    <div class="row">
      <button class="btn" onclick={specOnly}>Specification sheet only</button>
      <button class="btn" onclick={() => download(`${app.design.name.replace(/[^\w-]+/g, '-').toLowerCase()}.badgeforge.json`, JSON.stringify($state.snapshot(app.design), null, 1), 'application/json')}>Design file (to edit later)</button>
    </div>
  </section>

  <section class="card stack">
    <h2>After you export</h2>
    <ol class="plain small">
      <li><strong>Get a physical proof.</strong> Screens cannot show special inks, holograms or exact colour. Approve a printed sample before the full run.</li>
      {#if chip}<li><strong>Settle the chip details in writing:</strong> exact product, who holds the keys, who encodes the cards, what is encoded, and how card numbers are delivered.</li>{/if}
      <li><strong>Brief the people who will check badges.</strong> A feature nobody knows to look for protects nothing. One page with photos of what to check is enough.</li>
      {#if desktop}<li><strong>Control the blanks.</strong> Keep unissued cards, ribbons and holographic film locked up and counted; used ribbons hold a readable image of every card printed.</li>{/if}
      <li><strong>Plan the end of each card:</strong> an expiry date, a return process{chip ? ', and prompt removal from the door system when someone leaves' : ' for when someone leaves'}.</li>
    </ol>
  </section>
</div>

<style>
  .others {
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 0.5rem 0.75rem;
    display: grid;
    gap: 0.25rem;
  }
  .packs {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 1rem;
    align-items: start;
  }
  .card.rec {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .plain {
    margin: 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.4rem;
  }
  .card .btn.primary {
    justify-self: start;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-height: 34px;
    font-size: 0.9rem;
    cursor: pointer;
  }
  .warnbox {
    display: grid;
    gap: 0.35rem;
    justify-items: start;
    padding: 0.8rem 1rem;
    border: 1.5px solid var(--warn);
    border-radius: var(--radius);
    background: var(--warn-soft);
  }
  .warnbox ul {
    margin: 0;
    padding-left: 1.1rem;
    font-size: 0.9rem;
  }
  .msg {
    padding: 0.6rem 0.9rem;
    border-radius: 8px;
    font-size: 0.92rem;
  }
  .msg.good {
    background: var(--good-soft);
    color: var(--good);
  }
  .msg.bad {
    background: var(--bad-soft);
    color: var(--bad);
  }
  .opts {
    gap: 1rem;
    align-items: center;
  }
  .field.inline {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
  }
</style>
