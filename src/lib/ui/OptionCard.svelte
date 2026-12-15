<script lang="ts">
  // A large selectable card. Used for single-choice groups (role="radio") and for
  // add/remove choices (role="checkbox"), so the whole card is one big, obvious target.
  import type { Snippet } from 'svelte'

  let {
    selected,
    onselect,
    title,
    role = 'radio',
    disabled = false,
    tone,
    children,
    badge,
  }: {
    selected: boolean
    onselect: () => void
    title: string
    role?: 'radio' | 'checkbox'
    disabled?: boolean
    tone?: 'good' | 'warn' | 'bad'
    children?: Snippet
    badge?: Snippet
  } = $props()
</script>

<button type="button" class="opt" class:selected class:disabled {role} aria-checked={selected} aria-disabled={disabled} onclick={() => !disabled && onselect()} data-tone={tone}>
  <span class="mark" class:box={role === 'checkbox'} aria-hidden="true">{selected ? (role === 'checkbox' ? '✓' : '●') : ''}</span>
  <span class="body">
    <span class="head">
      <span class="title">{title}</span>
      {#if badge}{@render badge()}{/if}
    </span>
    {#if children}<span class="desc">{@render children()}</span>{/if}
  </span>
</button>

<style>
  .opt {
    display: flex;
    gap: 0.7rem;
    align-items: flex-start;
    width: 100%;
    padding: 0.8rem 0.9rem;
    border: 1.5px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }
  .opt:hover:not(.disabled) {
    border-color: var(--ink-2);
  }
  .opt.selected {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .opt.disabled {
    cursor: not-allowed;
    opacity: 0.62;
  }
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    width: 22px;
    height: 22px;
    margin-top: 1px;
    border: 1.5px solid var(--muted);
    border-radius: 50%;
    background: var(--surface);
    color: var(--accent);
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1;
  }
  .mark.box {
    border-radius: 5px;
  }
  .selected .mark {
    border-color: var(--accent);
  }
  .selected .mark.box {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .body {
    display: grid;
    gap: 0.25rem;
    min-width: 0;
    flex: 1;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
  }
  .title {
    font-weight: 600;
  }
  .desc {
    display: block;
    font-size: 0.88rem;
    color: var(--ink-2);
  }
</style>
