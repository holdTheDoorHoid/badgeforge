# Supplier questionnaire

A structured set of questions for a card supplier or a printer maker who is
willing to help fill in their badgeforge entry. Every question names the
dataset field it fills, so an answer can be recorded without interpretation.

How to use it:

- Do not send this with a first message. Offer it once a supplier has replied,
  or paste only the parts that matter to them.
- A supplier can answer as much or as little as they like. A brochure, price
  list or artwork guide PDF that covers the same ground is just as good.
- "Maps to" gives the file and field in `src/lib/data/`. The field meanings are
  in `src/lib/model/types.ts`. How to record an answer, and how to cite it, is
  in `README.md` in this folder.
- Leave a field out of the dataset when the supplier does not answer. Never
  fill a gap with a guess.
- Anything the supplier marks "not for publication" stays out of the
  repository, including issues and commit messages.

The two long checklists (credential technologies and security features) are
generated from the datasets by `npm run outreach`. Do not edit them by hand.

## About this answer

| Question | Answer | Maps to |
| --- | --- | --- |
| Supplier or maker name | | `name` (suppliers), `brand` (printers) |
| Website, and the page organisations should use to enquire | | `url` |
| Date of this answer | | `sources[].retrieved`, and the date in `sources[].title` |
| Role of the person answering (for example sales, prepress, product) | | `sources[].note`. A role only: no personal name is published. |
| Are you answering on behalf of the company? | yes / no | Decides whether the answer can be cited as a supplier statement |

## Part A: card suppliers

Fills one record in `manufacturers.json` (type `Manufacturer`), plus price
figures in `pricing.json`, `security-features.json` and
`credential-techs.json`.

### A1. Who you are

| Question | Answer | Maps to |
| --- | --- | --- |
| Country you are based in | | `country` |
| Regions you deliver to. Choose one: north-america, europe, uk, asia-pacific, latin-america, middle-east-africa, or global if you ship worldwide | | `region` (holds one value) |
| Which describes you best: an online print bureau (short runs of finished cards), a card manufacturer (factory runs), or a high-security manufacturer | | `cls`: `bureau`, `commercial` or `high-security` |
| One or two plain sentences on what you make and who it suits | | `summary` |
| Do you take orders for an organisation's own staff badges? | yes / no / through resellers only | `summary` (there is no separate field) |

### A2. Artwork requirements

Fills the `artwork` block (type `ArtworkSpec`). These values set the bleed,
safe margin, colour mode and checks in the files the tool exports for you.

| Question | Answer | Maps to |
| --- | --- | --- |
| Do you publish an artwork specification? Its address, please | | `artwork.published`, `artwork.specUrl` |
| File formats you accept (for example PDF, AI, EPS, TIFF, PSD) | | `artwork.formats` |
| Colour mode: CMYK, RGB or either (left out of the record until stated) | | `artwork.colourMode` |
| Do you accept Pantone or other spot colours? | yes / no | `artwork.notes`, and the feature `spot-colours` in `features` |
| Resolution you need for images, in dpi | | `artwork.dpi` |
| Bleed beyond the cut edge, in mm | | `artwork.bleedMm` |
| Safe margin inside the cut edge, in mm | | `artwork.safeMm` |
| Smallest font size you will print, in points | | `artwork.minFontPt` |
| Thinnest line you will print, in mm | | `artwork.minLineMm` |
| Must fonts be converted to outlines? | yes / no | `artwork.outlineFonts` |
| Address of a downloadable template, if you have one | | `artwork.templateUrl` |
| Anything else prepress needs: layers, crop marks, how to mark a stripe, chip or signature panel, how to supply names and photos | | `artwork.notes` |

### A3. Card bodies

Fills `materials`. Tick all you offer.

- [ ] PVC (`pvc`)
- [ ] Composite PVC/PET (`composite`)
- [ ] PETG (`petg`)
- [ ] Polycarbonate (`polycarbonate`)
- [ ] Teslin (`teslin`)
- [ ] Recycled or other eco material (`eco`)

### A4. Credential technologies offered

Fills `techs` with the ids in brackets. Tick every card type you can supply,
printed or blank. The names are the ones the tool shows to users.

<!-- BEGIN generated: credential technologies -->

**13.56 MHz contactless cards**

