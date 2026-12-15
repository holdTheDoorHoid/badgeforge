# badgeforge

Design a secure staff ID badge in your browser, see what each choice does to
security and cost, and export files that a card manufacturer or a desktop card
printer can use.

**Open the tool:** https://holdthedoorhoid.github.io/badgeforge/

Nothing is uploaded. The design is saved in your browser; names and photos
stay in memory and are gone when you close the tab.

## What it does

badgeforge walks you through seven steps. You can jump between them freely.

1. **Start.** Enter your brand (name, colours, logo) and pick a starting
   layout from sample cards drawn in that brand: staff, contractor, visitor
   or temporary pass. Then say how many cards you need and how they will be
   made: on your own desktop printer, by a manufacturer, or undecided. Choosing a specific
   printer or supplier limits later steps to what it can produce. Leaving it
   open shows everything, and the list of who can make the design narrows as
   you add things.
2. **Technology.** Choose what opens the door. Each credential technology is
   rated from public research, with known attacks, typical card prices and what
   to ask your installer. Weak options such as 125 kHz proximity and MIFARE
   Classic stay available with a clear warning and a suggested upgrade.
3. **Security features.** Holograms, UV inks, guilloche, microtext, laser
   engraving and many more, grouped by who can check them: anyone at a glance,
   a guard with a simple tool, or a laboratory. Each has a plain explanation,
   how to check it, what it costs, how long it takes and who can make it.
4. **Layout.** Drag-and-drop editor for the front and back, with a live cut
   line, safe area and chip, stripe and slot zones. Checks run as you work and
   most have a one-click fix. You can design the hologram itself here
   (background, main image, a second image that appears on tilting, tiny text
   round the edge), and plant covert checks: one deliberately misspelt copy
   in the microtext, or a secret mark at an exact spot.
5. **People.** Define the fields that change per person. Optionally load a CSV
   and photos to produce finished cards.
6. **Review.** Layout checks, a transparent security checklist, a cost
   estimate with sources, and every printer and supplier that can make it.
7. **Export.** One zip for a manufacturer or one for a desktop printer, and
   a checking playbook for the people who look at passes.

The menu at the top left holds your designs. Keep several (a staff badge, a
visitor pass, a contractor pass), switch between them, rename, duplicate,
clear or delete them, and save any of them to a file. Designs stay in your
browser. The button at the top right switches between light and dark colours.

Explanations are on by default for people new to the subject. Turn them off
with the **Explanations** switch in the header. Underlined terms open a short
definition.

## What you get

**Manufacturer package**

- Press PDF: vector artwork, CMYK with black text on the black plate only,
  bleed, crop marks, all fonts converted to outlines
- UV inks, hologram and foil areas as named spot colours set to overprint, on
  their own PDF layers
- A layered guide PDF with sample data, cut line, safe area and chip positions
  on a non-printing layer
- SVG artwork and PNG proofs, including a simulated UV view
- A specification sheet: card build, chip, feature briefs, colours, photo and
  data requirements, and questions to settle with the supplier
- A CSV data template and the editable design file

- For a custom hologram: the artwork at ten times size with each part on its
  own layer, and a written brief for the hologram maker

**Checking playbook (PDF)**

- A one-page cheat sheet: the card with numbered call-outs and the routine
  person, feel, look, tilt
- Every check on this card, one by one: where it is (with an enlarged
  picture), how to check it, what a genuine card shows, what gives a copy away
- Checking a face against a photo, the tools needed, signs of tampering, and
  what to do when a check fails, each drawn from published guidance that is
  listed at the back
- A page showing your other pass types, so a guard knows which is which
- Samples: [guard copy](docs/samples/playbook-guard-sample.pdf) and
  [supervisor copy](docs/samples/playbook-supervisor-sample.pdf), made from a
  fictional design
- Two editions. The **guard copy** leaves out the covert checks, and its
  pictures are drawn without them, so nothing can be found by enlarging the
  file. The **supervisor copy** gives their exact positions.

**Desktop printer package**

- Card images at the printer's resolution for each side
- Separate black (K) and UV panel images where the design uses them
- A print-at-size sample PDF
- Optionally, one PDF of finished cards for everyone in your list
- A specification sheet with field positions for your card software

## Limits you should know about

- **Estimates are not quotations.** Prices are planning ranges compiled from
  public sources, each marked as published, derived or estimated. Ask suppliers
  for quotes.
- **The press PDF is not certified PDF/X.** It follows the common requirements
  (vector, CMYK, spot colours, bleed, outlined fonts) and separates correctly
  in Ghostscript, but a supplier's prepress team may still ask for changes.
- **Security artwork is a starting point.** The generated guilloche, microtext
  and UV art are real vector artwork, but features made with factory tooling
  (holograms, optically variable inks, laser engraving) are specified in a
  brief for the supplier, who originates them.
- **A designed hologram is a design intent, not a master.** A hologram maker
  redraws the artwork for their own process, and the on-screen foil effect is
  only an impression. Custom holograms have origination costs, minimum orders
  and lead times of weeks; ask for a proof.
- **The playbook is guidance, not a procedure.** The checks come from your
  design; the general advice comes from published sources. Your site
  instructions and local law come first.
- **A printed card is not authentication.** People are poor at spotting fake
  photo IDs. The strongest protection is a credential the reader verifies
  cryptographically, with keys your organisation controls.
- **Supplier and printer data goes stale.** Every record lists its sources and
  the date it was checked. Corrections are welcome; see `docs/data.md`.
- **For your own organisation's badges only.** badgeforge has no templates for
  government identity documents and must not be used to imitate anyone else's
  credentials.

## Run it locally

```bash
npm install
```

```bash
npm run dev
```

Other commands: `npm test` (unit tests and dataset checks), `npm run check`
(type check), `npm run build` (static site in `dist/`).

The build is a plain static site with relative paths, so it can be served from
GitHub Pages, Cloudflare Pages or any file host.

## How it is built

TypeScript, Svelte 5 and Vite. No server.

- `src/lib/data/` holds the datasets as JSON, each record with sources
- `src/lib/engine/` holds the route constraints, cost estimate, security
  checklist and layout checks
- `src/lib/gen/` generates guilloche, microtext, line patterns and barcodes
- `src/lib/render/` turns a design into one list of vector shapes that feeds
  the on-screen preview, SVG, PNG and PDF, so they always agree
- `src/lib/export/` builds the packages
- `src/lib/steps/`, `src/lib/editor/` and `src/lib/ui/` are the interface

See `docs/architecture.md` for more, `docs/roadmap.md` for the plan and known
gaps, and `docs/research/survey.md` for the survey the datasets were built
from. The plan for asking suppliers to check and extend their entries is in
`docs/outreach/`.

## Contributing

The most useful contributions are corrections to the datasets: a supplier's
current artwork specification, a printer's real capabilities, a price with a
source. `docs/data.md` explains the format and the rules (every fact needs a
source; no invented numbers).

## Licence

Code: Apache-2.0 (`LICENSE`). Data and documentation: CC BY 4.0
(`LICENSE-DATA.md`). Bundled fonts and libraries: see `NOTICE`.

badgeforge is not affiliated with, or endorsed by, any card, printer or reader
manufacturer. Product names are trademarks of their owners.
