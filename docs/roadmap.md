# Project plan

## What badgeforge is for

Most organisations buy staff badges without anyone telling them which card
technology is safe, which security features are worth paying for, or what a
card factory needs to receive. The survey behind this project
(`docs/research/survey.md`) found no existing tool that covers more than two of
these five jobs: layout, security-feature guidance, credential selection,
press-ready export and multi-supplier pricing. badgeforge does all five in one
guided flow, in the browser, for free.

Design principles:

- **Secure by default, never by force.** Recommended options come first and
  weak ones carry a plain warning with a suggested upgrade, but nothing is
  hidden from someone who has to match existing door readers.
- **Price is always in view.** Every choice updates a cost estimate with its
  basis shown, so security and budget are weighed together.
- **No assumed knowledge.** Explanations are on by default and can be switched
  off; every term has a short definition.
- **Honest about uncertainty.** Every fact has a source. Where no public
  figure exists the tool says "quote only" or "ask" instead of guessing.
- **Private.** Nothing leaves the browser.

## What is built (version 0.1)

- Seven-step guided flow with free movement between steps
- Route-aware filtering: pick a printer or supplier first, or design first and
  watch the list of who can make it narrow
- Credential technology catalogue with verdicts and known issues
- Security feature catalogue grouped by who can check each feature
- Layout editor with live checks tied to sourced rules, and one-click fixes
- Generators for guilloche, microtext, line patterns, UV artwork and barcodes
- Batch personalisation from a CSV and photos, all in the browser
- Manufacturer package: press PDF with spot colours, overprint, layers, bleed
  and crop marks; layered guide PDF; SVG; proofs; specification sheet
- Desktop printer package: card images, K and UV panel images, sample PDF,
  finished cards
- Transparent security checklist and sourced cost estimate

Added in version 0.2:

- A library of designs in the browser, with a menu to switch, rename,
  duplicate, clear and delete them
- Brand kit: organisation name, three colours with Pantone references,
  typeface and an uploaded logo, applied to every template
- Template gallery: five staff layouts, contractor, three visitor passes and a
  temporary pass, each drawn as a sample card in the user's brand
- Visitor and temporary passes rated against their own checklist, with sourced
  good-practice notes
- Hologram designer, with layered artwork and a brief in the manufacturer
  package
- Covert checks: a chosen misspelt copy in microtext or hologram text, and
  secret marks
- Checking playbook PDF in guard and supervisor editions
- Light and dark colour themes with a switch
- A supplier outreach pack in `docs/outreach/` (drafts only; nothing has been
  sent)

Added in version 0.3:

- Cards made in two stages: a supplier prints the design without names, and
  the organisation adds names and photos on site. Stage views in the editor,
  checks for what a card printer cannot add over a factory print, a factory
  package and an on-site printing package with an alignment test, and sourced
  advice on surface finish, clearance and blank stock control
- Five more staff layouts with more character (arc, slant, panel, engraved,
  orbit)
- The playbook's cheat sheet always fits one page, groups repeated checks, and
  uses the brand colour and logo
- A round of testing by five role-played users, from a nine-person bakery to a
  38,000-person manufacturer and a card maker's prepress desk; what they found
  and what was changed is in `docs/testing/2026-12-personas.md`. The main
  results:
  - Names in Polish, Vietnamese, Greek, Cyrillic and other extended Latin
    scripts print correctly, and letters no bundled typeface can draw are
    flagged per person
  - Press files: pictures converted to CMYK, greys in black only, hologram
    artwork kept out of the press PDF, bleed stretched to what the supplier
    asks for
  - The supplier's specification no longer carries the rating or the budget;
    those are in a separate folder for the buyer, and a tender copy leaves out
    the hidden checks
  - A supplier package can include the filled-in list, the photos and a
    finished card for each person
  - A "no chip, photo badge" choice, a feature set for small bureau orders,
    and a rating that gives nothing for hidden items or features the route
    cannot make
  - Keyboard access to every item's settings in the layout editor

Added in version 0.5:

- Security levels on the Start step for staff and contractor cards: Basic,
  Medium, High and Maximum. One choice sets how the card is made, the chip
  and the security features, and places each feature where the layout keeps
  room for it (ghost photo, hologram, microtext, ultraviolet artwork, fine
  lines, colour blend, repeated details on the back, a secret mark). The
  levels are listed in `src/lib/data/levels.json` and built from the existing
  feature presets
- Every layout checked against the tool's own rules and corrected: portraits
  are at least 26 by 32 mm in the usual proportions (round portraits became
  ovals), nothing sits inside the safe margin, and no text overflows its box.
  A test now fails if any layout, bare or at any level, raises a check
- Still to do: a two-stage card (factory print plus details added on site)
  still shows its on-site checks, each with a one-click fix, after a level is
  applied

Added in version 0.4:

