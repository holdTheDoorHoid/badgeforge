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

## Layouts, feature places and security levels

Each layout in `model/templates.ts` also names its feature places (`SLOTS`):
where a hologram, ghost photo, microtext line, ultraviolet artwork, fine-line
pattern, colour blend and secret mark go on that layout. `model/features.ts`
places and removes a feature's artwork using those places, whether the user
ticks one feature or picks a whole level. `engine/levels.ts` applies a
security level from `data/levels.json`: it keeps the chosen route if that
route can make the level, otherwise switches to the level's own, sets the
card body and chip, removes the previous level's features and places the new
ones. `tests/levels.test.ts` holds every layout to zero checks, bare and at
each level.

## Typefaces and letters

The bundled typefaces are listed in `src/lib/data/typefaces.json`, each with
its licence, the npm package its files come from, and a source. Where a face
is said to match a well-known one (Arimo and Arial, say), the record quotes
the maker's own words; faces with no such statement make no claim.
`npm run fonts` (`scripts/fonts.mjs`) reads that list, checks each licence
against the installed package, and writes the two generated modules
`render/fonts.files.ts` and `render/fonts.browser.ts`.

There are several hundred font files, so the browser fetches a face only when
a design uses it: `app.ensureFonts()` in `state.svelte.ts`. Inter is always
loaded, because it lends letters to every other face. Exports wait for the
faces they need before drawing.

A user can upload their own font (TTF, OTF or WOFF). `render/fontfile.ts`
reads the family name and weight from the file; `fontstore.ts` keeps the file
in the browser's IndexedDB. A design refers to it as `custom:` plus the family
name and never contains the font itself, so neither a saved design file nor an
export package passes the font on. Opened on a computer that lacks the font,
the text is drawn in Inter and the layout checks raise an error
(`font-not-here`) until the font is uploaded again.

Each bundled typeface comes as several files, one per script range (Latin,
Latin Extended, Vietnamese, Greek, Cyrillic, where the family has them).
`render/fonts.ts` keeps them in order and, for each letter, uses the first
file that has it, falling back to Inter. Nothing relies on the browser's own
font fallback, so the preview and the PDF always agree. `FontSet.missing()`
lists the letters no file can draw; the layout checks, the People step and
the Export step use it to flag a name before it prints as empty boxes.

## The PDF writer

No JavaScript PDF library offers spot colours, overprint and layers together,
so `render/pdf.ts` writes page content itself and uses pdf-lib only as the
file container and image embedder. It produces:

- `/Separation` colour spaces for each special ink, with a visible alternate
  colour so the file previews sensibly
- overprint (`OP`, `op`, `OPM 1`) so special inks do not knock out the artwork
- optional content groups, which appear as layers in Acrobat and Illustrator
- `TrimBox` and `BleedBox`, and crop marks in the registration colour
- black as K only, colours as CMYK (or RGB for suppliers that ask for it).
  The conversion in `render/colour.ts` uses no colour profile: greys and
  near-neutral colours go to black alone, and black is mixed into a colour
  only below mid-tone. Placed pictures are converted pixel by pixel with the
  same function and written as CMYK images with a soft mask
- the press file leaves out hologram artwork layers; they go in the hologram
  folder, and only the hologram's position is on the press file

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
  `layout-rules.json` that gives the reason and source. A check that is a
  fact about the tool's own arithmetic (a letter the typeface lacks, a
  picture with too few pixels, a feature the route cannot make) carries its
  reason in the code instead
- `people.ts` says what stands between one person's record and a card that
  prints correctly: an empty required field, a missing photo, a letter that
  cannot be drawn, or text that does not fit

## Who each export is for

`export/package.ts` builds the zips and keeps three readers apart:

- the supplier gets the artwork and a specification with no security rating
  and no budget
- the buyer gets those two in a `for-your-records` folder, with the editable
  design file
- a tender copy, for comparing suppliers, is drawn from a copy of the design
  with every hidden check removed and leaves out the design file

`bleedTo()` stretches colour blocks that run off the card to the bleed the
chosen supplier asks for, so templates drawn with a 3 mm bleed need no change.

## Cards made in two stages

A design can say that a supplier prints the card and the organisation adds
names and photos later (`design.personalise === 'onsite'`, with the printer in
`design.onsite`). `twoStage()` in `routes.ts` is the one test for it, and it
is only true when the main route is a supplier.

Each element belongs to one stage. Anything that uses a personal field, and
any fixed element the designer ticked as "added on site", belongs to the
second stage (`addedOnSite()` in `render/elements.ts`). So do stickers and
laminates, which go on after printing. Nothing else is stored: the split is
worked out from the design each time.

- The renderer takes `part: 'shell' | 'onsite'` and draws only that stage, on
  real layers. The editor's stage buttons, the factory press file and the
  on-site printing package all use it.
- `lint.ts` judges an on-site element by the on-site printer's limits, and
  checks what the factory prints underneath it: light lettering, or a photo
  over a factory colour, cannot be added by a card printer.
- `featureAvailabilityTwo()` asks the supplier first and the on-site printer
  second, and says which of the two would make a feature. `fit()` rates a
  supplier together with the on-site printer, and a printer together with the
  supplier.
- `pricing.ts` prices the supplier's card without personalisation and adds a
  line for the on-site supplies, plus the printer if it is not owned yet.

## The checking playbook

`src/lib/export/checks.ts` walks the design and returns a list of check
points: what to look at, where it is on the card in millimetres, how to check
it, what a genuine card shows and what gives a copy away. A check is marked
`restricted` when it only works while few people know it (a deliberate error,
a secret mark, a hidden image). `SECRET_FEATURES` in the same file lists the
features that are always restricted, however they were added.

`src/lib/export/playbook.ts` turns that list into a PDF. Text is real text in
a standard font. Card pictures are small vector PDFs made by the same PDF
writer as the print files and embedded once each; an enlarged detail is the
same picture drawn larger inside a clipping box. The guard edition is drawn
from a copy of the design with every restricted element removed, so the file
cannot leak them. General advice comes from `guidance.json`, and the sources
of every item used are printed at the back.

## Holograms

A hologram element may carry a design (`HoloArt`). `src/lib/gen/hologram.ts`
generates its parts as outlines, and each part is drawn on its own export
layer (`Holo-Background`, `Holo-Image-A`, `Holo-Image-B`, `Holo-Microtext`),
which the press PDF writes as separate spot colours. On screen the layers are
filled with a foil-like gradient that shifts with a tilt value, and the second
image replaces the first past the halfway point.

## State and privacy

`src/lib/state.svelte.ts` holds one application state object with undo and
redo. Designs are saved to `localStorage`, one key per design plus an index,
and the brand kit is remembered separately so a new design starts in the same
brand. People and photos are held in
memory only and never saved or sent anywhere. There is no analytics and no
network request after the page has loaded.

## Hosting

`vite build` writes a static site with relative paths to `dist/`. The GitHub
Actions workflow in `.github/workflows/pages.yml` type-checks, tests, builds
and publishes it to GitHub Pages on every push to `main`. The same folder can
be served from Cloudflare Pages or any static host without changes.
