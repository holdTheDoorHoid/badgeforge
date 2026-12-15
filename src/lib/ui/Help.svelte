<script lang="ts">
  // A term with an explanation on demand. Opens on click or keyboard (not hover alone), stays
  // open until dismissed, and is announced to screen readers: so it never gets in the way of
  // someone who already knows the term, and never hides from someone who needs it.
  import { glossary } from '../data'
  import type { Snippet } from 'svelte'

  let { term, children, text }: { term?: string; children?: Snippet; text?: string } = $props()

  const entry = $derived(
    term ? glossary.find((g) => g.term.toLowerCase() === term.toLowerCase() || g.aka?.some((a) => a.toLowerCase() === term.toLowerCase())) : undefined,
  )
  const body = $derived(text ?? entry?.definition)
  let open = $state(false)
  let root: HTMLSpanElement | undefined = $state()
  const id = $props.id()

  function onDocClick(e: MouseEvent) {
    if (open && root && !root.contains(e.target as Node)) open = false
  }
</script>

<svelte:document onclick={onDocClick} onkeydown={(e) => e.key === 'Escape' && (open = false)} />

{#if body}
  <span class="help" bind:this={root}>
    {#if children}{@render children()}{:else if term}{term}{/if}<button
      type="button"
      class="q"
      aria-expanded={open}
      aria-controls={id}
      aria-label={`What is ${term ?? 'this'}?`}
      onclick={() => (open = !open)}>?</button
    >
    {#if open}
      <span class="pop" {id} role="note">
        {#if entry}<strong>{entry.term}</strong>{/if}
        {body}
      </span>
    {/if}
  </span>
{:else if children}{@render children()}{:else}{term}{/if}

<style>
  .help {
    position: relative;
    display: inline;
  }
  .q {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    margin-left: 4px;
    padding: 0;
    border: 1px solid var(--muted);
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
    vertical-align: 1px;
    /* The visible dot is small; the hit area meets the 24px minimum. */
    position: relative;
  }
  .q::after {
    content: '';
    position: absolute;
    inset: -4px;
  }
  .q:hover,
  .q[aria-expanded='true'] {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }
  .pop {
    position: absolute;
    z-index: 40;
    left: 0;
    top: calc(100% + 6px);
    width: min(320px, 80vw);
    padding: 0.7rem 0.8rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
    color: var(--ink);
    font-size: 0.85rem;
    font-weight: 400;
    line-height: 1.45;
    text-align: left;
    white-space: normal;
    letter-spacing: 0;
    text-transform: none;
  }
  .pop strong {
    display: block;
    margin-bottom: 0.2rem;
  }
</style>
