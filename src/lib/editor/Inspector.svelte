<script lang="ts">
  // Properties of the selected element. Every value that can be dragged on the canvas can also
  // be typed here.
  import { SYMBOLOGIES } from '../gen/barcode'
  import { EFFECT_LABEL } from '../gen/hologram'
  import { microtext } from '../gen/microtext'
  import { defaultHoloArt } from '../model/templates'
  import type { Element, HoloEffect, UvInk } from '../model/types'
  import { addedOnSite, isVariable } from '../render/elements'
  import { FONTS } from '../render/fonts'
  import FontPicker from '../ui/FontPicker.svelte'
  import { app } from '../state.svelte'
  import Help from '../ui/Help.svelte'

  let { el }: { el: Element } = $props()

  const issues = $derived(app.issues.filter((i) => i.elementId === el.id))
  const commit = () => app.commit()
  const UV: { id: UvInk; label: string }[] = [
    { id: 'UV-Blue', label: 'Blue' },
    { id: 'UV-Green', label: 'Green' },
    { id: 'UV-Yellow', label: 'Yellow' },
    { id: 'UV-Red', label: 'Red' },
  ]
  const canUv = $derived(el.type !== 'photo' && el.type !== 'image' && el.type !== 'hologram')
  const EFFECTS = Object.keys(EFFECT_LABEL) as HoloEffect[]
  const effectShort = (e: HoloEffect) => EFFECT_LABEL[e].split(':')[0]

  // How many times the microtext repeats, so the place of the deliberate error can be chosen.
  const micro = $derived(el.type === 'microtext' && app.fontsReady ? microtext(app.fonts, { text: el.text, heightMm: el.heightMm, style: el.style, w: el.w, h: el.h, deliberateError: el.deliberateError, errorAt: el.errorAt }) : null)

  /** Weights the chosen typeface has: bundled, or the user's own. */
  const weightsOf = (id: string): (400 | 600 | 700)[] => FONTS.find((f) => f.id === id)?.weights ?? app.customFonts.find((f) => f.id === id)?.weights ?? [400, 600, 700]
  /** After a change of typeface, move to the nearest weight it has. */
  function fitWeight() {
    if (el.type !== 'text') return
    const ws = weightsOf(el.font)
    if (!ws.includes(el.weight)) el.weight = [...ws].sort((a, b) => Math.abs(a - el.weight) - Math.abs(b - el.weight))[0]
  }

  /** A colour set by hand stops following the brand colours. */
  function ownColour(label: string) {
    const e = app.selected ? app.find(app.selected)?.el : null
    if (!e) return
    if (label.startsWith('Second')) delete e.tint2
    else delete e.tint
  }

  function setLayer(v: string) {
    if (v === 'uv') {
      el.layer = 'uv'
      el.uvInk ??= 'UV-Blue'
    } else {
      el.layer = v as 'art' | 'k'
      delete el.uvInk
    }
    commit()
  }

  function insertField(key: string) {
    if (el.type === 'text') el.text += `{{${key}}}`
    else if (el.type === 'barcode') el.value += `{{${key}}}`
    commit()
  }
</script>

