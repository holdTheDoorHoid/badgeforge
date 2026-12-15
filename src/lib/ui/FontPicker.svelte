<script lang="ts">
  // One typeface menu for the brand kit and for single text items: the bundled faces grouped by
  // look, the user's own uploaded fonts first, and a way to upload another.
  import { FONT_STYLES, FONTS, fontLabel, isCustomFont, relatedWords } from '../render/fonts'
  import { app } from '../state.svelte'

  let { value, onpick, label = 'Typeface', compact = false }: { value: string; onpick: (id: string) => void; label?: string; compact?: boolean } = $props()

  let input: HTMLInputElement | undefined = $state()
  let notes = $state<string[]>([])
  let busy = $state(false)
  let confirmRemove = $state(false)

  /** Short forms for the menu, where the full wording is too long. */
  const MENU: Record<string, string> = { 'eb-garamond': 'a Garamond revival', 'libre-baskerville': 'a Baskerville' }
  const info = $derived(FONTS.find((f) => f.id === value))
  const mine = $derived(app.customFonts.find((f) => f.id === value))
  /** Set in a font that is not on this computer (a design made elsewhere, or a font since removed). */
  const lost = $derived(isCustomFont(value) && !mine)
  const weightWords = (ws: number[]) => {
    const names = ws.map((w) => (w === 400 ? 'regular' : w === 600 ? 'semibold' : 'bold'))
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '')
  }

  async function pick(id: string, menu: HTMLSelectElement) {
    if (id === '+') {
      // The menu goes back to the face in use; it changes only if a font is really added.
      menu.value = value
      input?.click()
      return
    }
    confirmRemove = false
    // Fetch the files first so the card is never drawn in a stand-in.
    await app.ensureFonts([id])
    onpick(id)
  }

  async function upload(e: Event) {
    const el = e.currentTarget as HTMLInputElement
    const files = [...(el.files ?? [])]
    el.value = ''
    if (!files.length) return
    busy = true
    try {
      const res = await app.addFontFiles(files)
      notes = res.notes
      if (res.added.length) {
        const f = res.added[0]
        notes = [`${f.family} added (${weightWords(f.weights)}).${res.added.length > 1 ? ` Also added: ${res.added.slice(1).map((a) => a.family).join(', ')}.` : ''}`, ...notes]
        onpick(f.id)
      }
    } finally {
      busy = false
    }
  }
</script>

<div class="fontpick" class:compact>
  <label class="field">
    <span>{label}</span>
    <select {value} onchange={(e) => pick(e.currentTarget.value, e.currentTarget)} disabled={busy}>
      {#if lost}<option {value}>{fontLabel(value)} (not on this computer)</option>{/if}
      {#if app.customFonts.length}
        <optgroup label="Your own fonts">
          {#each app.customFonts as f (f.id)}<option value={f.id}>{f.family}</option>{/each}
        </optgroup>
      {/if}
      {#each FONT_STYLES as s (s.id)}
        <optgroup label={s.label}>
          {#each FONTS.filter((f) => f.style === s.id) as f (f.id)}
            <option value={f.id}>{f.label}{f.related?.menu ? ` (${MENU[f.id] ?? relatedWords(f)})` : ''}</option>
          {/each}
        </optgroup>
      {/each}
      <optgroup label="Not in the list?">
        <option value="+">Upload a font you are licensed to use…</option>
      </optgroup>
    </select>
  </label>
  <input bind:this={input} type="file" accept=".ttf,.otf,.woff,font/ttf,font/otf,font/woff" multiple hidden onchange={upload} />

  {#if lost}
    <p class="tiny warn">
      This was set in {fontLabel(value)}, a font that is not on this computer, so it is drawn in Inter. Upload the font files to see and export it properly.
      <button class="linkish" onclick={() => input?.click()}>Upload {fontLabel(value)}</button>
    </p>
  {:else if mine}
    <p class="tiny muted">
      Your own font, kept in this browser only: {weightWords(mine.weights)}. Letters it lacks are drawn in Inter.
      <button class="linkish" onclick={() => input?.click()}>Add a weight</button>
      {#if confirmRemove}
        <span>Remove {mine.family} from this browser?</span>
        <button class="linkish" onclick={() => (app.removeFont(mine.id), (confirmRemove = false))}>Yes, remove</button>
        <button class="linkish" onclick={() => (confirmRemove = false)}>Keep</button>
      {:else}
        <button class="linkish" onclick={() => (confirmRemove = true)}>Remove</button>
      {/if}
    </p>
    {#if mine.restricted}
      <p class="tiny warn">The maker of {mine.family} has marked it as not to be embedded in documents. Check your licence allows it to be used for printed artwork.</p>
    {/if}
  {:else if info && !compact}
    <p class="tiny muted">
      {info.hint}.{#if info.related}{' '}{relatedWords(info).charAt(0).toUpperCase() + relatedWords(info).slice(1)}.{/if}
      {#if info.weights.length < 3}{' '}Comes in {weightWords(info.weights)} only.{/if}
    </p>
  {/if}
  {#if !compact && !lost && !mine}
    <p class="tiny muted">
      Brand guide names a font that is not here? <button class="linkish" onclick={() => input?.click()} disabled={busy}>{busy ? 'Reading…' : 'Upload your own font'}</button>
      (TTF, OTF or WOFF; one file per weight). Upload only fonts your organisation is licensed to use. The file stays in this browser, and everything you
      export has its text converted to outlines, so the font itself is never passed on.
    </p>
  {/if}
  {#each notes as n (n)}<p class="tiny note" role="status">{n}</p>{/each}
</div>

<style>
  .fontpick {
    display: grid;
    gap: 0.3rem;
    min-width: 0;
  }
  .fontpick p {
    margin: 0;
  }
  select {
    max-width: 100%;
  }
  .warn {
    color: var(--warn);
  }
  .note {
    color: var(--ink);
  }
  .linkish {
    background: none;
    border: 0;
    padding: 0;
    color: var(--accent);
    text-decoration: underline;
    cursor: pointer;
    font: inherit;
  }
</style>
