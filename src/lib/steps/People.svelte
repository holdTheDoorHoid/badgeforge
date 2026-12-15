<script lang="ts">
  import Papa from 'papaparse'
  import { csvTemplate } from '../export/template'
  import { download, preparePhoto } from '../export/raster'
  import type { PersonRecord, VariableField } from '../model/types'
  import { fieldsUsed } from '../render/elements'
  import { personProblems } from '../engine/people'
  import { app } from '../state.svelte'
  import CardPreview from '../ui/CardPreview.svelte'
  import Explain from '../ui/Explain.svelte'
  import Help from '../ui/Help.svelte'

  let csvInput: HTMLInputElement | undefined = $state()
  let photoInput: HTMLInputElement | undefined = $state()
  let message = $state<string | null>(null)
  let busy = $state(false)
  let current = $state(0)
  let previewSide = $state<'front' | 'back'>('front')

  const fields = $derived(app.design.fields)
  const photoField = $derived(fields.find((f) => f.kind === 'photo'))
  const usedKeys = $derived(new Set([...app.design.sides.front, ...app.design.sides.back].flatMap(fieldsUsed)))
  const person = $derived(app.people[Math.min(current, app.people.length - 1)])
  const portrait = $derived(app.design.sides.front.find((e) => e.type === 'photo' && !e.ghost))

  const problems = (p: PersonRecord): string[] => personProblems(app.design, p, app.photos, app.fontsReady ? app.fonts : null)
  /** A list waiting for the answer to "replace or add?". */
  let pending = $state<{ people: PersonRecord[]; note: string } | null>(null)

  function takeList(mode: 'replace' | 'add') {
    if (!pending) return
    const n = pending.people.length
    if (mode === 'replace') {
      app.people = pending.people
      current = 0
    } else {
      current = app.people.length
      app.people.push(...pending.people)
    }
    message = `${mode === 'replace' ? 'Loaded' : 'Added'} ${n} ${n === 1 ? 'person' : 'people'}.` + pending.note
    pending = null
  }
  const withProblems = $derived(app.people.filter((p) => problems(p).length).length)

  async function loadCsv(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]
    ;(e.currentTarget as HTMLInputElement).value = ''
    if (!file) return
    const res = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: 'greedy' })
    const headers = res.meta.fields ?? []
    // Match columns to fields by key or by label, ignoring case, spaces and punctuation.
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
    const map = new Map<string, string>()
    for (const hd of headers) {
      const f = fields.find((x) => norm(x.key) === norm(hd) || norm(x.label) === norm(hd))
      if (f) map.set(hd, f.key)
    }
    const unmatched = headers.filter((hd) => !map.has(hd))
    const missing = fields.filter((f) => f.required && usedKeys.has(f.key) && ![...map.values()].includes(f.key))
    const loaded = res.data.map((row) => {
      const p: PersonRecord = {}
      for (const f of fields) p[f.key] = ''
      for (const [hd, key] of map) p[key] = (row[hd] ?? '').trim()
      return p
    })
    pending = {
      people: loaded,
      note: (unmatched.length ? ` Ignored columns that match no field: ${unmatched.join(', ')}.` : '') + (missing.length ? ` Missing columns: ${missing.map((f) => f.key).join(', ')}.` : ''),
    }
    // Nothing here yet: just load. Otherwise ask, so typed-in people are never lost silently.
    if (!app.people.length) takeList('replace')
    else message = null
  }

  async function loadPhotos(e: Event) {
    const list = [...((e.currentTarget as HTMLInputElement).files ?? [])].filter((f) => f.type.startsWith('image/'))
    ;(e.currentTarget as HTMLInputElement).value = ''
    if (!list.length) return
    busy = true
    let failed = 0
    for (const file of list) {
      try {
        app.photos[file.name.toLowerCase()] = await preparePhoto(file)
      } catch {
        failed++
      }
    }
    busy = false
    message = `Loaded ${list.length - failed} photo${list.length - failed === 1 ? '' : 's'}.` + (failed ? ` ${failed} could not be read.` : '')
  }

  function addPerson() {
    const p: PersonRecord = {}
    for (const f of fields) p[f.key] = ''
    app.people.push(p)
    current = app.people.length - 1
  }

  function addField() {
    let n = 1
    while (fields.some((f) => f.key === `field_${n}`)) n++
    fields.push({ key: `field_${n}`, label: 'New field', sample: 'Sample', kind: 'text', required: false })
    app.commit()
  }

  function renameKey(f: VariableField, raw: string) {
    const key = raw.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
    if (!key || key === f.key || fields.some((x) => x.key === key)) return
    const old = f.key
    // Keep the layout pointing at the renamed field.
    const re = new RegExp(`\\{\\{\\s*${old}\\s*\\}\\}`, 'g')
    for (const side of ['front', 'back'] as const) {
      for (const el of app.design.sides[side]) {
        if (el.type === 'text') el.text = el.text.replace(re, `{{${key}}}`)
        else if (el.type === 'barcode') el.value = el.value.replace(re, `{{${key}}}`)
        else if (el.type === 'photo' && el.field === old) el.field = key
      }
    }
    for (const p of app.people) {
      p[key] = p[old] ?? ''
      delete p[old]
    }
    f.key = key
    app.commit()
  }

  function clearPeople() {
    app.people = []
    app.photos = {}
    message = 'People and photos cleared from this page.'
  }
