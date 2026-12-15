# Persona test round, December 2026

Five testers each took one role and used the tool from a blank start to the
downloaded files, then opened the files and reported what they found. The
testers were AI agents working to a written brief, not real customers or
suppliers, so this round finds defects and gaps; it does not replace a review
by a working prepress desk or a card supplier (see the roadmap).

Every person and organisation named below is invented for the test.

## Who tested

| | Role | Size | Route | Security wanted |
| --- | --- | --- | --- | --- |
| T1 | Owner of a two-shop bakery | 9 staff, 12 cards | Online print bureau, no chip, no printer | A photo name badge, nothing more |
| T2 | Office and facilities manager at an architects' practice | 140 staff | Own direct-to-card desktop printer, blank chip cards | Hard-to-clone chip, one thing reception can check |
| T3 | Security and access manager at a hospital group | 6,500 staff, 7,000 cards | Manufacturer prints the design; names and photos added on site on a retransfer printer | Layered features, UV, strict control of blank stock |
| T4 | Global credential programme lead at an aerospace manufacturer | 38,000 staff in 14 countries, 45,000 cards | High-security manufacturer, polycarbonate, laser personalisation | The highest the tool offers, keyboard-only operation, tender to several suppliers |
| T5 | Prepress technician at a card manufacturer | Receives the files | Opened four exported packages as a supplier would | Whether the files can go to press |

## What they found, and what changed

Findings reported by more than one tester come first.

### Output that was wrong

| Finding | Seen by | What changed |
| --- | --- | --- |
| Names with letters outside basic Latin (Ł, ś, ễ, Greek, Cyrillic) printed as empty boxes, while the People step said "ready to print" | T1, T3, T4 | Every bundled typeface now loads its Latin Extended, Vietnamese, Greek and Cyrillic files where the family has them, and falls back letter by letter to Inter. Letters no file can draw (Chinese, Japanese, Korean and others) are flagged in Layout, People and Export, per person |
| An SVG logo with a viewBox but no width and height was invisible on the card | T1, T2, T5 | Such files are given a size when they are loaded, and designs saved earlier are repaired when opened |
| The logo was placed in the CMYK press file as an RGB picture | T1, T5 | Placed pictures are converted to CMYK pixel by pixel. The original logo file is added to the package so a supplier can place it as vector |
| Hologram artwork layers were inside the press PDF | T5 | The press PDF and SVG carry only the hologram's position; the artwork stays in the hologram folder |
| Dark neutral colours were built from four inks; mid-tones carried black | T5 | Greys and near-neutrals go to black only, and black is mixed in only below mid-tone |
| On a portrait card the magnetic stripe zone was on the wrong edge of the back | T5 | Mirrored correctly |
| Layout colour blocks stopped at 3 mm when the supplier asks for more bleed | T5 | Blocks that run off the card are stretched to the supplier's bleed when the files are made |
| A hidden check ("hidden laser-viewable image") appeared in the guard copy of the playbook | T4 | A fixed list of secret features is now always restricted to the supervisor copy, and a test holds it |
| Optically variable ink was treated as a hologram, with a hologram brief | T4 | It is no longer given hologram artwork. A proper ink layer for it is on the roadmap |
| In two-stage production, features built into the card at the factory were listed as "On site" | T3, T5 | Features made in the card body or foil stay at the factory; the on-site stage is offered only for what a card printer can add |
| The layered guide for a two-stage card was hidden under a grey sheet (a full-face film drawn as a tint) | T3 | A full-face film is drawn as a dashed outline. On-site areas are on their own blue "Printed on site" layer, and the README matches |
| The specification sent to the supplier carried the security rating and the buyer's budget | T1, T4, T5 | The supplier's specification has neither. They are in a separate "for your records" folder |
| People and photos were lost when switching designs; a loaded list silently replaced people typed by hand | T1, T2 | People are kept per design for the session, and loading a list asks whether to replace or add |
| Cards for people with a missing photo were exported without a word | T1, T2 | Export lists how many people are not ready and offers to leave them out |
| Names ran under the ghost image; long names shrank to unreadable sizes | T3 | The People step flags text that runs into the ghost image, does not fit, or shrinks below 5 pt |
| A download could fail silently in a slow or hidden browser tab | found while re-testing | The file data is kept for two minutes instead of two seconds, and the message no longer claims the file "has been saved" |

### Statements that misled

