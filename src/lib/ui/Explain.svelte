<script lang="ts">
  // Background explanation for newcomers. Hidden when "Explanations" is switched off, so the
  // same screen serves both audiences without a separate expert mode to maintain.
  import type { Snippet } from 'svelte'
  import { app } from '../state.svelte'

  let { children, title }: { children: Snippet; title?: string } = $props()
</script>

{#if app.explain}
  <aside class="explain">
    {#if title}<strong>{title}</strong>{/if}
    <div>{@render children()}</div>
  </aside>
{/if}

<style>
  .explain {
    padding: 0.7rem 0.9rem;
    border-left: 4px solid var(--accent);
    border-radius: 0 8px 8px 0;
    background: var(--accent-soft);
    color: var(--ink);
    font-size: 0.9rem;
    max-width: 72ch;
  }
  .explain strong {
    display: block;
    margin-bottom: 0.15rem;
  }
  .explain :global(p + p) {
    margin-top: 0.4rem;
  }
</style>