</script>

<div class="stack">
  <h1>Names and photos</h1>
  <Explain>
    <p>
      The layout uses <strong>fields</strong> that change for each person. Here you decide which fields exist and, if you want finished cards from this tool,
      load your list of people and their photos.
    </p>
    <p>
      If a manufacturer or your own card software will add the names, you can skip loading people: the export includes a template data file and exact
      instructions instead.
    </p>
  </Explain>

  <div class="privacy" role="note">
    <strong>Private by design.</strong> Names and photos are processed inside this browser tab and are never uploaded or saved. They are gone when you
    close or reload the page; only the design itself is kept.
  </div>

  <section class="card stack">
    <h2><Help term="Variable data">Fields on the card</Help></h2>
    <div class="tablewrap">
      <table>
        <thead>
          <tr><th>Label</th><th>Column name in your list</th><th>Example shown in the design</th><th>Required</th><th>Used</th><th></th></tr>
        </thead>
        <tbody>
          {#each fields as f, i (i)}
            <tr>
              <td><input type="text" bind:value={f.label} onchange={() => app.commit()} aria-label="Label" /></td>
              <td><input type="text" value={f.key} onchange={(e) => (renameKey(f, e.currentTarget.value), (e.currentTarget.value = f.key))} aria-label="Column name" disabled={f.kind === 'photo'} /></td>
              <td><input type="text" bind:value={f.sample} onchange={() => app.commit()} aria-label="Example" /></td>
              <td class="c"><input type="checkbox" bind:checked={f.required} onchange={() => app.commit()} aria-label={`${f.label} required`} /></td>
              <td class="c">{#if usedKeys.has(f.key)}<span class="chip good">On card</span>{:else}<span class="chip">Not placed</span>{/if}</td>
              <td class="c">
                <button class="btn small quiet" disabled={usedKeys.has(f.key)} title={usedKeys.has(f.key) ? 'Remove it from the layout first' : 'Remove this field'} onclick={() => (fields.splice(i, 1), app.commit())}>Remove</button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="row">
      <button class="btn small" onclick={addField}>Add a field</button>
      <button class="btn small quiet" onclick={() => download('people-template.csv', csvTemplate(app.design), 'text/csv')}>Download a blank list template (CSV)</button>
    </div>
    {#if app.explain}
      <p class="small muted">
        Think about what really needs to be on the card. Everything printed on a lost badge helps whoever finds it. France’s cybersecurity agency (ANSSI)
        advises leaving off the company name and address, job titles and anything that shows what the badge opens, and using a neutral return address. That is a
        trade-off: guards and colleagues check a badge by eye, so most organisations keep a large photo, a first name and a colour-coded category.
      </p>
    {/if}
  </section>

  <section class="card stack">
    <h2>Load people (optional)</h2>
    <div class="row">
      <button class="btn" onclick={() => csvInput?.click()}>Choose a list (CSV)…</button>
      <button class="btn" onclick={() => photoInput?.click()} disabled={busy}>{busy ? 'Reading photos…' : 'Choose photos…'}</button>
      <button class="btn quiet" onclick={addPerson}>Add one person by hand</button>
      {#if app.people.length || Object.keys(app.photos).length}
        <button class="btn quiet" onclick={clearPeople}>Clear people and photos</button>
      {/if}
      <input bind:this={csvInput} type="file" accept=".csv,text/csv" hidden onchange={loadCsv} />
    </div>
    {#if pending}
      <div class="warnbox stack" role="alertdialog" aria-label="Replace or add people">
        <p>
          The list has {pending.people.length} {pending.people.length === 1 ? 'person' : 'people'}, and there {app.people.length === 1 ? 'is 1 person' : `are ${app.people.length} people`} here already.
          Photos already loaded stay either way.
        </p>
        <div class="row">
          <button class="btn primary" onclick={() => takeList('replace')}>Replace {app.people.length === 1 ? 'the 1 person' : `the ${app.people.length} people`} here</button>
          <button class="btn" onclick={() => takeList('add')}>Add to them</button>
          <button class="btn quiet" onclick={() => (pending = null)}>Cancel</button>
        </div>
      </div>
    {/if}
    <div class="row hiddenrow">
      <input bind:this={photoInput} type="file" accept="image/*" multiple hidden onchange={loadPhotos} />
    </div>
    <p class="small muted">
      The list needs one row per person and a first row of column names. Photos are matched by file name to the <code>{photoField?.key ?? 'photo'}</code> column
      (for example <code>jordan-avery.jpg</code>). {Object.keys(app.photos).length} photo{Object.keys(app.photos).length === 1 ? '' : 's'} loaded.
    </p>
    {#if message}<p class="small status" role="status">{message}</p>{/if}

    {#if app.people.length}
      <div class="people">
        <div class="tablewrap list">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {#each fields as f (f.key)}<th>{f.label}</th>{/each}
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {#each app.people.slice(0, 200) as p, i (i)}
                {@const probs = problems(p)}
                <tr class:current={i === current}>
                  <td><button class="btn small quiet" onclick={() => (current = i)} aria-label={`Preview person ${i + 1}`} aria-pressed={i === current}>{i + 1}</button></td>
                  {#each fields as f (f.key)}
                    <td><input type="text" bind:value={p[f.key]} onfocus={() => (current = i)} aria-label={`${f.label}, person ${i + 1}`} /></td>
                  {/each}
                  <td>
                    {#if probs.length}<span class="chip warn" title={probs.join('; ')}>{probs[0]}{probs.length > 1 ? ` +${probs.length - 1}` : ''}</span>{:else}<span class="chip good">Ready</span>{/if}
                  </td>
                  <td><button class="btn small quiet" onclick={() => (app.people.splice(i, 1), (current = Math.max(0, Math.min(current, app.people.length - 1))))} aria-label={`Remove person ${i + 1}`}>Remove</button></td>
                </tr>
              {/each}
            </tbody>
          </table>
          {#if app.people.length > 200}<p class="small muted">Showing the first 200 of {app.people.length}. All of them are included when you export.</p>{/if}
        </div>
        {#if person}
          <div class="preview">
            <div class="pv" class:landscape={app.design.card.orientation === 'landscape'}>
              <CardPreview side={previewSide} record={person} />
            </div>
            <div class="row">
              <button class="btn small" onclick={() => (current = Math.max(0, current - 1))} disabled={current === 0}>← Previous</button>
              <span class="small muted">{current + 1} of {app.people.length}</span>
              <button class="btn small" onclick={() => (current = Math.min(app.people.length - 1, current + 1))} disabled={current >= app.people.length - 1}>Next →</button>
              {#if app.design.card.sides === 2}
                <button class="btn small quiet" onclick={() => (previewSide = previewSide === 'front' ? 'back' : 'front')}>Show {previewSide === 'front' ? 'back' : 'front'}</button>
              {/if}
            </div>
          </div>
        {/if}
      </div>
      <p class="small">
        {#if withProblems}
          <span class="chip warn">{withProblems} of {app.people.length} need attention</span>
        {:else}
          <span class="chip good">All {app.people.length} ready to print</span>
        {/if}
        <span class="muted">People and photos stay in this page only: they are gone when you close or reload it, so keep your list file to add new starters later.</span>
      </p>
    {/if}
  </section>
</div>

<style>
  .privacy {
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--good);
    border-radius: var(--radius);
    background: var(--good-soft);
    font-size: 0.9rem;
    max-width: 80ch;
  }
  .tablewrap {
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
  }
  th {
    text-align: left;
    padding: 0.3rem 0.4rem;
    font-size: 0.76rem;
    color: var(--muted);
    white-space: nowrap;
  }
  td {
    padding: 0.2rem 0.3rem;
    vertical-align: middle;
  }
  td.c {
    text-align: center;
    white-space: nowrap;
  }
  td input[type='text'] {
    min-width: 7rem;
    min-height: 32px;
  }
  tr.current {
    background: var(--accent-soft);
  }
  code {
    font-size: 0.85em;
    background: var(--line-2);
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
  }
  .status {
    padding: 0.4rem 0.7rem;
    background: var(--accent-soft);
    border-radius: 8px;
  }
  .people {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 240px;
    gap: 1rem;
    align-items: start;
  }
  .list {
    max-height: 420px;
    overflow-y: auto;
  }
  .preview {
    display: grid;
    gap: 0.5rem;
    justify-items: center;
    position: sticky;
    top: 0.6rem;
  }
  .pv {
    width: 170px;
  }
  .pv.landscape {
    width: 230px;
  }
  @media (max-width: 900px) {
    .people {
      grid-template-columns: 1fr;
    }
  }
</style>
