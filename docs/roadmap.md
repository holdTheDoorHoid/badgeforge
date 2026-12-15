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
  high resolution rather than kept as vector.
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
4. Supplier-specific export presets: guides inside or outside the press file,
   crop marks on or off, uneven bleeds.
5. A PDF/X-4 output intent, or an optional preflight step.
6. Work through the supplier outreach plan in `docs/outreach/`, record the
   replies in the datasets, and fix the inconsistent records the plan lists.
7. Have a hologram maker review the layered hologram artwork and brief.
8. Self-expiring paper visitor badges and adhesive label sizes as card types.
9. Other card sizes and a second language.
10. A dated data-refresh routine: recheck every source and price on a schedule
   and show the age of each record.

## Hosting

GitHub Pages today. The build is a folder of static files with relative
paths, so moving to Cloudflare Pages needs no code change: point Cloudflare at
the repository with build command `npm run build` and output folder `dist`.
