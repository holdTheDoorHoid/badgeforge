<script lang="ts">
  import { onMount } from 'svelte'
  import type { Design } from './lib/model/types'
  import { app, STEPS } from './lib/state.svelte'
  import Export from './lib/steps/Export.svelte'
  import Features from './lib/steps/Features.svelte'
  import Layout from './lib/steps/Layout.svelte'
  import People from './lib/steps/People.svelte'
  import Review from './lib/steps/Review.svelte'
  import Start from './lib/steps/Start.svelte'
  import Technology from './lib/steps/Technology.svelte'
  import Summary from './lib/ui/Summary.svelte'

  onMount(() => {
    app.loadFonts()
  })

  const index = $derived(STEPS.findIndex((s) => s.id === app.step))
  const wide = $derived(app.step === 'layout')
  const errors = $derived(app.issues.filter((i) => i.severity === 'error').length)
  let fileInput: HTMLInputElement | undefined = $state()
  let menuOpen = $state(false)
  let notice = $state<string | null>(null)

  function saveFile() {
    const blob = new Blob([JSON.stringify($state.snapshot(app.design), null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${app.design.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'badge'}.badgeforge.json`
    a.click()
    URL.revokeObjectURL(a.href)
    menuOpen = false
  }

  async function openFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]
    if (!file) return
    try {
      const d = JSON.parse(await file.text()) as Design
      if (d.schema !== 1 || !d.sides?.front || !d.card) throw new Error('not a badgeforge design')
      app.replaceDesign(d)
      notice = `Opened "${d.name}".`
    } catch {
      notice = 'That file is not a badgeforge design.'
    }
    menuOpen = false
    ;(e.currentTarget as HTMLInputElement).value = ''
  }

  function startOver() {
    if (confirm('Start a new design? The current one will be cleared from this browser. Save it to a file first if you want to keep it.')) app.reset()
    menuOpen = false
  }

  function onKey(e: KeyboardEvent) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault()
      if (e.shiftKey) app.redo()
      else app.undo()
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) {
      e.preventDefault()
      app.redo()
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      saveFile()
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<a class="skip" href="#main">Skip to content</a>

<header class="top">
  <div class="brand">
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect x="6" y="2" width="20" height="28" rx="3.5" fill="var(--accent)" />
      <rect x="13" y="4.5" width="6" height="1.8" rx="0.9" fill="var(--surface)" />
      <circle cx="16" cy="13.5" r="3.6" fill="var(--surface)" />
      <path d="M9.5 24c0-3.6 2.9-5.6 6.5-5.6s6.5 2 6.5 5.6z" fill="var(--surface)" />
    </svg>
    <span>badgeforge</span>
  </div>
  <label class="name">
    <span class="sr-only">Design name</span>
    <input type="text" bind:value={app.design.name} onchange={() => app.commit()} />
  </label>
  <div class="grow"></div>
  <div class="row actions">
    <button class="btn quiet icon" onclick={() => app.undo()} disabled={!app.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 4 3 8.5 7.5 13M3.5 8.5H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <button class="btn quiet icon" onclick={() => app.redo()} disabled={!app.canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4 17 8.5 12.5 13M16.5 8.5H8a5 5 0 0 0 0 10h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <label class="toggle" title="Show or hide the background explanations">
      <input
        type="checkbox"
        bind:checked={app.explain}
        onchange={() => app.savePrefs()}
      />
      <span>Explanations</span>
    </label>
    <div class="menu">
      <button class="btn" aria-expanded={menuOpen} aria-haspopup="true" onclick={() => (menuOpen = !menuOpen)}>File</button>
      {#if menuOpen}
        <div class="drop" role="menu">
          <button role="menuitem" onclick={saveFile}>Save design to a file <kbd>Ctrl S</kbd></button>
          <button role="menuitem" onclick={() => fileInput?.click()}>Open a design file…</button>
          <button role="menuitem" onclick={startOver}>Start a new design</button>
        </div>
      {/if}
      <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={openFile} />
    </div>
  </div>
</header>

{#if notice || app.saveError}
  <div class="notice" role="status">
    <span>{notice ?? app.saveError}</span>
    <button class="btn small quiet" onclick={() => ((notice = null), (app.saveError = null))}>Dismiss</button>
  </div>
{/if}

<nav class="steps" aria-label="Steps">
  <ol>
    {#each STEPS as s, i (s.id)}
      {@const done = app.visited.includes(s.id) && i < index}
      <li>
        <button class:current={s.id === app.step} class:done aria-current={s.id === app.step ? 'step' : undefined} aria-label={`Step ${i + 1}: ${s.label}${done ? ' (visited)' : ''}`} title={s.hint} onclick={() => app.go(s.id)}>
          <span class="num" aria-hidden="true">{done ? '✓' : i + 1}</span>
          <span class="txt">
            <span class="lab">{s.label}</span>
            <span class="hint">{s.hint}</span>
          </span>
          {#if s.id === 'review' && errors}
            <span class="chip bad" aria-label={`${errors} problems to fix`}>{errors}</span>
          {/if}
        </button>
      </li>
    {/each}
  </ol>
</nav>

<div class="shell" class:wide>
  <main id="main" tabindex="-1">
    {#if app.step === 'start'}<Start />
    {:else if app.step === 'technology'}<Technology />
    {:else if app.step === 'features'}<Features />
    {:else if app.step === 'layout'}<Layout />
    {:else if app.step === 'people'}<People />
    {:else if app.step === 'review'}<Review />
    {:else}<Export />{/if}

    <footer class="nav">
      {#if index > 0}
        <button class="btn" onclick={() => app.prev()}>← {STEPS[index - 1].label}</button>
      {/if}
      <div class="grow"></div>
      {#if index < STEPS.length - 1}
        <button class="btn primary" onclick={() => app.next()}>Continue to {STEPS[index + 1].label.toLowerCase()} →</button>
      {/if}
    </footer>
  </main>
  {#if !wide}
    <div class="side"><Summary /></div>
  {/if}
</div>

<footer class="foot">
  <p>
    badgeforge is free and open source. Your design, names and photos stay in this browser; nothing is uploaded.
    Prices and supplier details are researched estimates with sources, not quotations. Design badges only for your own organisation.
  </p>
</footer>

<style>
  .skip {
    position: absolute;
    left: -999px;
  }
  .skip:focus {
    left: 8px;
    top: 8px;
    z-index: 100;
    background: var(--surface);
    padding: 0.5rem 0.8rem;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.55rem 1.1rem;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    flex-wrap: wrap;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 700;
    font-size: 1.1rem;
    letter-spacing: -0.02em;
  }
  .name input {
    width: 15rem;
    max-width: 40vw;
    border-color: transparent;
    background: transparent;
    font-weight: 600;
  }
  .name input:hover,
  .name input:focus {
    border-color: var(--line);
    background: var(--surface);
  }
  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 40px;
    padding: 0 0.5rem;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
  }
  .menu {
    position: relative;
  }
  .drop {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 50;
    display: grid;
    min-width: 16rem;
    padding: 0.3rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: var(--shadow);
  }
  .drop button {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    min-height: 38px;
    padding: 0.4rem 0.7rem;
    border: 0;
    border-radius: 7px;
    background: transparent;
    text-align: left;
    cursor: pointer;
    font-size: 0.9rem;
  }
  .drop button:hover {
    background: var(--line-2);
  }
  kbd {
    font: inherit;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .notice {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    padding: 0.4rem 1rem;
    background: var(--warn-soft);
    color: var(--warn);
    font-size: 0.9rem;
  }
  .steps {
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
  }
  .steps ol {
    display: flex;
    gap: 0.15rem;
    margin: 0 auto;
    padding: 0.35rem 0.8rem;
    list-style: none;
    max-width: 1500px;
  }
  .steps li {
    flex: 1 1 0;
    min-width: 0;
  }
  .steps button {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    width: 100%;
    min-height: 48px;
    padding: 0.3rem 0.65rem;
    border: 0;
    border-bottom: 3px solid transparent;
    border-radius: 6px 6px 0 0;
    background: transparent;
    cursor: pointer;
    text-align: left;
  }
  .steps button:hover {
    background: var(--line-2);
  }
  .steps button.current {
    border-bottom-color: var(--accent);
  }
  .num {
    display: grid;
    place-items: center;
    flex: none;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 1.5px solid var(--muted);
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 700;
  }
  .current .num {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }
  .done .num {
    background: var(--good-soft);
    border-color: var(--good);
    color: var(--good);
  }
  .txt {
    display: grid;
    min-width: 0;
    line-height: 1.2;
  }
  .lab {
    font-weight: 600;
    font-size: 0.9rem;
  }
  .lab,
  .hint {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hint {
    font-size: 0.74rem;
    color: var(--muted);
  }
  .shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 1.25rem;
    max-width: 1500px;
    margin: 0 auto;
    padding: 1.25rem 1.1rem 2rem;
    align-items: start;
  }
  .shell.wide {
    grid-template-columns: minmax(0, 1fr);
    max-width: none;
  }
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.1rem;
    min-width: 0;
  }
  main:focus {
    outline: none;
  }
  .side {
    position: sticky;
    top: 0.8rem;
    max-height: calc(100vh - 1.6rem);
    overflow-y: auto;
    border-radius: var(--radius);
  }
  .nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px solid var(--line);
  }
  .foot {
    padding: 1rem 1.1rem 1.6rem;
    text-align: center;
    color: var(--muted);
    font-size: 0.8rem;
  }
  .foot p {
    max-width: 80ch;
    margin: 0 auto;
  }
  @media (max-width: 980px) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      position: static;
      max-height: none;
      order: 2;
    }
    .hint {
      display: none;
    }
    /* No room for one line each: let long step names take two lines instead of being cut. */
    .lab {
      white-space: normal;
      overflow: visible;
    }
    .steps li {
      flex: 1 1 auto;
    }
  }
  @media (max-width: 760px) {
    .steps li {
      flex: 0 0 auto;
    }
    .steps button:not(.current) .txt {
      display: none;
    }
    .steps button {
      padding: 0.3rem 0.45rem;
    }
  }
</style>