| Finding | Seen by | What changed |
| --- | --- | --- |
| The rating counted hidden items, items only on the back, and features the route cannot make | T1, T2, T3 | Hidden items and unmakeable features earn nothing; the expiry date must be on the front. The checklist says "met on paper" and states what it cannot see |
| "The credential cannot be cloned" read as a promise | T4 | Reworded to "no known way to be copied with hobbyist tools", with a note that keys and reader set-up decide the rest |
| A bakery was told again and again to add a chip | T1 | A "No chip: a photo badge" choice on the Technology step ends the prompts, trims the checklist and says plainly what is given up |
| Fine-line layouts were described as printable on any card printer as security features | T2 | The gallery says the line work only counts as a security feature when a factory prints it |
| Manual colour changes were undone by the next brand change | T1 | A colour set by hand is kept |
| A feature that needs something placed on the card (deliberate error, repeated data, UV personal data, numbered blanks) looked done once ticked | T3 | The Security step says what still has to be added in Layout or asked of the supplier |
| Raw `<strong>` tags on the Export step; "For 1 cards"; region labels such as "Uk" | T1, T2, T5 | Fixed |
| The cost headline showed a small figure when most lines had no public price | T1, T5 | It reads "Quote only" in that case, and the summary says who is paid |

### New for particular users

- **Small orders (T1).** Bureau is the suggested supplier route for 100 cards
  or fewer. There is a feature set for a bureau order, features whose minimum
  order is larger than the order are hidden, and the bureau package has a
  plain README, a finished card per person, the filled-in list and the photos.
- **In-house printing (T2).** The printer package adds a background image
  with no sample person, a K panel for the back, a UV panel file when personal
  data is in UV, real typeface names, and a list of what the printer needs
  (dual-sided option, UV ribbon, lamination, who encodes the chips). The
  chosen printer is remembered when the route is changed and changed back.
- **Two-stage production (T3).** A "surface finish" row in the specification,
  a check for a photo added over factory line work, a factory package with
  questions for the supplier, and a playbook note on which parts of the pass
  were added on site.
- **Tenders (T4).** A copy of the package for comparing suppliers that leaves
  out the hidden checks and the design file. When no brief exists for a
  feature the specification asks the supplier for a proposal instead of
  showing a placeholder.
- **Keyboard use (T4).** Choosing an item in the list with the keyboard moves
  to its settings; arrow keys and Delete work on a list selection; the Add
  menu takes arrow keys, Home, End and Escape; focus follows a duplicate.
- **Suppliers (T5).** Section 6 of the specification lists open design
  issues. The README says the PDF is not PDF/X and that colours are a plain
  conversion with no profile. New checks cover thin plain lines, low-resolution
  pictures, a hologram patch over a code, and features the supplier does not
  offer or only offers above a minimum order.
- **Playbook (all).** Cheat-sheet markers sit beside what they point at
  instead of on it; the Tilt step appears only when something on the pass
  changes when tilted; duplicate titles are numbered; UV checks of personal
  data describe "this holder's own surname" instead of the sample value; the
  page of other passes lets drafts be left out.

### Changes to the datasets

A clean-up of `credential-techs.json` removed 48 notes written in a
researcher's voice, hedged 35 sentences that stated more than their source,
and deleted claims that rested on memory alone. Four verdicts changed as a
result and each can be reversed by editing the record:

- HID Seos with standard keys: conditional to avoid (strength 3 to 2)
- PKOC, multi-application Java Card, and converged FIDO cards: recommended
  to conditional

## Not done in this round

These need new modelling or new research and are on the roadmap.

- Logos kept as vector paths inside the PDF
- True separations for spot, metallic and Pantone colours; an ink layer for
  optically variable ink; security line work in a single solid ink
- Zones for laser engraving, raised (tactile) data, CLI/MLI and clear
  windows, and a personalisation method per field (T4)
- A tender (RFP) annex: data handling, key ceremony, audit and acceptance
  testing sections (T4)
- Prices for printer options (dual-sided, lamination, encoder), chip
  encoding, and stepped bureau prices (T1, T2)
- A warning for PVC cards with on-site lamination, and operating guidance for
  two-stage issuing (T3)
- Features ticked without anything on the card still count towards the
  rating; only a note is shown (T3)
- Watermark-overlay wording per printer model (T2)
- Reversed-type and out-of-gamut colour checks; proof images marked "PROOF";
  SVG artwork grouped by layer (T5)
- A layout that works at 1024 px wide without sideways scrolling, and a full
  review against a keyboard and screen-reader checklist (T2, T4)
- Typefaces for Chinese, Japanese and Korean names (T4)
- Supplier shortlisting data: certifications, regions served, hologram
  originators (T4)