- [ ] MIFARE DESFire EV3 with customer-owned keys (`desfire-custom-key`)
- [ ] PIV / PIV-I / CIV smart card (`piv`)
- [ ] MIFARE DUOX (including LEAF Verified) (`mifare-duox`)
- [ ] PKOC (Public Key Open Credential) (`pkoc`)
- [ ] MIFARE DESFire EV3 (`mifare-desfire-ev3`)
- [ ] HID Seos with Elite or custom keys (`hid-seos-elite`)
- [ ] LEAF Enterprise (`leaf`)
- [ ] Java Card / GlobalPlatform multi-application card (`javacard-multiapp`)
- [ ] Converged door and logon badge (FIDO2 / PKI) (`fido-converged`)
- [ ] HID Seos (standard keys) (`hid-seos`)
- [ ] MIFARE DESFire EV2 (`mifare-desfire-ev2`)
- [ ] MIFARE DESFire EV1 (`mifare-desfire-ev1`)
- [ ] Dual-technology migration card (secure chip + 125 kHz prox) (`dual-tech-migration`)
- [ ] MIFARE Plus (S, X, SE, EV1, EV2) (`mifare-plus`)
- [ ] LEAF Universal (`leaf-universal`)
- [ ] LEGIC advant (`legic-advant`)
- [ ] MIFARE DESFire Light (`mifare-desfire-light`)
- [ ] FeliCa (Standard, Lite, Lite-S) (`felica`)
- [ ] NTAG 424 DNA (`ntag-424-dna`)
- [ ] MIFARE Ultralight AES (`mifare-ultralight-aes`)
- [ ] MIFARE Classic 1K / 4K / Mini (including EV1 and compatibles) (`mifare-classic`)
- [ ] HID iCLASS (legacy, standard keys) (`hid-iclass-legacy`)
- [ ] HID iCLASS SE / iCLASS SR (`hid-iclass-se`)
- [ ] HID iCLASS Elite (legacy) (`hid-iclass-elite-legacy`)
- [ ] LEGIC prime (`legic-prime`)
- [ ] MIFARE Ultralight / Ultralight EV1 / Ultralight Nano (`mifare-ultralight`)
- [ ] MIFARE Ultralight C (and compatibles) (`mifare-ultralight-c`)
- [ ] NTAG 210 / 213 / 215 / 216 (`ntag21x`)
- [ ] NTAG 223 DNA / NTAG 224 DNA (`ntag-223-224-dna`)
- [ ] MIFARE DESFire (original, MF3ICD40) (`mifare-desfire-d40`)
- [ ] ICODE SLIX / ICODE DNA (ISO 15693 vicinity tags) (`icode-15693`)

**125 kHz proximity cards**

- [ ] HID Prox card (ISOProx II, DuoProx II) (`hid-prox`)
- [ ] HID ProxCard II (clamshell) (`hid-prox-clamshell`)
- [ ] EM4100 / EM4102 / EM4200 (and TK4100 compatibles) (`em4100`)
- [ ] Indala proximity (FlexPass, FlexISO) (`indala`)
- [ ] AWID proximity (`awid`)
- [ ] Paxton Net2 proximity token (`paxton-net2`)
- [ ] Hitag 1 / Hitag 2 / Hitag S (`hitag`)
- [ ] Other 125 kHz proximity brands (Kantech ioProx, Farpointe Pyramid, Keri) (`minor-125khz-prox`)
- [ ] Nedap LF proximity (NeXS) (`nedap-lf`)
- [ ] T5577 rewritable 125 kHz card (`t5577`)

**UHF long-range tags**

- [ ] UHF RAIN RFID (EPC Gen2) long-range tag (`uhf-gen2`)

**Contact chip**

- [ ] Contact chip (ISO 7816 smart card module) (`contact-chip`)

**Magnetic stripe**

- [ ] Magnetic stripe (`magnetic-stripe`)

**Phone and wallet credentials**

- [ ] HID Mobile Access (phone credential) (`hid-mobile-access`)
- [ ] Employee badge in Apple Wallet, Google Wallet or Samsung Wallet (`wallet-badge`)
- [ ] Aliro 1.0 (phone and watch standard) (`aliro`)
- [ ] Bluetooth LE / UWB phone credential (vendor app) (`ble-uwb-mobile`)

