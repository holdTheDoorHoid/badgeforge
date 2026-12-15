<script lang="ts">
  import { tech as techById, techs } from '../data'
  import { formatMoney } from '../engine/pricing'
  import { techAvailability } from '../engine/routes'
  import type { CredentialTech, Material, Verdict } from '../model/types'
  import { app } from '../state.svelte'
  import Explain from '../ui/Explain.svelte'
  import Help from '../ui/Help.svelte'
  import OptionCard from '../ui/OptionCard.svelte'
  import Sources from '../ui/Sources.svelte'

  let query = $state('')
  let showAvoid = $state(false)

  const VERDICT: Record<Verdict, { label: string; chip: string; icon: string; blurb: string }> = {
    recommended: { label: 'Recommended', chip: 'good', icon: '✓', blurb: 'Current technology with no known practical way to copy a card.' },
    conditional: { label: 'Acceptable with conditions', chip: 'warn', icon: '!', blurb: 'Sound if set up correctly. Read the conditions before you buy.' },
    avoid: { label: 'Avoid for new cards', chip: 'bad', icon: '✕', blurb: 'Can be copied cheaply. Listed because many sites still have readers for them.' },
  }
  const BAND: Record<string, string> = {
    '125kHz': '125 kHz proximity',
    '13.56MHz': '13.56 MHz smart card',
    UHF: 'UHF long range',
    mobile: 'Phone or watch',
    contact: 'Contact chip',
    magstripe: 'Magnetic stripe',
    none: 'No electronics',
  }

  const matches = (t: CredentialTech) => {
    const q = query.trim().toLowerCase()
    return !q || [t.name, t.vendor, t.standard, t.band, ...(t.knownIssues.map((k) => k.summary))].some((s) => s.toLowerCase().includes(q))
  }
  const group = (v: Verdict) => techs.filter((t) => t.verdict === v && matches(t))
  const selected = $derived(app.design.techs.map(techById).filter((t): t is CredentialTech => !!t))
  const weak = $derived(selected.filter((t) => t.verdict === 'avoid' || (t.verdict === 'conditional' && t.strength < 4)))
  const avoidOpen = $derived(showAvoid || !!query.trim() || selected.some((t) => t.verdict === 'avoid'))

  const MATERIALS: { id: Material; label: string; help: string }[] = [
    { id: 'pvc', label: 'PVC', help: 'The standard card plastic. Cheapest, prints well, lasts two to three years of daily wear.' },
    { id: 'composite', label: 'Composite (PVC/PET)', help: 'PVC with a polyester core. Survives the heat of lamination and retransfer printing without warping, and lasts longer.' },
    { id: 'polycarbonate', label: 'Polycarbonate', help: 'Layers fused into one solid body that cannot be peeled apart. Personalised by laser engraving. Used for passports and national ID cards.' },
    { id: 'petg', label: 'PETG', help: 'A chlorine-free alternative to PVC with similar print quality.' },
    { id: 'teslin', label: 'Teslin', help: 'A synthetic paper sealed inside a laminate pouch. Common for older driving licences.' },
    { id: 'eco', label: 'Recycled or bio-based', help: 'Recycled PVC, PLA or paper-based boards. Good for visitor passes; fewer security options and a shorter life.' },
  ]
</script>