{#snippet num(label: string, get: () => number, set: (v: number) => void, step = 0.1, min = -200, max = 400, unit = 'mm')}
  <label class="field n">
    <span>{label}</span>
    <span class="unit" data-unit={unit}>
      <input
        type="number"
        {step}
        {min}
        {max}
        value={Math.round(get() * 100) / 100}
        onchange={(e) => {
          const v = parseFloat(e.currentTarget.value)
          if (Number.isFinite(v)) {
            set(Math.min(max, Math.max(min, v)))
            commit()
          }
        }}
      />
    </span>
  </label>
{/snippet}

{#snippet colour(label: string, get: () => string, set: (v: string) => void)}
  <label class="field c">
    <span>{label}</span>
    <span class="row">
      <input type="color" value={get()} oninput={(e) => (set(e.currentTarget.value), ownColour(label))} onchange={commit} />
      <input type="text" class="hex" value={get()} onchange={(e) => (/^#[0-9a-f]{6}$/i.test(e.currentTarget.value) ? (set(e.currentTarget.value.toLowerCase()), ownColour(label), commit()) : (e.currentTarget.value = get()))} aria-label={`${label} hex value`} />
    </span>
  </label>
{/snippet}

<div class="insp stack">
  <div class="row">
    <label class="field grow">
      <span>Name</span>
      <input type="text" bind:value={el.name} onchange={commit} />
    </label>
  </div>

  {#if issues.length}
    <ul class="issues">
      {#each issues as i (i.rule + i.message)}
        <li class={i.severity}>
          <span>{i.message}</span>
          {#if i.fix}
            <button class="btn small" onclick={() => app.replaceDesign(i.fix!.apply($state.snapshot(app.design) as never))}>{i.fix.label}</button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#if el.type === 'text'}
    <label class="field">
      <span>Text</span>
      <textarea rows="3" bind:value={el.text} onchange={commit}></textarea>
    </label>
    <label class="field">
      <span><Help term="Variable data">Insert a personal field</Help></span>
      <select onchange={(e) => (e.currentTarget.value && insertField(e.currentTarget.value), (e.currentTarget.value = ''))}>
        <option value="">Choose a field…</option>
        {#each app.design.fields.filter((f) => f.kind !== 'photo') as f (f.key)}<option value={f.key}>{f.label}</option>{/each}
      </select>
    </label>
    <FontPicker value={el.font} compact onpick={(id) => ((el.font = id), fitWeight(), commit())} />
    <div class="grid2">
      <label class="field">
        <span>Weight</span>
        <select value={el.weight} onchange={(e) => ((el.weight = +e.currentTarget.value as 400 | 600 | 700), commit())}>
          {#each weightsOf(el.font) as w (w)}<option value={w}>{w === 400 ? 'Regular' : w === 600 ? 'Semibold' : 'Bold'}</option>{/each}
        </select>
      </label>
      {@render num('Size', () => el.size, (v) => (el.size = v), 0.5, 2, 72, 'pt')}
      <label class="field">
        <span>Align</span>
        <select bind:value={el.align} onchange={commit}>
          <option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option>
        </select>
      </label>
      {@render num('Letter spacing', () => el.tracking, (v) => (el.tracking = v), 10, -50, 400, '‰')}
      {#if el.layer !== 'uv'}{@render colour('Colour', () => el.color, (v) => (el.color = v))}{/if}
    </div>
    <label class="check"><input type="checkbox" bind:checked={el.upper} onchange={commit} /> ALL CAPITALS</label>
    <label class="check"><input type="checkbox" bind:checked={el.shrink} onchange={commit} /> Shrink long text to fit (otherwise wrap)</label>
  {:else if el.type === 'photo'}
    <div class="grid2">
      <label class="field">
        <span>Shape</span>
        <select bind:value={el.shape} onchange={commit}>
          <option value="rect">Square corners</option><option value="rounded">Rounded corners</option><option value="ellipse">Oval</option>
        </select>
      </label>
      {@render num('Border', () => el.border, (v) => (el.border = v), 0.1, 0, 3)}
    </div>
    <label class="check">
      <input type="checkbox" bind:checked={el.ghost} onchange={commit} />
      <Help term="Ghost image">Ghost image (faded second copy)</Help>
    </label>
    <p class="small muted">Shows a placeholder until you add people. Aim for at least 26 × 32 mm; 27.75 × 37 mm is the size used on US federal ID cards.</p>
  {:else if el.type === 'image'}
    <label class="field">
      <span>Fit</span>
      <select bind:value={el.fit} onchange={commit}>
        <option value="contain">Show the whole image</option><option value="cover">Fill the box (crop)</option>
      </select>
    </label>
    <p class="small muted">{app.design.assets[el.asset]?.name ?? 'No image'}</p>
  {:else if el.type === 'shape'}
    <div class="grid2">
      {#if el.shape !== 'line'}
        <label class="check wide"><input type="checkbox" checked={!!el.fill} onchange={(e) => ((el.fill = e.currentTarget.checked ? '#1f4e8c' : null), commit())} /> Fill</label>
        {#if el.fill}
          {@render colour('Fill colour', () => el.fill!, (v) => (el.fill = v))}
          <label class="check wide">
            <input type="checkbox" checked={!!el.fill2} onchange={(e) => ((el.fill2 = e.currentTarget.checked ? '#f7e6df' : null), commit())} />
            <Help term="Rainbow printing">Blend into a second colour</Help>
          </label>
          {#if el.fill2}{@render colour('Second colour', () => el.fill2!, (v) => (el.fill2 = v))}{/if}
        {/if}
        {#if el.shape === 'rect'}{@render num('Corner radius', () => el.radius, (v) => (el.radius = v), 0.5, 0, 30)}{/if}
      {/if}
      <label class="check wide"><input type="checkbox" checked={!!el.stroke} onchange={(e) => ((el.stroke = e.currentTarget.checked ? '#1b1f24' : null), commit())} /> Outline</label>
      {#if el.stroke}
        {@render colour('Outline colour', () => el.stroke!, (v) => (el.stroke = v))}
        {@render num('Outline width', () => el.strokeW, (v) => (el.strokeW = v), 0.05, 0.05, 5)}
      {/if}
    </div>
  {:else if el.type === 'barcode'}
    <label class="field">
      <span>Type</span>
      <select bind:value={el.symbology} onchange={commit}>
        {#each SYMBOLOGIES as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
      </select>
      <span class="small muted">{SYMBOLOGIES.find((s) => s.id === el.symbology)?.hint}</span>
    </label>
    <label class="field">
      <span>Content</span>
      <input type="text" bind:value={el.value} onchange={commit} />
    </label>
    <label class="field">
      <span>Insert a personal field</span>
      <select onchange={(e) => (e.currentTarget.value && insertField(e.currentTarget.value), (e.currentTarget.value = ''))}>
        <option value="">Choose a field…</option>
        {#each app.design.fields.filter((f) => f.kind !== 'photo') as f (f.key)}<option value={f.key}>{f.label}</option>{/each}
      </select>
    </label>
    <p class="small muted">Encode your own card serial, never the number stored in the chip: a printed chip number helps anyone who finds or photographs the card.</p>
  {:else if el.type === 'guilloche'}
    <label class="field">
      <span><Help term="Guilloche">Pattern</Help></span>
      <select bind:value={el.style} onchange={commit}>
        <option value="rosette">Rosette</option><option value="band">Band</option><option value="border">Frame</option><option value="mesh">Fine-line mesh</option>
      </select>
    </label>
    <label class="field"><span>Interleaved curves: {el.curves}</span><input type="range" min="2" max="32" step="1" bind:value={el.curves} onchange={commit} /></label>
    <label class="field"><span>Waves: {el.waves}</span><input type="range" min="2" max="80" step="1" bind:value={el.waves} onchange={commit} /></label>
    <label class="field"><span>Depth: {Math.round(el.depth * 100)}%</span><input type="range" min="0.05" max="1" step="0.05" bind:value={el.depth} onchange={commit} /></label>
    <label class="field"><span>Weave: {el.twist}</span><input type="range" min="0" max="16" step="1" bind:value={el.twist} onchange={commit} /></label>
    <div class="grid2">
      {@render num('Line width', () => el.strokeW, (v) => (el.strokeW = v), 0.01, 0.02, 1)}
      {@render num('Variation', () => el.seed, (v) => (el.seed = Math.round(v)), 1, 0, 9999, '#')}
      {#if el.layer !== 'uv'}
        {@render colour('Colour', () => el.color, (v) => (el.color = v))}
        <label class="check wide"><input type="checkbox" checked={!!el.color2} onchange={(e) => ((el.color2 = e.currentTarget.checked ? '#c8a88f' : null), commit())} /> Alternate a second colour</label>
        {#if el.color2}{@render colour('Second colour', () => el.color2!, (v) => (el.color2 = v))}{/if}
      {/if}
    </div>
    <p class="small muted">Keep the variation number private: it is what makes your pattern different from one anybody else can generate.</p>
  {:else if el.type === 'microtext'}
    <label class="field">
      <span><Help term="Microtext">Repeated text</Help></span>
      <input type="text" bind:value={el.text} onchange={commit} />
    </label>
    <div class="grid2">
      {@render num('Letter height', () => el.heightMm, (v) => (el.heightMm = v), 0.01, 0.08, 2)}
      <label class="field">
        <span>Runs along</span>
        <select bind:value={el.style} onchange={commit}>
          <option value="line">A straight line</option><option value="wave">A wave</option><option value="border">The edge of the box</option>
        </select>
      </label>
      {#if el.layer !== 'uv'}{@render colour('Colour', () => el.color, (v) => (el.color = v))}{/if}
    </div>
    <label class="field">
      <span><Help term="Deliberate error" text="One copy of the text is spelt wrongly on purpose. A forger who retypes the text will usually ‘correct’ it, and your security staff know exactly where to look.">Deliberate error (optional)</Help></span>
      <input
        type="text"
        bind:value={el.deliberateError}
        onchange={() => {
          if (el.type === 'microtext' && el.deliberateError.trim() && !app.hasFeature('deliberate-error')) app.addFeature('deliberate-error', false)
          commit()
        }}
        placeholder="for example AUTHORISED STAFE"
      />
    </label>
    {#if el.deliberateError.trim() && micro}
      <label class="field">
        <span>Which repeat is misspelt (1 to {micro.repeats})</span>
        <input
          type="number"
          min="1"
          max={micro.repeats}
          step="1"
          value={micro.error?.index ?? 1}
          onchange={(e) => {
            const v = Math.round(+e.currentTarget.value)
            if (v >= 1) ((el.errorAt = Math.min(v, micro.repeats)), commit())
          }}
        />
      </label>
      <p class="small muted">
        The error is copy number {micro.error?.index ?? '?'} of {micro.repeats}, counting from the {el.style === 'border' ? 'top-left corner, clockwise' : 'left'}. The checking playbook (Export
        step) tells your supervisors exactly where to look; nobody else needs to know.
      </p>
    {/if}
    <p class="small muted">Smallest that prints on {app.spec.label === 'Not decided yet' ? 'a typical press' : app.spec.label}: about {app.spec.minMicrotextMm.toFixed(2)} mm.</p>
  {:else if el.type === 'pattern'}
    <label class="field">
      <span>Pattern</span>
      <select bind:value={el.style} onchange={commit}>
        <option value="anti-copy">Anti-copy (hidden word appears on copies)</option><option value="line-relief">Relief (word looks embossed)</option><option value="fine-lines">Plain fine lines</option>
      </select>
    </label>
    {#if el.style !== 'fine-lines'}
      <label class="field">
        <span>Hidden word</span>
        <input type="text" maxlength="12" bind:value={el.word} onchange={commit} />
      </label>
    {/if}
    <div class="grid2">
      {@render num('Line spacing', () => el.pitch, (v) => (el.pitch = v), 0.02, 0.12, 3)}
      {@render num('Line width', () => el.strokeW, (v) => (el.strokeW = v), 0.01, 0.02, 1)}
      {@render num('Angle', () => el.angle, (v) => (el.angle = v), 5, -90, 90, '°')}
      {#if el.layer !== 'uv'}{@render colour('Colour', () => el.color, (v) => (el.color = v))}{/if}
    </div>
  {:else if el.type === 'hologram'}
    <label class="field">
      <span>Shape</span>
      <select bind:value={el.shape} onchange={commit}>
        <option value="ellipse">Round patch</option><option value="rect">Rectangular patch</option><option value="full-face">Film over the whole card</option>
      </select>
    </label>
    {#if !el.art}
      <div class="callout">
        <p class="small"><strong>Design the hologram here</strong>, or just mark where a stock one goes.</p>
        <button class="btn small primary" onclick={() => ((el.art = defaultHoloArt({ motif: app.design.brand?.logo ? 'logo' : 'shield' })), commit())}>Design this hologram</button>
      </div>
      <label class="field">
        <span><Help term="Origination">Brief for the supplier</Help></span>
        <textarea rows="4" bind:value={el.brief} onchange={commit} placeholder="What the hologram should show, or the catalogue name of a stock design."></textarea>
      </label>
      <p class="small muted">Without a design, the tool marks the position and size only, and the supplier works from this brief.</p>
    {:else}
      {@const art = el.art}
      <label class="field tilt">
        <span>Tilt the card: {Math.round(app.tilt * 100)}%</span>
        <input type="range" min="0" max="1" step="0.01" bind:value={app.tilt} />
        <span class="small muted">A preview of how the colours shift{art.flipText.trim() ? ', and where the second image takes over' : ''}. Real foil is brighter and changes with the light.</span>
      </label>

      <fieldset class="group">
        <legend>Foil</legend>
        <label class="field">
          <span><Help term="Demetallisation" text="Metallised foil is mirror-like and hides what is under it. Transparent foil is a clear film: the hologram appears over the printing, which stays readable. Use transparent over a photo.">Finish</Help></span>
          <select bind:value={art.finish} onchange={commit}>
            <option value="metallised">Metallised (mirror-like)</option><option value="transparent">Transparent (print shows through)</option>
          </select>
        </label>
      </fieldset>

      <fieldset class="group">
        <legend>Background</legend>
        <div class="grid2">
          <label class="field">
            <span>Pattern</span>
            <select bind:value={art.background} onchange={commit}>
              <option value="none">None</option><option value="rays">Rays from the centre</option><option value="rings">Concentric lines</option><option value="guilloche">Guilloche</option><option value="wallpaper">Repeated word</option>
            </select>
          </label>
          {#if art.background !== 'none'}
            <label class="field">
              <span>Effect</span>
              <select bind:value={art.backgroundEffect} onchange={commit}>
                {#each EFFECTS as e (e)}<option value={e}>{effectShort(e)}</option>{/each}
              </select>
            </label>
          {/if}
        </div>
        {#if art.background === 'wallpaper'}
          <label class="field"><span>Word</span><input type="text" maxlength="16" bind:value={art.wallpaperText} onchange={commit} /></label>
        {/if}
        {#if art.background === 'rays' || art.background === 'guilloche'}
          {@render num('Variation', () => art.seed, (v) => (art.seed = Math.round(v)), 1, 0, 9999, '#')}
        {/if}
      </fieldset>

      <fieldset class="group">
        <legend>Main image</legend>
        <div class="grid2">
          <label class="field">
            <span>Image</span>
            <select bind:value={art.motif} onchange={commit}>
              <option value="none">None</option>
              <option value="logo" disabled={!app.design.brand?.logo}>Your logo{app.design.brand?.logo ? '' : ' (upload one first)'}</option>
              <option value="text">Lettering</option><option value="shield">Shield</option><option value="star">Star</option><option value="tick">Tick</option><option value="lock">Padlock</option><option value="key">Key</option>
            </select>
          </label>
          {#if art.motif !== 'none'}
            <label class="field">
              <span>Effect</span>
              <select bind:value={art.motifEffect} onchange={commit}>
                {#each EFFECTS as e (e)}<option value={e}>{effectShort(e)}</option>{/each}
              </select>
            </label>
          {/if}
        </div>
        {#if art.motif === 'text'}
          <label class="field"><span>Lettering</span><input type="text" maxlength="10" bind:value={art.motifText} onchange={commit} /></label>
        {/if}
        {#if art.motif === 'logo'}
          <p class="small muted">The hologram maker needs the logo as vector artwork; send it with the package. The file here shows where it goes.</p>
        {/if}
        <label class="field">
          <span><Help term="Flip image" text="Two images share the same spot. Tilt the card one way and you see the first; tilt it the other way and the second replaces it. Easy to explain to a guard and hard to imitate with print.">Flips to this word when tilted</Help></span>
          <input type="text" maxlength="10" bind:value={art.flipText} onchange={commit} placeholder="for example VALID (leave empty for none)" />
        </label>
      </fieldset>

      <fieldset class="group">
        <legend>Small text round the edge</legend>
        {#if el.shape === 'full-face'}
          <p class="small muted">Not used on a film that covers the whole card.</p>
        {:else}
          <div class="grid2">
            <label class="field"><span>Text</span><input type="text" maxlength="40" bind:value={art.ringText} onchange={commit} /></label>
            {@render num('Letter height', () => art.ringHeightMm, (v) => (art.ringHeightMm = v), 0.05, 0.1, 1.5)}
          </div>
          <label class="field">
            <span><Help term="Deliberate error">One misspelt copy (optional)</Help></span>
            <input type="text" maxlength="40" bind:value={art.ringError} onchange={commit} placeholder="for example GENIUNE" />
          </label>
        {/if}
      </fieldset>

      <fieldset class="group">
        <legend>Described to the maker, not drawn</legend>
        <label class="field">
          <span><Help term="Nanotext">Nanotext</Help></span>
          <input type="text" maxlength="60" bind:value={art.nanotext} onchange={commit} placeholder="Text too small for a loupe, for forensic checks" />
        </label>
        <label class="field">
          <span><Help term="Hidden laser image" text="An image built into the hologram that cannot be seen on the card. Shining a laser pointer through or onto the foil projects it onto a surface, or a small viewer reveals it.">Hidden image</Help></span>
          <input type="text" maxlength="80" bind:value={art.covert} onchange={commit} placeholder="for example the letters ACME, shown by a laser pointer" />
        </label>
        <label class="field">
          <span>Other notes for the maker</span>
          <textarea rows="2" bind:value={el.brief} onchange={commit}></textarea>
        </label>
      </fieldset>
      <p class="small muted">
        Each part goes to the manufacturer as its own layer, enlarged, with a written brief (Export step). A hologram maker will redraw fine detail to suit
        their process, so treat this as the design intent and ask for a proof.
      </p>
      <button class="btn small quiet" onclick={() => (delete el.art, commit())}>Remove the design (keep the position)</button>
    {/if}
  {:else if el.type === 'mark'}
    <label class="field">
      <span>Kind of mark</span>
      <select
        bind:value={el.style}
        onchange={() => {
          if (el.type === 'mark' && el.style === 'gap') el.color = '#ffffff'
          commit()
        }}
      >
        <option value="dot">A dot of ink</option><option value="gap">A gap (a speck of card colour over a line or band)</option><option value="letter">A single tiny letter</option>
      </select>
    </label>
    <div class="grid2">
      {#if el.style === 'letter'}
        <label class="field"><span>Letter</span><input type="text" maxlength="1" bind:value={el.char} onchange={commit} /></label>
      {/if}
      {@render colour('Colour', () => el.color, (v) => (el.color = v))}
    </div>
    <label class="field">
      <span>What the checker is told</span>
      <textarea rows="3" bind:value={el.note} onchange={commit} placeholder="for example: a small dot just under the second E of EMPLOYEE"></textarea>
    </label>
    <p class="small muted">
      A secret mark looks like a printing flaw. A forger who cleans up the artwork removes it, and one who never noticed it leaves it out. Keep it
      between 0.2 and 0.5 mm, away from the card edge, and tell only the people who need to know. It appears only in the supervisor copy of the playbook.
    </p>
  {/if}

  <fieldset class="group">
    <legend>Position and size</legend>
    <div class="grid4">
      {@render num('X', () => el.x, (v) => (el.x = v))}
      {@render num('Y', () => el.y, (v) => (el.y = v))}
      {@render num('Width', () => el.w, (v) => (el.w = v), 0.1, 0.5, 200)}
      {@render num('Height', () => el.h, (v) => (el.h = v), 0.1, 0.3, 200)}
      {@render num('Rotate', () => el.rot, (v) => (el.rot = v), 1, -180, 180, '°')}
      {@render num('Opacity', () => el.opacity * 100, (v) => (el.opacity = v / 100), 5, 5, 100, '%')}
    </div>
  </fieldset>

  {#if el.type !== 'hologram'}
    <fieldset class="group">
      <legend><Help term="Print layer" text="Which ink prints this item. Colour is the normal choice. Black (K) uses pure black for the sharpest small text and barcodes. UV ink is invisible in normal light and glows under an ultraviolet lamp.">Printed with</Help></legend>
      <div class="row">
        <label class="radio"><input type="radio" name="layer" checked={el.layer === 'art'} onchange={() => setLayer('art')} /> Colour</label>
        <label class="radio"><input type="radio" name="layer" checked={el.layer === 'k'} onchange={() => setLayer('k')} /> Black (K)</label>
        {#if canUv}
          <label class="radio"><input type="radio" name="layer" checked={el.layer === 'uv'} onchange={() => setLayer('uv')} /> UV ink</label>
        {/if}
      </div>
      {#if el.layer === 'uv'}
        <label class="field">
          <span>Glows</span>
          <select bind:value={el.uvInk} onchange={commit}>
            {#each UV as u (u.id)}<option value={u.id}>{u.label}</option>{/each}
          </select>
        </label>
      {/if}
    </fieldset>
  {/if}

  {#if app.twoStage}
    <fieldset class="group">
      <legend>Printed where</legend>
      {#if isVariable(el)}
        <p class="small">Added on site: this changes from person to person, so {app.siteSpec.label} prints it.</p>
      {:else if el.type === 'hologram'}
        <p class="small">{addedOnSite(el, app.design) ? 'Applied on site, over the finished print.' : 'Made at the factory. A card printer cannot add a foil or hologram of this kind.'}</p>
      {:else}
        <label class="check">
          <input type="checkbox" checked={!!el.onsite} onchange={(e) => ((el.onsite = e.currentTarget.checked || undefined), commit())} />
          Add this on site instead of at the factory
        </label>
        <p class="tiny muted">Leave unticked for anything that is the same on every card. Tick it for wording you may want to change without reordering cards, such as a department or site name.</p>
      {/if}
    </fieldset>
  {/if}

  <div class="row actions">
    <button class="btn small" onclick={() => app.reorder(el.id, 'up')} title="Bring forward ( ] )">Forward</button>
    <button class="btn small" onclick={() => app.reorder(el.id, 'down')} title="Send backward ( [ )">Backward</button>
    <button class="btn small" onclick={() => app.duplicateElement(el.id)} title="Duplicate (Ctrl+D)">Duplicate</button>
    <button class="btn small" aria-pressed={!!el.locked} onclick={() => ((el.locked = !el.locked), commit())}>{el.locked ? 'Unlock' : 'Lock'}</button>
    <button class="btn small danger" onclick={() => app.deleteElement(el.id)} title="Delete (Del)">Delete</button>
  </div>
</div>

<style>
  .grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
    align-items: end;
  }
  .grid4 {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .unit {
    position: relative;
    display: block;
  }
  .unit::after {
    content: attr(data-unit);
    position: absolute;
    right: 1.9rem;
    top: 50%;
    transform: translateY(-50%);
    font-size: 0.72rem;
    color: var(--muted);
    pointer-events: none;
  }
  .hex {
    width: 6.2rem;
    font-variant-numeric: tabular-nums;
  }
  .c .row {
    flex-wrap: nowrap;
    gap: 0.35rem;
  }
  .check,
  .radio {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 32px;
    font-size: 0.88rem;
    cursor: pointer;
  }
  .group {
    margin: 0;
    padding: 0.6rem 0.7rem 0.7rem;
    border: 1px solid var(--line-2);
    border-radius: 8px;
    display: grid;
    gap: 0.5rem;
    min-width: 0;
  }
  .group legend {
    padding: 0 0.3rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--muted);
  }
  .issues {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.4rem;
  }
  .issues li {
    display: grid;
    gap: 0.35rem;
    justify-items: start;
    padding: 0.5rem 0.6rem;
    border-radius: 8px;
    font-size: 0.84rem;
    background: var(--warn-soft);
    border-left: 4px solid var(--warn);
  }
  .issues li.error {
    background: var(--bad-soft);
    border-left-color: var(--bad);
  }
  .issues li.tip {
    background: var(--accent-soft);
    border-left-color: var(--accent);
  }
  .danger {
    color: var(--bad);
  }
  .callout {
    display: grid;
    gap: 0.45rem;
    justify-items: start;
    padding: 0.6rem 0.7rem;
    border-radius: 8px;
    background: var(--accent-soft);
  }
  .tilt input {
    width: 100%;
  }
  textarea {
    resize: vertical;
  }
</style>
