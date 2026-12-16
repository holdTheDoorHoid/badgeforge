# badgeforge

Design a secure staff ID badge in your browser, see what each choice does to
security and cost, and export files that a card manufacturer or a desktop card
printer can use.

**Open the tool:** https://holdthedoorhoid.github.io/badgeforge/

Nothing is uploaded. The design is saved in your browser; names and photos
stay in memory and are gone when you close the tab.

## What it does

badgeforge walks you through seven steps. You can jump between them freely.

1. **Start.** Enter your brand (name, colours, typeface, logo) and pick a starting
   layout from sample cards drawn in that brand: staff, contractor, visitor
   or temporary pass. Every layout comes ready to use: the tool's own checks
   find nothing to fix on it. For a staff or contractor card, pick a security
   level (Basic, Medium, High or Maximum) and the way the card is made, the
   chip and the security features are all set up for you, each feature in the
   place the layout keeps for it. You can stop there or change any single
   choice later. Then say how many cards you need and how they will be
   made: on your own desktop printer, by a manufacturer, or undecided. Choosing a specific
   printer or supplier limits later steps to what it can produce. Leaving it
   open shows everything, and the list of who can make the design narrows as
   you add things. With a manufacturer you also say who adds each person's
   name and photo: the supplier, or you, later, on your own card printer.
   The second way is for cards that arrive from the factory with the design
   but no names, and are finished on site when someone joins.
2. **Technology.** Choose what opens the door. Each credential technology is
   rated from public research, with known attacks, typical card prices and what
   to ask your installer. Weak options such as 125 kHz proximity and MIFARE
   Classic stay available with a clear warning and a suggested upgrade. A
   badge that will never open a door can be marked "no chip: a photo badge",
   and the tool stops asking for one.
3. **Security features.** Holograms, UV inks, guilloche, microtext, laser
   engraving and many more, grouped by who can check them: anyone at a glance,
   a guard with a simple tool, or a laboratory. Each has a plain explanation,
   how to check it, what it costs, how long it takes and who can make it.
4. **Layout.** Drag-and-drop editor for the front and back, with a live cut
   line, safe area and chip, stripe and slot zones. Checks run as you work and
   most have a one-click fix. You can design the hologram itself here
   (background, main image, a second image that appears on tilting, tiny text
   round the edge), and plant covert checks: one deliberately misspelt copy
   in the microtext, or a secret mark at an exact spot. For cards made in two
   stages you can look at the factory print and the on-site print separately,
   and the checks point out anything a card printer cannot add on top of the
   factory print, such as white lettering on a coloured band.
5. **People.** Define the fields that change per person. Optionally load a CSV
   and photos to produce finished cards. Each person is checked: a missing
   photo, a name too long for its box, or a letter the typeface cannot draw
   is flagged before anything is exported.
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

- Press PDF: text and shapes as vector outlines, CMYK with black text and
  greys on the black plate only, bleed to the supplier's requirement, crop
  marks. Logos and photos are pictures, converted to CMYK; your original logo
  file is included
- UV inks, hologram and foil areas as named spot colours set to overprint, on
  their own PDF layers
- A layered guide PDF with sample data, cut line, safe area and chip positions
  on a non-printing layer
- SVG artwork and PNG proofs, including a simulated UV view
- A specification sheet: card build, chip, feature briefs, colours, photo and
  data requirements, open design issues, and questions to settle with the
  supplier
- A CSV data template and the editable design file
- If the supplier prints the names and you loaded your people: the filled-in
  list, the photos, and a finished card for each person
- Your security checklist and cost estimate in a separate folder, kept out of
  what the supplier sees
- Optionally, a copy for comparing suppliers that leaves out the hidden
  checks and the design file

- For a custom hologram: the artwork at ten times size with each part on its
  own layer, and a written brief for the hologram maker

**Checking playbook (PDF)**

- A one-page cheat sheet: the card with numbered call-outs and the routine
  person, feel, look and, where something on the pass changes with the light,
  tilt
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

- Card images at the printer's resolution for each side, and a background
  image with no sample person on it for your card software
- Separate black (K) and UV panel images where the design uses them
- A list of what the printer needs: two-sided printing, a UV ribbon,
  lamination, and who encodes the chips
- A print-at-size sample PDF
- Optionally, one PDF of finished cards for everyone in your list
- A specification sheet with field positions for your card software

**Cards made in two stages**

When a supplier prints the design and you add names and photos on site, the
two packages split the card between them:

- The factory package holds the card as it leaves the factory, with no names,
  photos or anything else you marked as added on site. The guide PDF outlines
  the areas you will print on later, the proofs show the card both as
  delivered and finished, and the read-me lists what to settle with the
  supplier first.
- The on-site printing package holds only what your printer adds, with the
  rest of the card left white. It includes an alignment test to print on one
  pre-printed card before the real ones, a picture of the finished card for
  comparison, and, if you loaded a list, one PDF of everyone's details.

## Limits you should know about

- **Typefaces.** Twenty-nine openly licensed typefaces are built in. For any
  other, upload the font file (TTF, OTF or WOFF, not WOFF2) from a copy your
  organisation is licensed to use. An uploaded font stays in the browser it
  was uploaded to: a design opened on another computer shows the text in a
  stand-in face, with a warning, until the font is uploaded there too. There
  are no italics, and three weights (regular, semibold, bold).
- **Estimates are not quotations.** Prices are planning ranges compiled from
  public sources, each marked as published, derived or estimated. Ask suppliers
  for quotes.
- **The press PDF is not certified PDF/X.** It follows the common requirements
  (vector, CMYK, spot colours, bleed, outlined fonts) and separates correctly
  in Ghostscript, but a supplier's prepress team may still ask for changes.
  Colours are a plain conversion with no colour profile, and Pantone
  references are passed on as text.
- **Names in scripts other than Latin, Greek and Cyrillic cannot be printed.**
  Polish, Vietnamese, Turkish and similar names print correctly. Chinese,
  Japanese, Korean, Arabic and others are flagged, not drawn.
- **The security checklist counts what is on the design.** It cannot see how
  keys are managed, how readers are set up or whether a supplier has
  confirmed a feature, so "met" means met on paper.
- **Tested by role-play, not yet by a supplier.** A round of five simulated
  users is written up in `docs/testing/2026-12-personas.md`, with what was
  fixed and what was left.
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