- Twenty-nine typefaces instead of five, grouped by look: plain, warm and
  geometric sans-serifs, narrow faces, serifs and fixed-width. All are openly
  licensed. They include stand-ins with the same letter widths as Arial, Times
  New Roman and Calibri, and the faces most often named in brand guides that
  use free fonts. A claim that one face matches another is shown only where
  its maker says so, with the source in `src/lib/data/typefaces.json`
- Upload your own font (TTF, OTF or WOFF) for a brand typeface that is not in
  the list. The file stays in the browser; designs and export packages carry
  outlines only, never the font
- Changing the brand typeface now changes all the text that followed the old
  one, not only the organisation name
- Typefaces are fetched when first used, so the tool starts with three of them
  loaded and not all twenty-nine

## Known gaps

These are stated in the interface or the README where they affect a user.

- **Sources that could not be read.** The HID, Entrust, NPSA and CardLogix
  sites refused automated reading during the survey, so those entries rest on
  reseller-hosted documents and are marked as such. They need a manual check.
- **Supplier feature lists are partial.** Most card makers publish no list of
  what they offer, so the tool says "ask" for most supplier and feature pairs.
- **Prices are thin outside desktop printing.** Factory and high-security
  prices are almost never published. Security-feature costs are mostly
  "quote only".
- **The press PDF is not certified PDF/X.** It separates correctly in
  Ghostscript but has not been through a commercial preflight or a RIP.
- **Logos are embedded as images in the PDF.** An SVG logo is rasterised at
  high resolution rather than kept as vector. The original file travels in
  the package so a supplier can place it.
- **Colour is a plain conversion.** CMYK values come from a formula with no
  colour profile. Pantone references are passed on as text, not as spot
  separations. Fine security line work is drawn in mixed process colours.
- **Factory personalisation is a ticked box.** Laser engraving, raised data,
  CLI/MLI and clear windows have no zones on the layout and no per-field
  method, so a polycarbonate card is only partly specified.
- **Optically variable ink has no artwork layer.** It is listed in the
  specification but not drawn.
- **A ticked feature can have nothing behind it.** Some features only exist
  once something on the layout carries them. The tool says so, but the rating
  still counts them.
- **Names in Chinese, Japanese, Korean and other scripts outside Latin, Greek
  and Cyrillic** cannot be drawn. The tool flags each one instead of printing
  empty boxes.
- **The testers were AI agents.** The December 2026 round found real defects,
  but no working supplier or prepress desk has yet reviewed a package.
- **Two-stage advice rests on few sources.** No printer maker publishes a
  tolerance for placing a print on a pre-printed card; the 2 mm clearance is
  one card maker's example. No source was found that says outright that a
  colour ribbon cannot print a light colour over a dark one, so the tool
  explains the mechanism instead. Whether a UV-coated card accepts desktop
  printing is not published anywhere we could read.
- **One card size.** Only the standard CR80 card; no CR79, key tags or
  oversized event badges.
- **No direct printing.** Browsers cannot drive card printers, so the tool
  exports files for the printer's own software.
- **English only**, US dollars only.

## Next

Roughly in order of value to users:

1. Have a prepress professional and one or two card suppliers review a sample
   package, and fix what they find.
2. Verify the blocked-source entries by hand and add missing printer models.
3. Vector logo import (SVG kept as paths in the PDF).
4. Real separations: Pantone and metallic spot colours, an ink layer for
   optically variable ink, and security line work in one solid ink.
5. Zones for laser engraving, raised data, CLI/MLI and clear windows, with a
   personalisation method per field.
6. Supplier-specific export presets: guides inside or outside the press file,
   crop marks on or off, uneven bleeds.
7. A PDF/X-4 output intent, or an optional preflight step.
8. A tender annex for large buyers: data handling, key ceremony, audit and
   acceptance testing.
9. Work through the supplier outreach plan in `docs/outreach/` and record the
   replies in the datasets.
10. Prices for printer options, chip encoding and stepped bureau orders; a
    warning for PVC cards with on-site lamination.
11. Have a hologram maker review the layered hologram artwork and brief.
12. A layout that fits a 1024 px window, and a full keyboard and screen-reader
    review.
13. Typefaces for Chinese, Japanese and Korean names.
14. Italic styles, WOFF2 files and variable-font weights for uploaded fonts.
    Today an upload fills up to three upright weights (regular, semibold,
    bold).
14. Self-expiring paper visitor badges and adhesive label sizes as card types.
15. Other card sizes and a second language.
16. A dated data-refresh routine: recheck every source and price on a schedule
    and show the age of each record.

The remaining findings from the December 2026 test round are listed at the
end of `docs/testing/2026-12-personas.md`.

## Hosting

GitHub Pages today. The build is a folder of static files with relative
paths, so moving to Cloudflare Pages needs no code change: point Cloudflare at
the repository with build command `npm run build` and output folder `dist`.
