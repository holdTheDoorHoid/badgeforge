<script lang="ts">
  // The brand kit: organisation name, logo, three colours and a typeface. Everything built from
  // a template follows these, so changing one restyles the card.
  import { sizedSvg } from '../model/assets'
  import { DEFAULT_BRAND, dominantColours } from '../model/brand'
  import { newId } from '../model/templates'
  import type { Asset, BrandKit } from '../model/types'
  import { contrast } from '../render/colour'
  import { FONTS } from '../render/fonts'
  import { app } from '../state.svelte'
  import Help from './Help.svelte'

  let { compact = false }: { compact?: boolean } = $props()

  const brand = $derived<BrandKit>(app.design.brand ?? { ...DEFAULT_BRAND, primary: app.design.swatches[0]?.hex ?? DEFAULT_BRAND.primary })
  const logo = $derived(brand.logo ? app.design.assets[brand.logo] : undefined)
  let fileInput: HTMLInputElement | undefined = $state()
  let note = $state<string | null>(null)
  let suggested = $state<string[]>([])

  const COLOURS: { key: 'primary' | 'secondary' | 'accent'; label: string; hint: string }[] = [
    { key: 'primary', label: 'Main colour', hint: 'Bands and blocks' },
    { key: 'secondary', label: 'Second colour', hint: 'Category band, fine patterns' },
    { key: 'accent', label: 'Accent', hint: 'Thin rules and highlights' },
  ]

  // White text on the main colour is the commonest pairing on a badge; warn when it will not read.
  const weak = $derived(Math.max(contrast(brand.primary, '#ffffff'), contrast(brand.primary, '#1b1f24')) < 4.5)

  async function upload(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    note = null
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) {
      note = 'Use a PNG, JPEG, WebP or SVG image.'
      return
    }
    const read = await new Promise<string>((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.onerror = () => rej(r.error)
      r.readAsDataURL(file)
    })
    // An SVG with no stated size would not draw on the card; give it the size of its drawing area.
    const svg = file.type === 'image/svg+xml' ? sizedSvg(read) : null
    const dataUrl = svg?.dataUrl ?? read
    const img = new Image()
    const ok = await new Promise<boolean>((res) => {
      img.onload = () => res(true)
      img.onerror = () => res(false)
      img.src = dataUrl
    })
    if (!ok) {
      note = 'That image could not be read.'
      return
    }
    const asset: Asset = { id: newId(), name: file.name, mime: file.type, dataUrl, w: img.naturalWidth || 300, h: img.naturalHeight || 300 }
    app.setLogo(asset)
    // Read the logo's own colours so they can be offered as brand colours.
    try {
      const c = document.createElement('canvas')
      c.width = 96
      c.height = Math.max(1, Math.round((96 * asset.h) / asset.w))
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, c.width, c.height)
      suggested = dominantColours(ctx.getImageData(0, 0, c.width, c.height).data)
    } catch {
      suggested = []
    }
    if (file.type !== 'image/svg+xml' && asset.w < 600) note = `“${file.name}” is ${asset.w} pixels wide, which may print soft. An SVG, or a PNG at least 600 pixels wide, prints sharply.`
    else if (file.type !== 'image/svg+xml') note = 'If you have the logo as an SVG, use that: manufacturers prefer logos as vector artwork.'
    else if (svg?.liveText) note = 'The logo contains live text, which is drawn with whatever typeface this computer has. Ask your designer for a copy with the text converted to outlines so the wording prints exactly as designed.'
  }

  function useSuggested() {
    const [a, b, c] = suggested
    app.setBrand({ primary: a ?? brand.primary, secondary: b ?? a ?? brand.secondary, accent: c ?? b ?? brand.accent })
    suggested = []
  }

  const setPantone = (key: 'primary' | 'secondary' | 'accent', v: string) => app.setBrand({ pantone: { ...brand.pantone, [key]: v.trim() || undefined } })
</script>