<!-- END generated: credential technologies -->

| Question | Answer | Maps to |
| --- | --- | --- |
| Can you encode cards with keys that belong to the customer, not to you or the chip vendor? | yes / no | `techs`: `desfire-custom-key`, `hid-seos-elite` |
| Technologies you supply that are not in the list | | A new record in `credential-techs.json`, which needs a public source |

### A5. Security features offered

Fills `features` with the ids in brackets. Tick every feature you can make.
Names only: we do not ask how a feature is produced, and we do not publish
production detail.

<!-- BEGIN generated: security features -->

**Printed patterns**

- [ ] Custom or restricted font (`unique-font`)
- [ ] Deliberate error (`deliberate-error`)
- [ ] Guilloche (fine-line pattern) (`guilloche`)
- [ ] Microtext (`microtext`)
- [ ] Rainbow printing (`rainbow-printing`)
- [ ] Spot colours instead of CMYK (`spot-colours`)
- [ ] Anti-copy pattern (`anti-copy-pattern`)
- [ ] Relief (3D) line background (`relief-line-background`)
- [ ] Duplex security pattern (`duplex-pattern`)
- [ ] See-through register (`see-through-register`)
- [ ] Per-card security background (`variable-security-background`)
- [ ] Scrambled hidden image (`scrambled-indicia`)

**Special inks**

- [ ] UV fluorescent ink (single colour) (`uv-ink`)
- [ ] Multi-colour UV image (`uv-multicolour`)
- [ ] Metallic ink (`metallic-ink`)
- [ ] Pearlescent ink (`pearlescent-ink`)
- [ ] Infrared and metameric ink pairs (`ir-metameric-inks`)
- [ ] Optically variable ink (OVI) (`ovi`)
- [ ] Thermochromic ink (`thermochromic-ink`)
- [ ] Photochromic ink (`photochromic-ink`)
- [ ] Phosphorescent ink (`phosphorescent-ink`)
- [ ] Bi-fluorescent UV ink (`bi-fluorescent-uv`)
- [ ] Anti-Stokes (up-converting) ink (`anti-stokes-ink`)
- [ ] Taggant (forensic marker) (`taggant`)

**Holograms and optical devices**

- [ ] Printer-generated watermark overlay (`printer-watermark-overlay`)
- [ ] Stock holographic overlaminate (`stock-holographic-overlaminate`)
- [ ] Holographic retransfer film (`holographic-retransfer-film`)
- [ ] Holographic sticker (`holographic-sticker`)
- [ ] Custom hot-stamped foil (2D) (`hot-stamp-foil-2d`)
- [ ] Embedded holographic foil (`embedded-holographic-foil`)
- [ ] Custom hot-stamped hologram (`hot-stamp-hologram`)
- [ ] Custom holographic overlaminate (`custom-holographic-overlaminate`)
- [ ] Hidden laser-viewable image in a hologram (`hologram-covert-laser-image`)
- [ ] Nanotext (`nanotext`)
- [ ] Transparent hologram over the photo (`transparent-dovid`)
- [ ] Kinegram (`kinegram`)
- [ ] Zero-order diffractive device (DID) (`did`)
- [ ] Micro-lens motion feature (`lens-features`)
- [ ] Hologram fused into polycarbonate (`embedded-hologram-pc`)
- [ ] Retroreflective laminate (`retroreflective-laminate`)
- [ ] Volume hologram (photopolymer) (`volume-hologram`)

**Laser features**

- [ ] Laser engraving (`laser-engraving`)
- [ ] Raised laser engraving (`tactile-laser-engraving`)
- [ ] Changeable laser image (CLI/MLI) (`cli-mli`)
- [ ] Laser-perforated image (`laser-perforation`)
- [ ] Latent image and transparent laser portrait (`latent-image`)
- [ ] Colour laser portrait in polycarbonate (`colour-laser`)

**Card body**

- [ ] Serial-numbered blank cards (`serial-numbered-blanks`)
- [ ] UV-dull card body (`uv-dull-substrate`)
- [ ] Tamper-evident card construction (`tamper-evident-construction`)
- [ ] Printed or coloured card core (`core-inclusions`)
- [ ] Data on separate layers (`data-on-separate-layers`)
- [ ] Polycarbonate card body (`polycarbonate-body`)
- [ ] Embossed surface relief (`surface-relief`)
- [ ] Clear window (`clear-window`)
- [ ] Card edge features (`edge-features`)
- [ ] Security fibres and planchettes (`security-fibres`)

