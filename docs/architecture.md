# How badgeforge is put together

badgeforge is a static site. All work happens in the browser tab.

## One design, one drawing list

A design is a plain JSON object (`Design` in `src/lib/model/types.ts`): card
size and orientation, chosen technologies and features, the production route,
and the elements on each side with positions in millimetres measured from the
top-left corner of the finished card.

`src/lib/render/elements.ts` turns a side of the design into a flat list of
vector shapes, each tagged with the layer it prints on (artwork, black, one of
four UV inks, hologram, technical guides, placeholder). Text is converted to
outlines with opentype.js at this point, so no output depends on fonts being
installed anywhere.

That one list feeds every output:

- `render/svg.ts` draws the on-screen preview and the SVG files
- `export/raster.ts` rasterises the SVG for PNG proofs and printer images
- `render/pdf.ts` writes the PDF

Because they share a source, what you see is what is exported.

## The PDF writer

No JavaScript PDF library offers spot colours, overprint and layers together,
so `render/pdf.ts` writes page content itself and uses pdf-lib only as the
file container and image embedder. It produces:

- `/Separation` colour spaces for each special ink, with a visible alternate
  colour so the file previews sensibly
- overprint (`OP`, `op`, `OPM 1`) so special inks do not knock out the artwork
- optional content groups, which appear as layers in Acrobat and Illustrator
- `TrimBox` and `BleedBox`, and crop marks in the registration colour
- black as K only, colours as CMYK (or RGB for suppliers that ask for it)

A test runs the result through Ghostscript's `tiffsep` device and checks that
each special ink lands on its own plate.

## Engines

`src/lib/engine/` holds four small pure modules:

- `routes.ts` answers "can this route make that feature or technology?" and
  works out which printers and suppliers fit the whole design
- `pricing.ts` builds the cost estimate from the datasets
- `security.ts` scores the design against a published checklist, so the rating
  can always be explained item by item
- `lint.ts` runs the layout checks; each check refers to a rule in
  `layout-rules.json` that gives the reason and source

## State and privacy

`src/lib/state.svelte.ts` holds one application state object with undo and
redo. The design is saved to `localStorage`. People and photos are held in
memory only and never saved or sent anywhere. There is no analytics and no
network request after the page has loaded.

## Hosting

`vite build` writes a static site with relative paths to `dist/`. The GitHub
Actions workflow in `.github/workflows/pages.yml` type-checks, tests, builds
and publishes it to GitHub Pages on every push to `main`. The same folder can
be served from Cloudflare Pages or any static host without changes.