<div class="brand stack" class:compact>
  <div class="top">
    <label class="field grow">
      <span>Organisation name</span>
      <input type="text" value={brand.org} onchange={(e) => app.setBrand({ org: e.currentTarget.value })} />
    </label>
    <label class="field">
      <span>Typeface</span>
      <select value={brand.font} onchange={(e) => app.setBrand({ font: e.currentTarget.value as BrandKit['font'] })}>
        {#each FONTS as f (f.id)}<option value={f.id}>{f.label}</option>{/each}
      </select>
    </label>
  </div>

  <div class="logo">
    <div class="well" class:empty={!logo}>
      {#if logo}<img src={logo.dataUrl} alt="Your logo" />{:else}<span class="tiny muted">No logo yet</span>{/if}
    </div>
    <div class="stack tight">
      <div class="row">
        <button class="btn small" onclick={() => fileInput?.click()}>{logo ? 'Replace logo' : 'Upload a logo'}</button>
        {#if logo}<button class="btn small quiet" onclick={() => (app.setLogo(null), (suggested = []), (note = null))}>Remove</button>{/if}
      </div>
      <p class="tiny muted">SVG is best; otherwise PNG or JPEG at least 600 pixels wide. It stays in this browser.</p>
      <input bind:this={fileInput} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onchange={upload} />
    </div>
  </div>
  {#if note}<p class="small note" role="status">{note}</p>{/if}
  {#if suggested.length}
    <div class="suggest" role="status">
      <span class="small">Colours found in the logo:</span>
      {#each suggested as c (c)}<span class="dot" style:background={c} title={c}></span>{/each}
      <button class="btn small" onclick={useSuggested}>Use these</button>
      <button class="btn small quiet" onclick={() => (suggested = [])}>No thanks</button>
    </div>
  {/if}

  <div class="colours">
    {#each COLOURS as c (c.key)}
      <div class="colour">
        <label class="field">
          <span>{c.label}</span>
          <span class="row nowrap">
            <input type="color" value={brand[c.key]} onchange={(e) => app.setBrand({ [c.key]: e.currentTarget.value })} aria-label={c.label} />
            <input
              type="text"
              class="hex"
              value={brand[c.key]}
              aria-label={`${c.label} hex value`}
              onchange={(e) => (/^#[0-9a-f]{6}$/i.test(e.currentTarget.value.trim()) ? app.setBrand({ [c.key]: e.currentTarget.value.trim().toLowerCase() }) : (e.currentTarget.value = brand[c.key]))}
            />
          </span>
        </label>
        {#if !compact}
          <input type="text" class="pms" placeholder="Pantone, if known" aria-label={`${c.label} Pantone reference`} value={brand.pantone?.[c.key] ?? ''} onchange={(e) => setPantone(c.key, e.currentTarget.value)} />
          <span class="tiny muted">{c.hint}</span>
        {/if}
      </div>
    {/each}
  </div>
  {#if weak}<p class="small note" role="status">Neither white nor black text reads well on this main colour. Pick a darker or lighter shade for bands that carry text.</p>{/if}
  {#if !compact && app.explain}
    <p class="tiny muted">
      Type the hex values from your brand guide. A screen cannot show print colour exactly, so a <Help term="Pantone" text="A numbered system of printing ink colours. Quoting the number lets a printer match the exact colour instead of guessing from a screen.">Pantone</Help> reference tells a
      manufacturer what to match; it goes into the specification sheet. Fine-line patterns and colour blends added later use lighter tints of these colours.
    </p>
  {/if}
</div>

<style>
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(9rem, 14rem);
    gap: 0.7rem;
  }
  .logo {
    display: flex;
    gap: 0.8rem;
    align-items: center;
  }
  .well {
    display: grid;
    place-items: center;
    flex: none;
    width: 120px;
    height: 64px;
    padding: 6px;
    border: 1px solid var(--line);
    border-radius: 8px;
    /* Logos are designed for a white card, so show them on white in dark mode too. */
    background: #ffffff;
  }
  .well.empty {
    border-style: dashed;
    background: var(--surface-2);
  }
  .well img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .tight {
    gap: 0.3rem;
  }
  .colours {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.7rem;
  }
  .colour {
    display: grid;
    gap: 0.3rem;
    min-width: 0;
  }
  .nowrap {
    flex-wrap: nowrap;
    gap: 0.35rem;
  }
  .hex {
    min-width: 0;
    width: 100%;
    font-variant-numeric: tabular-nums;
  }
  .pms {
    font-size: 0.82rem;
  }
  .suggest {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 0.7rem;
    background: var(--accent-soft);
    border-radius: 8px;
  }
  .dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid var(--line);
  }
  .note {
    padding: 0.45rem 0.7rem;
    background: var(--warn-soft);
    color: var(--warn);
    border-radius: 8px;
  }
  .compact .top,
  .compact .colours {
    grid-template-columns: minmax(0, 1fr);
  }
  .compact .well {
    width: 84px;
    height: 48px;
  }
  @media (max-width: 620px) {
    .top,
    .colours {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