**Added when personalising**

- [ ] Ghost image (secondary portrait) (`ghost-image`)
- [ ] Repeated personal data (`redundant-data`)
- [ ] Holder data printed in UV (`uv-personal-data`)
- [ ] Clear protective laminate (`clear-patch-laminate`)
- [ ] Personalised small text (`variable-microtext`)
- [ ] Tactile impression (`tactile-impression`)
- [ ] Invisible personal information (IPI) (`ipi`)
- [ ] Portrait built from personal microtext (`text-built-portrait`)

**Data and codes**

- [ ] Signed 2D barcode (`signed-2d-barcode`)
- [ ] Digital watermark (`digital-watermark`)

<!-- END generated: security features -->

| Question | Answer | Maps to |
| --- | --- | --- |
| Is the ticked list everything you offer? | yes / no | `featuresComplete`. Set to `true` only on a clear "yes": the tool then answers "no" instead of "ask" for every feature not ticked. |
| Features you offer that are not in the list | | A new record in `security-features.json`, which needs a public source |

### A6. Ordering

| Question | Answer | Maps to |
| --- | --- | --- |
| Minimum order, in cards | | `moq` |
| Usual lead time in days, shortest and longest, and what starts the clock (for example proof approval) | | `leadTimeDays` as `[shortest, longest]`. Say in `summary` whether these are working days. |
| Do you personalise: print a different name, photo or number on each card? | yes / no | `summary` (there is no separate field) |
| How should names, photos and numbers be supplied? | | `artwork.notes` |

### A7. Indicative prices

Planning figures only. The tool always tells users that an estimate is not a
quotation. Please give the currency and say whether tax is included.

Plain printed card: standard size (CR80), PVC, full colour both sides, the
same design on every card, no chip, no personalisation.

| Quantity | Price per card | Maps to |
| --- | --- | --- |
| 100 | | `pricing.json`: `base.<class>.points`, the point with `q: 100` |
| 500 | | the point with `q: 500` |
| 1,000 | | the point with `q: 1000` |
| 5,000 | | the point with `q: 5000` |
| 10,000 | | the point with `q: 10000` |

`<class>` is `bureau`, `commercial` or `high-security`. The points hold a low
and a high across suppliers of that class. There is no price field for a
single supplier yet: see "Open questions" in `README.md`.

Common extras, as an added cost per card. Say at which quantity the figure
applies.

| Extra | Added cost per card | Maps to |
| --- | --- | --- |
| A different name and photo on each card | | `pricing.json`: `personalisation` |
| Magnetic stripe | | `credential-techs.json`: `magnetic-stripe`, `cardPrice` |
| 125 kHz proximity chip | | `credential-techs.json`: the matching record, `cardPrice.q100` and `cardPrice.q1000` |
| MIFARE DESFire EV3 chip | | `credential-techs.json`: `mifare-desfire-ev3`, `cardPrice.q100` and `cardPrice.q1000` |
| Other chip (name it) | | `credential-techs.json`: the matching record, `cardPrice` |
| UV fluorescent ink, one colour | | `security-features.json`: `uv-ink`, `cost.perCard` |
| Hot-stamped foil | | `security-features.json`: `hot-stamp-foil-2d`, `cost.perCard` |
| Stock holographic overlay or patch | | `security-features.json`: `stock-holographic-overlaminate` or `holographic-sticker`, `cost.perCard` |
| Guilloche or microtext in the printed artwork | | `security-features.json`: `guilloche`, `microtext`, `cost.perCard` |
| Serial numbering | | `security-features.json`: `serial-numbered-blanks`, `cost.perCard` |

### A8. Origination and setup costs

One-off costs before the first card is made. A range, or "quote only", is a
useful answer.

