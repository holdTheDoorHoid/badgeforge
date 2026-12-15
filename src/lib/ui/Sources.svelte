<script lang="ts">
  // Where a claim comes from. Collapsed by default; one click away for anyone who wants to check.
  import type { Source } from '../model/types'

  let { sources, label = 'Sources' }: { sources: Source[]; label?: string } = $props()
</script>

{#if sources.length}
  <details class="src">
    <summary>{label} ({sources.length})</summary>
    <ul>
      {#each sources as s (s.url + s.title)}
        <li>
          <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
          <span class="muted">read {s.retrieved}</span>
          {#if s.note}<span class="muted">· {s.note}</span>{/if}
        </li>
      {/each}
    </ul>
  </details>
{/if}

<style>
  .src {
    font-size: 0.8rem;
  }
  summary {
    cursor: pointer;
    color: var(--muted);
    font-weight: 600;
    width: fit-content;
  }
  ul {
    margin: 0.3rem 0 0;
    padding-left: 1.1rem;
    display: grid;
    gap: 0.2rem;
  }
  a {
    overflow-wrap: anywhere;
  }
</style>
