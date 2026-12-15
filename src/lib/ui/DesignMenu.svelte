<script lang="ts">
  // The design switcher in the header: rename, start another, swap between the designs kept in
  // this browser, and save to or open from a file.
  import { readDesignFile, saveDesignFile } from '../files'
  import { KIND_LABEL } from '../model/templates'
  import type { Design } from '../model/types'
  import { app } from '../state.svelte'
  import BrandPanel from './BrandPanel.svelte'
  import Gallery from './Gallery.svelte'

  let { onnotice }: { onnotice: (message: string) => void } = $props()

  let open = $state(false)
  let root: HTMLDivElement | undefined = $state()
  let fileInput: HTMLInputElement | undefined = $state()
  let dialog: HTMLDialogElement | undefined = $state()
  /** Id of the design whose delete has been asked for and awaits a second click. */
  let confirming = $state<string | null>(null)
  let confirmClear = $state(false)

  const kind = $derived(app.design.kind ?? 'staff')
  const others = $derived(app.library.filter((e) => e.id !== app.designId))

  function toggle() {
    open = !open
    confirming = null
    confirmClear = false
  }

  function onDocClick(e: MouseEvent) {
    if (open && root && !root.contains(e.target as Node)) open = false
  }

  export function showGallery() {
    open = false
    dialog?.showModal()
  }

  async function openFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      const d = await readDesignFile(file)
      app.importDesign(d)
      onnotice(`Opened “${app.design.name}” as a new design. Your other designs are still in the list.`)
    } catch {
      onnotice('That file is not a badgeforge design.')
    }
    open = false
  }

  function remove(id: string) {
    if (confirming !== id) {
      confirming = id
      return
    }
    app.deleteDesign(id)
    confirming = null
  }

  function clear() {
    if (!confirmClear) {
      confirmClear = true
      return
    }
    app.reset()
    open = false
  }
</script>

<svelte:document onclick={onDocClick} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="dm" bind:this={root}>
  <button class="current" aria-expanded={open} aria-haspopup="true" onclick={toggle} title="Rename, start another design, or switch between designs">
    <span class="chip">{KIND_LABEL[kind]}</span>
    <span class="nm">{app.design.name}</span>
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>

  {#if open}
    <div class="drop" role="dialog" aria-label="Designs">
      <label class="field">
        <span>Name of this design</span>
        <input type="text" bind:value={app.design.name} onchange={() => app.commit()} />
      </label>

      <div class="sect">
        <p class="grp">Your designs ({app.library.length})</p>
        <ul>
          <li class="row here">
            <span class="chip">{KIND_LABEL[kind]}</span>
            <span class="nm grow">{app.design.name}</span>
            <span class="chip accent">Editing</span>
          </li>
          {#each others as e (e.id)}
            <li class="row">
              <button class="switch grow" onclick={() => (app.switchTo(e.id), (open = false))} title={`Switch to ${e.name}`}>
                <span class="chip">{KIND_LABEL[e.kind]}</span>
                <span class="nm">{e.name}</span>
              </button>
              <button class="btn small quiet" class:danger={confirming === e.id} onclick={() => remove(e.id)} aria-label={`Delete ${e.name}`}>{confirming === e.id ? 'Really delete?' : 'Delete'}</button>
            </li>
          {/each}
        </ul>
        <p class="tiny muted">Designs are kept in this browser only. Save a file to move one to another computer or to back it up.</p>
      </div>

      <div class="sect acts">
        <button class="act" onclick={showGallery}><strong>New design…</strong><span>Staff, contractor, visitor or temporary pass, from a template</span></button>
        <button class="act" onclick={() => (app.duplicateDesign(), (open = false))}><strong>Duplicate this design</strong><span>A copy to change without touching the original</span></button>
        <button class="act" onclick={clear}>
          <strong class:danger={confirmClear}>{confirmClear ? 'Click again to clear it' : 'Clear this design'}</strong>
          <span>Back to the untouched template; your brand is kept. Undo brings it back.</span>
        </button>
        <button class="act" onclick={() => remove(app.designId)}>
          <strong class="danger">{confirming === app.designId ? 'Click again to delete it for good' : 'Delete this design'}</strong>
          <span>Removes it from this browser</span>
        </button>
      </div>

      <div class="sect acts">
        <button class="act" onclick={() => (saveDesignFile($state.snapshot(app.design) as Design), (open = false))}><strong>Save to a file</strong><span>Ctrl S</span></button>
        <button class="act" onclick={() => fileInput?.click()}><strong>Open a design file…</strong><span>Adds it to your designs</span></button>
      </div>
      <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={openFile} />
    </div>
  {/if}
</div>

<dialog bind:this={dialog} class="gallery" aria-labelledby="gal-title">
  <div class="ghead">
    <h2 id="gal-title">New design</h2>
    <button class="btn small" onclick={() => dialog?.close()}>Close</button>
  </div>
  <div class="gbody stack">
    <p class="small muted">Pick a starting point. Each one is drawn in your brand; you can change everything afterwards. The design you are working on stays in your list.</p>
    <details>
      <summary>Brand: {app.design.brand?.org ?? 'colours, logo and name'}</summary>
      <div class="bp"><BrandPanel /></div>
    </details>
    <Gallery addOnly onpicked={() => dialog?.close()} />
  </div>
</dialog>

<style>
  .dm {
    position: relative;
    min-width: 0;
  }
  .current {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    max-width: min(26rem, 52vw);
    min-height: 40px;
    padding: 0.3rem 0.7rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;
  }
  .current:hover {
    border-color: var(--ink-2);
  }
  .nm {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .drop {
    position: absolute;
    left: 0;
    top: calc(100% + 6px);
    z-index: 60;
    display: grid;
    gap: 0.7rem;
    width: min(24rem, calc(100vw - 1.5rem));
    max-height: min(80vh, 44rem);
    overflow-y: auto;
    padding: 0.8rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: var(--shadow);
  }
  .sect {
    display: grid;
    gap: 0.3rem;
    padding-top: 0.6rem;
    border-top: 1px solid var(--line-2);
  }
  .grp {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
  }
  li {
    flex-wrap: nowrap;
    gap: 0.4rem;
    min-height: 38px;
    padding: 0 0.3rem;
    border-radius: 7px;
    font-size: 0.9rem;
  }
  li.here {
    background: var(--accent-soft);
  }
  .switch {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
    min-height: 38px;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
    font-size: inherit;
  }
  .switch:hover .nm {
    text-decoration: underline;
  }
  .act {
    display: grid;
    gap: 0.05rem;
    padding: 0.4rem 0.5rem;
    border: 0;
    border-radius: 7px;
    background: transparent;
    text-align: left;
    cursor: pointer;
    font-size: 0.9rem;
  }
  .act:hover {
    background: var(--line-2);
  }
  .act span {
    font-size: 0.78rem;
    color: var(--muted);
  }
  .danger {
    color: var(--bad);
  }
  dialog.gallery {
    width: min(1040px, calc(100vw - 1.5rem));
    max-height: calc(100vh - 2rem);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow);
  }
  dialog.gallery::backdrop {
    background: rgb(10 14 20 / 55%);
  }
  .ghead {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1.1rem;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
  }
  .gbody {
    padding: 1rem 1.1rem 1.3rem;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    font-size: 0.92rem;
  }
  .bp {
    padding-top: 0.7rem;
  }
</style>