| Item | One-off cost | Smallest order | Added lead time | Maps to (`security-features.json`) |
| --- | --- | --- | --- | --- |
| Custom hologram (origination) | | | | `hot-stamp-hologram`: `cost.setup`, `minQuantity`, `leadTimeWeeks` |
| Custom holographic overlaminate | | | | `custom-holographic-overlaminate`: same three fields |
| Embedded holographic foil | | | | `embedded-holographic-foil`: same three fields |
| Custom foil die (2D) | | | | `hot-stamp-foil-2d`: same three fields |
| UV artwork, one colour | | | | `uv-ink`: same three fields |
| UV artwork, several colours | | | | `uv-multicolour`: same three fields |
| Guilloche or security background drawn by you | | | | `guilloche`: same three fields |
| Artwork set-up or proof fee | | | | `manufacturers.json`: `artwork.notes` (there is no separate field) |

### A9. What we may publish

| Question | Answer | Recorded as |
| --- | --- | --- |
| May we publish your artwork requirements, card bodies, technologies and feature list? | yes / no / parts (say which) | Published only on "yes" |
| May we publish your price figures? Choose one: with your name and the date; only as part of an unnamed range for your class of supplier; not at all | | Decides the wording of the source, and whether your name appears in it |
| If named, the wording you would like beside the figures (for example "indicative, excluding tax and delivery, confirmed by quotation") | | The `note` on the price |
| For how long should we treat the figures as current? | | A review date in the tracker |
| Is anything in your answers confidential? | | Kept out of the repository entirely |

## Part B: desktop card printer makers

Fills records in `printers.json` (type `Printer`), one per model. Please copy
the table for each model, or send datasheets and a driver or SDK guide that
cover the same points.

### B1. Each model

| Question | Answer | Maps to |
| --- | --- | --- |
| Brand and model name | | `brand`, `model` |
| On sale now, or discontinued? | | `status`: `current` or `discontinued` |
| Print process: direct-to-card, retransfer, inkjet or laser | | `cls`: `desktop-dtc`, `desktop-retransfer`, `desktop-inkjet` or `desktop-laser` |
| Print resolution in dpi | | `dpi`, and the flag `dpi-600` at 600 dpi or more |
| Unprintable margin at each edge in mm (0 if it prints over the edge) | | `marginMm`, and the flag `over-the-edge` |
| Bitmap the driver or SDK expects for a full card, in pixels, long edge first (for example 1016 x 648) | | `canvasPx` |
| Card sizes accepted | | `cardSizes` |
| Card thickness range in mm | | `thicknessMm` as `[thinnest, thickest]` |
| Card materials you recommend | | `materials` |
| Two-sided printing: standard, option or no | | `dual-sided` in `flags` or `optionalFlags` |
| Resin black (K) panel | | `k-resin` |
| UV or fluorescent panel: standard, option or no, and which ribbon carries it | | `uv-panel`, and `notes` |
| Colour-shifting or pearlescent ribbon | | `colour-shift-ribbon` |
| Lamination: standard, option or no | | `lamination` |
| Stock holographic overlay or laminate | | `holo-overlay` |
| Custom holographic overlaminate or custom watermark: offered? | | `custom-holo-overlay` |
| For a custom overlaminate: smallest order, one-off origination cost and lead time | | `security-features.json`: `custom-holographic-overlaminate`, `minQuantity`, `cost.setup`, `leadTimeWeeks` |
| Tactile impression | | `tactile-impression` |
| Laser engraving | | `laser-engraving` |
| Encoders: magnetic stripe, contact chip, contactless | | `mag-encoder`, `contact-encoder`, `contactless-encoder` |
| List price (MSRP), with currency, date and configuration | | `price` as a range with `basis` |

"Standard" goes in `flags`. "Option" goes in `optionalFlags`.

### B2. Ribbons and film for each model

Used to work out `costPerCard`: ribbon price divided by prints per roll, plus
film for retransfer printers. The working is written in the `note`.

| Ribbon or film name | Panels (for example YMCKO) | Prints per roll | List price and currency |
| --- | --- | --- | --- |
| | | | |
| | | | |

### B3. What we may publish

| Question | Answer | Recorded as |
| --- | --- | --- |
| May we publish the specifications you gave? | yes / no / parts (say which) | Published only on "yes" |
| May we publish the list prices, with your name and the date? | yes / no | Decides whether `price` and `costPerCard` are updated |
| Is there a public datasheet or driver guide we can cite instead of this answer? | | Preferred as the `sources[].url` |
| Is anything in your answers confidential? | | Kept out of the repository entirely |
