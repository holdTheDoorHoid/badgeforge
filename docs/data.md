# The datasets, and how to correct them

Everything badgeforge says about technologies, security features, printers,
suppliers and prices comes from JSON files in `src/lib/data/`. The interface
only displays and reasons over these files, so fixing a file fixes the tool.

## Rules

1. **Every fact needs a source.** Each record has a `sources` list with a
   title, a URL and the date the page was read. Prefer the maker's own
   datasheet or specification page over a reseller or a blog.
2. **No invented numbers.** If a figure cannot be found, leave the field out.
   The interface shows "not published" rather than a guess.
3. **Say how much trust a price deserves.** Every price is a range with a
   `basis`:
   - `published`: a list price or quotation on a public page
   - `derived`: worked out from published figures (say how in `note`)
   - `estimate`: an industry rule of thumb with a source, clearly labelled
4. **Describe attacks defensively.** Known weaknesses of a credential are
   summarised so a buyer can decide, with a citation. No step-by-step detail.
5. **Plain words first.** `summary` is for someone new to the subject, in one
   or two sentences. `detail` is for experts.
6. **Ids are permanent.** Ids are lower-case words joined by hyphens. Saved
   designs refer to them, so do not rename an id; add a new record instead.

`npm test` checks the files for missing sources, broken references between
files, bad ranges and unknown values. Run it before opening a pull request.

## Files

| File | What it holds | Type in `src/lib/model/types.ts` |
| --- | --- | --- |
| `credential-techs.json` | Chips, stripes and mobile credentials, with a verdict and known issues | `CredentialTech` |
| `security-features.json` | Physical security features and where they can be made | `SecurityFeature` |
| `printers.json` | Desktop card printers and their capabilities | `Printer` |
| `manufacturers.json` | Card manufacturers and print bureaus, with artwork requirements | `Manufacturer` |
| `layout-rules.json` | The layout checks and the reason for each | `LayoutRule` |
| `pricing.json` | Base card prices by route and quantity | `PricingData` in `src/lib/data/index.ts` |
| `presets.json` | Ready-made sets of features, each for named kinds of production route | `FeaturePreset` |
| `levels.json` | The four security levels: which feature preset, card technology and production routes each one sets up. Tool configuration built from the other files, so it carries no sources of its own | `SecurityLevel` in `src/lib/data/index.ts` |
| `typefaces.json` | The bundled typefaces: licence, font package, style group, and any sourced tie to a well-known typeface | `FontInfo` in `src/lib/render/fonts.ts` |
| `glossary*.json` | Short definitions behind the underlined terms | `GlossaryTerm` |
| `guidance.json` | Advice on checking passes, on visitor and contractor passes, and on cards finished on site (group `shell`), used by the playbook and the Start step | `Guidance` in `src/lib/data/index.ts` |

The type definitions are the reference for every field and carry comments
explaining what each one means.

## Not stated means left out

A field holds only what a source says. When a source is silent the field is
left out or left empty, and the tool says "not published" or applies a
default that it names on screen.

- `materials: []` means the card bodies are not stated. A list is never
  narrowed to what happened to be mentioned: a maker whose only material on
  record is recycled PVC for bank cards has an empty list.
- `artwork.colourMode` is left out when the supplier does not say. `either`
  is used only when the supplier accepts both.
- A printer's `marginMm` is left out when the maker does not publish it. The
  tool then assumes 1 mm for a direct-to-card printer, or printing over the
  edge for other kinds, and says so.
- `leadTimeDays` is paired with `leadTimeUnit` (`working` or `calendar`) when
  the source says which kind of day it means. Weeks are converted to calendar
  days.
- `region` is `unknown`, with country "Not stated", when no page read says
  where a supplier is. A phone number or a domain is not enough.
- `mentions` lists security options a supplier names without describing them,
  such as "hologram" with no word on how it is made. They are shown as things
  to ask about and are never matched to a feature id.
- `moq` is the smallest order of printed cards. A shop that sells single
  blank cards has no `moq` unless it states one for printing.
- A supplier's `url` is where its card service starts, which may be a section
  of a larger site.
- A printer's `status` follows the maker's own listing. It is `discontinued`
  when the maker says so, files the model as legacy, has dropped it from its
  catalogue or has retired the brand. A price on a discontinued model is a
  reseller's remaining-stock price and its note says so.
- The base price for a class may come from suppliers listed in another class
  when nobody in the class publishes prices. The note on the price says so.

`npm test` checks most of these.

## How the pieces connect

- A **security feature** lists the production classes that can make it
  (`routes`) and, for desktop printers, the capability flags the printer must
  have (`needsPrinterFlags`). A printer lists its `flags` and `optionalFlags`.
  A feature is offered on a printer only when every needed flag is present.
- A **manufacturer** lists the feature ids and technology ids it is known to
  supply. `featuresComplete: false` means the list is only what could be
  confirmed publicly; the interface then says "ask" rather than "no".
- A manufacturer's `artwork` block drives the export: bleed, safe margin,
  resolution, colour mode. `published: false` means no public specification was
  found and common defaults are used (3 mm bleed, 3 mm safe margin, CMYK,
  outlined fonts), which the specification sheet states openly.
- A **credential technology** has a `verdict` (`recommended`, `conditional`,
  `avoid`), a `strength` from 0 to 5 that feeds the security checklist, and
  `upgradeTo` ids suggested when the verdict is not `recommended`.

## Correcting a record

1. Find the record by its `id`.
2. Change the field and add or update the source that supports the change,
   with today's date in `retrieved`.
3. Run `npm test`.
4. Open a pull request that says what changed and why.

If you work for a supplier or printer maker and your entry is wrong or
missing, an issue with a link to your public specification is enough.

## Things the data cannot tell you

- Whether a supplier will take your order, at what price, or how fast. Ask.
- Whether your readers accept a given card. That depends on reader firmware
  and configuration; settle it in writing with your installer.
- Whether a security feature will stop a determined forger. The ratings
  compare features with each other; they are not guarantees.