{#snippet techCard(t: CredentialTech)}
  {@const on = app.design.techs.includes(t.id)}
  {@const v = VERDICT[t.verdict]}
  {@const avail = techAvailability(t, app.design.route)}
  <div class="item">
    <OptionCard role="checkbox" selected={on} onselect={() => app.toggleTech(t.id)} title={t.name}>
      {#snippet badge()}
        <span class={`chip ${v.chip}`}><span aria-hidden="true">{v.icon}</span> {v.label}</span>
        <span class="chip">{BAND[t.band] ?? t.band}</span>
        {#if t.status !== 'active'}<span class="chip">{t.status === 'legacy' ? 'Legacy' : 'End of life'}</span>{/if}
        {#if t.cardPrice.q100}<span class="chip">{formatMoney(t.cardPrice.q100, { perCard: true })} per card</span>{/if}
      {/snippet}
      {t.summary}
      {#if avail.state !== 'yes' || avail.note}
        <span class="avail">{avail.state === 'yes' ? '' : 'Check availability: '}{avail.note}</span>
      {/if}
    </OptionCard>
    <details class="more">
      <summary>Details and evidence</summary>
      <div class="stack">
        <dl class="facts">
          <div><dt>Maker</dt><dd>{t.vendor}</dd></div>
          <div><dt>Standard</dt><dd>{t.standard}</dd></div>
          <div><dt>Cryptography</dt><dd>{t.crypto}</dd></div>
          <div><dt>Who holds the keys</dt><dd>{t.keyModel}</dd></div>
        </dl>
        <p class="small">{t.detail}</p>
        {#if t.knownIssues.length}
          <div>
            <p class="label">What is publicly known to be broken</p>
            <ul class="issues">
              {#each t.knownIssues as k (k.summary)}
                <li>
                  {#if k.year}<strong>{k.year}:</strong>{/if}
                  {k.summary}
                  {#if k.sourceIndex !== undefined && t.sources[k.sourceIndex]}
                    <a href={t.sources[k.sourceIndex].url} target="_blank" rel="noopener noreferrer">source</a>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
        <p class="small"><span class="label">Printing and punching:</span> {t.physical.slotPunch}</p>
        <Sources sources={t.sources} />
      </div>
    </details>
  </div>
{/snippet}

<div class="stack">
  <h1>What will open the door?</h1>
  <Explain>
    <p>
      Most staff badges contain a chip and antenna that a door reader talks to by radio. <strong>This choice matters more than anything printed on the card</strong>:
      a reader checks the chip, not the artwork, and the older chip types can be copied in seconds with a pocket-sized tool sold online.
    </p>
    <p>
      The card must match your door readers. If you are buying new readers, pick from the recommended group. If you must keep existing readers, pick what
      they read and plan the move to something stronger. A badge used only for visual identification needs no chip at all.
    </p>
  </Explain>

  <section class="card stack nochip" class:on={app.design.visualOnly}>
    <label class="check">
      <input type="checkbox" checked={!!app.design.visualOnly} onchange={(e) => app.setVisualOnly(e.currentTarget.checked)} />
      <strong>No chip: a photo badge that people check by eye</strong>
    </label>
    <p class="small muted">
      Choose this if the badge will never open a door: a name badge for a shop, a small office or an event. You can skip the rest of this step.
      {#if app.design.visualOnly}
        <br />What you give up: anyone with a card printer could make a convincing copy. That is fine for showing customers and colleagues who works here, and not enough for letting someone into a locked room.
      {/if}
    </p>
  </section>

  {#if weak.length}
    <div class="alert" role="alert">
      <strong>Weak point: {weak.map((t) => t.name).join(', ')}</strong>
      <p>
        {weak.some((t) => t.verdict === 'avoid')
          ? 'A card of this type can be copied without the holder noticing, and the copy opens the same doors. Printed security features do not help, because the reader never sees them.'
          : 'This technology is only as strong as the way it is configured. Open its details and check the conditions.'}
      </p>
      {#each weak as t (t.id)}
        {#if t.upgradeTo.length}
          <p class="row">
            <span>Instead of {t.name}:</span>
            {#each t.upgradeTo as id (id)}
              {@const u = techById(id)}
              {#if u}
                <button class="btn small" onclick={() => (app.design.techs.includes(id) ? null : app.toggleTech(id))} disabled={app.design.techs.includes(id)}>
                  {app.design.techs.includes(id) ? `${u.name} added` : `Add ${u.name}`}
                </button>
              {/if}
            {/each}
          </p>
        {/if}
      {/each}
      {#if selected.length > 1}
        <p class="small">Carrying an old and a new technology on one card is a normal way to migrate, but set an end date: while readers accept the old chip, a copy of it still works.</p>
      {/if}
    </div>
  {/if}

  <label class="field search">
    <span>Find a technology (name, maker, or what is printed on your current cards)</span>
    <input type="search" bind:value={query} placeholder="for example DESFire, Seos, HID, 125 kHz" />
  </label>

  {#each ['recommended', 'conditional'] as const as v (v)}
    {@const list = group(v)}
    {#if list.length}
      <section class="stack">
        <div>
          <h2>{VERDICT[v].label}</h2>
          <p class="small muted">{VERDICT[v].blurb}</p>
        </div>
        {#each list as t (t.id)}{@render techCard(t)}{/each}
      </section>
    {/if}
  {/each}

  {#if group('avoid').length}
    <section class="stack">
      <div>
        <h2>{VERDICT.avoid.label}</h2>
        <p class="small muted">{VERDICT.avoid.blurb}</p>
      </div>
      {#if avoidOpen}
        {#each group('avoid') as t (t.id)}{@render techCard(t)}{/each}
      {:else}
        <button class="btn" onclick={() => (showAvoid = true)}>Show {group('avoid').length} older technologies (for sites with existing readers)</button>
      {/if}
    </section>
  {/if}

  {#if !techs.some(matches)}
    <p class="muted">Nothing matches “{query}”. Try the maker’s name or the frequency.</p>
  {/if}

  <section class="card stack">
    <h2>Not sure what your current cards are?</h2>
    <ul class="plain small">
      <li>Look for small print on the back of a card or on the box they came in: a product name and a part number usually identify the technology.</li>
      <li>Ask whoever maintains the door system which “card format” and “reader profile” are configured.</li>
      <li>Thick cards with a slot that will not go through a printer (“clamshell” cards) are almost always 125 kHz proximity.</li>
      <li>If a phone with NFC reacts when you hold a card to its back, the card is a 13.56 MHz type. If it does not, it is probably 125 kHz.</li>
    </ul>
  </section>

  <section class="card stack">
    <h2>Card body</h2>
    <div class="basics">
      <label class="field">
        <span><Help term="Card material" text="The plastic the card is made of. It affects durability, which printers can handle it, and which security features are possible.">Material</Help></span>
        <select bind:value={app.design.card.material} onchange={() => app.commit()}>
          {#each MATERIALS as m (m.id)}<option value={m.id}>{m.label}</option>{/each}
        </select>
        <span class="small muted">{MATERIALS.find((m) => m.id === app.design.card.material)?.help}</span>
      </label>
      <label class="field">
        <span><Help term="Lanyard slot" text="A slot punched through the card for a clip or lanyard. It removes part of the print area and can cut the antenna of a chip card, so many issuers use a badge holder instead.">Lanyard slot</Help></span>
        <select bind:value={app.design.card.slot} onchange={() => app.commit()}>
          <option value="none">No slot (use a badge holder)</option>
          <option value="short-edge">Slot on the short edge</option>
          <option value="long-edge">Slot on the long edge</option>
        </select>
        <span class="small muted">
          {app.design.card.slot === 'none' ? 'Recommended for chip cards: nothing is cut out of the card.' : 'Only punch where the card maker marks it as safe, and print before punching.'}
        </span>
      </label>
    </div>
  </section>

  <section class="card stack">
    <h2>The card is half the system</h2>
    <p class="small muted">A strong card can be undone by how the readers are set up. Raise these with your installer:</p>
    <ul class="plain small">
      <li><strong>Own your keys.</strong> Ask for keys that are unique to your organisation and different on every card (<Help term="key diversification">diversified</Help>), not the vendor’s shared defaults.</li>
      <li><strong>Switch off what you do not use.</strong> Readers that still accept an old card type can be opened with a copy of one. Disable legacy formats once migration is done.</li>
      <li><strong>Never rely on the card’s serial number alone.</strong> A reader that only checks the <Help term="UID">UID</Help> can be fooled by a blank card programmed with that number.</li>
      <li><strong>Protect the wire.</strong> Use <Help term="OSDP">OSDP</Help> with Secure Channel between reader and controller instead of <Help term="Wiegand">Wiegand</Help>, which sends card numbers unencrypted.</li>
      <li><strong>Lock down reader set-up.</strong> Keep configuration cards and encoders locked away, keep reader firmware current, and have tamper alarms monitored.</li>
      <li><strong>Add a second factor where it matters.</strong> For the most sensitive doors, pair the card with a PIN or biometric.</li>
      <li><strong>Do not print the number the chip sends.</strong> A card number can be read off a photo of a badge. If you print a serial for stock control, make it a different number.</li>
      <li><strong>Buy genuine cards.</strong> Order from an authorised channel and ask for the chip’s originality check to be used; cheap look-alike chips may not be secure.</li>
    </ul>
  </section>
</div>

<style>
  .nochip.on {
    border-color: var(--accent);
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
  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
  }
  .issues,
  .plain {
    margin: 0.2rem 0 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.35rem;
  }
  .alert {
    display: grid;
    gap: 0.45rem;
    padding: 0.85rem 1rem;
    border: 1.5px solid var(--bad);
    border-radius: var(--radius);
    background: var(--bad-soft);
  }
  .alert strong {
    color: var(--bad);
  }
  .search {
    max-width: 34rem;
  }
  .basics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1rem;
    align-items: start;
  }
</style>
