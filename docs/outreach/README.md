# Supplier outreach plan

Status: the first round, to the 23 wave 1 card suppliers, started on 15 December 2026.
Nothing else has been sent.

## Why

badgeforge tells an organisation which suppliers and desktop printers can make
its badge design, and what it is likely to cost. Both answers come from the
datasets in `src/lib/data/`, which were compiled from public pages. The
roadmap names the gap: most suppliers publish no full list of what they offer
and almost no prices, so the tool says "ask" or "quote only" a great deal. A
few vendor sites could not be read at all, so those records rest on reseller
documents.

The quickest way to close the gap is to ask. The first contact has two aims
only: introduce the project, and gather facts for the vendor's own entry
(options offered, artwork requirements, rough price guidance). A referral
arrangement is a possible later step. It is kept out of the first contact,
and it is bound by `affiliate-policy.md`.

## What is in this folder

| File | What it is |
| --- | --- |
| `README.md` | This plan |
| `email-templates.md` | The messages, with merge fields in [square brackets] |
| `questionnaire.md` | Structured questions mapped onto the dataset fields |
| `affiliate-policy.md` | Editorial independence and disclosure policy, to adopt before any referral arrangement |
| `vendors.md` | Generated: every supplier and printer brand, how complete its record is, and what is missing |
| `drafts/` | Generated: a personalised first-contact draft for every supplier and printer brand |

`vendors.md`, `drafts/` and the two long checklists in `questionnaire.md` are
written by `scripts/outreach.mjs`. Run `npm run outreach` after any change to
the datasets. The script reads the JSON files, writes those files, sends
nothing and uses no network. A supplier draft states only what is in the
record, and states all of it, one line per fact, so the supplier can check
it. It then asks for what is missing, and always for rough prices and what
each security feature adds to them. Printer drafts are still the shorter,
older form, capped at 250 words.

### Who the messages come from

The committed drafts keep the sender as merge fields ([Your name], [Your role],
[Reply-to address], [Postal address]) because this repository is public. To
get copies with the sender filled in, copy `outreach.local.example.json` to
`outreach.local.json`, put the sender's details in it and run
`npm run outreach`. The filled-in copies are written to
`outreach-local/drafts/`. Neither that folder nor `outreach.local.json` is
committed. The same folder holds two more private files: `contacts.json`,
the contacts for each supplier in the order to try them, which the script
adds to the local drafts, and `tracker.json`, the log of what was sent. Any field left empty stays as its merge field.

The issue form `.github/ISSUE_TEMPLATE/supplier-data.yml` gives a supplier a
public way to add or correct their own entry.

## Before the first message

1. Decide who the sender is. Every message needs a real person's name and
   role, and a reply address that someone reads. The project has no shared
   mailbox yet.
2. Decide on a postal address for the signature (see "Legal basics"). A
   registered post office box or private mailbox is acceptable, so it need not
   be a home address.
3. Check the blocked sources by hand first. The roadmap lists the HID,
   Entrust, NPSA and CardLogix sites as unreadable by automated tools. A person
   with a browser may fill several gaps without writing to anyone, and it is
   better to ask a vendor only for what their own site does not say.
4. Push the issue form, and create a `data` label for it in the repository.
5. Set up the tracker (see "Tracking") somewhere private.
6. Run `npm run outreach` so the drafts match the current data.

## Who to contact, and in what order

`vendors.md` holds the current list with a wave number for each vendor. The
counts below are from the data as read on 2026-12-14.

**Wave 1: bureaus and card manufacturers we can already use (23).** A
supplier is in this wave if its record has a published artwork specification,
or if its public price list is one of the sources behind the cost estimate in
`pricing.json`. These are the suppliers the tool can already apply real
artwork rules for, and whose figures every user sees in an estimate, so an
error here costs the most and a reply improves the most. Within the wave,
start with the fullest records: a supplier who sees an accurate, detailed
entry is more likely to help complete it.

One caution: Plasticcardonline heads the list on completeness, but its record
says its pages date from about 2008 and its location could not be established.
Confirm that it still trades before writing to it.

**Wave 2: high-security manufacturers (14).** They will be cautious, and
several do not take staff badge orders at all. Going by the record summaries:

- Worth asking first, because the record says they sell to organisations or
  nothing is confirmed either way: PWPW, dz card, IN Groupe, CardLogix,
  Thales.
- Low priority, because the record describes work for governments, banks or
  transit operators: Austria Card, Bundesdruckerei, Canadian Bank Note,
  Giesecke+Devrient, IDEMIA, Semlex, TOPPAN Security, Valid, Veridos. For
  these the only useful question is whether the tool should show them as a
  reference for feature names and not as a supplier. Many will not answer,
  which is fine.

The draft follows template (c). Never ask how a feature is made.

**Wave 3: desktop card printer makers (18 brands, 81 models).** One message
per brand, to the channel, alliances or developer relations team, using
template (d). Start with the brands that have the most current models. Notes
from the records:

- HID Fargo and Entrust records rest on reseller pages only, so datasheets
  from the maker would help most.
- ID Maker and Authentys look like reseller brands. The model notes call
  Authentys an AlphaCard house brand, and describe the ID Maker models as
  sold by IDville and comparable to other makers' printers. Work out who
  makes them before writing to anyone.
- Every Nisca model we list is discontinued and the notes say the brand was
  retired. Skip it unless that turns out to be wrong.
- HID appears twice, as a card supplier (`hid-global`) and a printer brand.
  Space those two messages apart and say in each that the other exists.

**Wave 4: the remaining bureaus and card manufacturers (26).** Their records
are thin, mostly a name, a website and a list of card types. Use template
(a). Expect a lower reply rate, and use the contact-form version (e) where
a form is the only route.

Pace: five to eight messages a week, each sent individually. That keeps
replies manageable, since each one needs a data change, a review message and
a tracker update. Finish a wave's follow-ups before starting the next.

## What to ask each kind of vendor

The generated draft picks the asks from the gaps in that vendor's record.

| Vendor | Ask for | Template |
| --- | --- | --- |
| Card manufacturer or print bureau | To check everything on file; then the security features, card materials and chip or RFID card types on offer; minimum order, lead time and artwork details where missing; a ballpark price per card at a few quantities; roughly what each security feature adds to that price | (a) |
| High-security manufacturer | The same, and first whether they take staff badge orders and from what quantity. A rough budget range will do for price | (a) with (c) |
| Printer maker | Driver canvas size in pixels and edge margin for each model; UV or fluorescent panel options; lamination and custom holographic overlaminate options with minimums; list prices; ribbon yields and prices | (d) |

Say that rough figures are fine and that a price list, brochure or datasheet
would do in place of answers. Send `questionnaire.md` only to a vendor who
has replied and wants to give more.

## How to send

- Write to one contact at a time, in this order: the published sales
  mailbox; a published marketing or general mailbox; then a named person.
  Wait about a week between attempts (see "Follow-up timing").
- Use only an address the vendor or the person has published. Never build
  one from a name pattern. Where a named person has no published address,
  use the contact form or a LinkedIn message.
- A shared mailbox needs no name in the greeting.
- One vendor per message. No copies to other vendors, no mailing-list tool.
- Plain text. No attachments, tracking pixels or link shorteners in a first
  message.
- Log the message in the tracker the same day.

## Recording replies

The rule in `docs/data.md` applies in full: every fact needs a source, and a
figure that was not given is left out, never guessed.

1. File the reply privately. The email itself is the evidence. It does not go
   in the repository.
2. Sort what was said into three piles: may be published, may be used only
   inside an unnamed range, and given in confidence. If the vendor did not
   say, ask using template (g) before publishing anything that is not already
   on their public site. **Anything given in confidence must not be
   published**: not in the JSON, not in an issue, not in a commit message or
   pull request, and not in a tracker that others can read.
3. Change the fields listed in the table below. Use ids from
   `security-features.json` and `credential-techs.json`. Do not rename an id.
4. Add a source to the record's `sources` list for what the vendor told you:

   ```json
   {
     "title": "Supplier statement by email, 2027-01-10",
     "url": "https://www.example-supplier.com/",
     "retrieved": "2027-01-10",
     "note": "Sales team confirmed the minimum order, lead time and feature list. Prices given as indicative, excluding tax."
   }
   ```

   - `title` is always "Supplier statement by email," and the date of the
     message. For a web form reply or a call, say so in the same pattern.
   - `retrieved` is the date of the statement.
   - `note` says what was confirmed and the role of whoever confirmed it. Do
     not put a person's name or email address in the dataset.
   - `url` is required by the dataset checks. Where the vendor has since put
     the document online, cite that page instead: a public page is always the
     better source. Otherwise use the vendor's website, or the address of a
     public issue in which the vendor confirmed the facts.
5. Keep older sources that still support other fields. Remove a source only
   when nothing in the record rests on it.
6. Run `npm test`, then `npm run outreach` to refresh `vendors.md` and the
   drafts.
7. Open a pull request that says what changed and that the source is a
   supplier statement. Do not quote the email.
8. Send template (g) so the vendor can review the entry.

### Where each answer goes

Card suppliers, in `manufacturers.json` (type `Manufacturer`):

| Answer | Field |
| --- | --- |
| Company name, country, website | `name`, `country`, `url` |
| Regions served | `region` (one value; `global` if they ship worldwide) |
| Kind of supplier | `cls`: `bureau`, `commercial` or `high-security` |
| Artwork: published specification and its address | `artwork.published`, `artwork.specUrl` |
| Artwork: file formats, colour mode, resolution | `artwork.formats`, `artwork.colourMode`, `artwork.dpi` |
| Artwork: bleed, safe margin | `artwork.bleedMm`, `artwork.safeMm` |
| Artwork: minimum font size, minimum line width, outlined fonts | `artwork.minFontPt`, `artwork.minLineMm`, `artwork.outlineFonts` |
| Artwork: template address, other prepress rules | `artwork.templateUrl`, `artwork.notes` |
| Card bodies | `materials` |
| Credential technologies offered | `techs` (ids) |
| Security features offered | `features` (ids) |
| "That list is everything we offer" | `featuresComplete: true`, only on a clear statement |
| Minimum order | `moq` |
| Lead time | `leadTimeDays` as `[shortest, longest]` |
| Whether they personalise, whether they take staff badge orders | `summary` (no separate field) |

`artwork.published` may be `true` only when `specUrl` or `templateUrl` holds a
public address: the dataset checks enforce this. If a vendor sends a
specification that is not online, ask them for a public link, or for
permission to quote the figures, and say in `artwork.notes` that they come
from a supplier statement.

Prices:

| Answer | File and field |
| --- | --- |
| Price of a plain printed card at 100, 500, 1,000, 5,000, 10,000 | `pricing.json`: `base.<class>.points` (`q`, `low`, `high`), with the statement added to that class's `sources` |
| Extra per card for names and photos | `pricing.json`: `personalisation` |
| Price of a card with a given chip | `credential-techs.json`: `cardPrice.q100`, `cardPrice.q1000` |
| One-off origination or setup for a feature | `security-features.json`: `cost.setup` |
| Extra per card for a feature | `security-features.json`: `cost.perCard` |
| Smallest order and added lead time for a feature | `security-features.json`: `minQuantity`, `leadTimeWeeks` |

Every price is a range with a `basis`. For a vendor's own figure use
`published` when it is their standing list price and they agree to it being
shown, `estimate` when they gave a rough guide, and `derived` when you worked
it out or converted it, with the working in `note`. The tool shows US dollars
only, so convert other currencies at a dated reference rate and say so in the
`note`, as `pricing.json` already does.

Printers, in `printers.json` (type `Printer`):

| Answer | Field |
| --- | --- |
| Resolution | `dpi`, and the flag `dpi-600` |
| Edge margin | `marginMm`, and the flag `over-the-edge` when it is 0 |
| Driver canvas size in pixels, long edge first | `canvasPx` |
| UV or fluorescent panel, lamination, holographic overlay, custom overlaminate | `uv-panel`, `lamination`, `holo-overlay`, `custom-holo-overlay` in `flags` (standard) or `optionalFlags` (option) |
| Minimums and origination cost for a custom overlaminate | `security-features.json`: `custom-holographic-overlaminate` |
| List price | `price` |
| Ribbon yields and prices | `costPerCard`, with the working in its `note` |
| On sale or discontinued | `status` |

## Tracking

Keep the tracker private: a spreadsheet or a file outside the repository. It
will hold people's names, email addresses and notes on what is confidential,
none of which belongs in a public repository.

One row per vendor:

| Column | Holds |
| --- | --- |
| `id` | The record id, or `printer-<brand>` |
| `vendor` | Name |
| `wave` | 1 to 4 |
| `route` | The address or form used, and where it was found |
| `template` | (a) to (h) |
| `attempt` | Which contact on the list this was: 1, 2 or 3 |
| `sent` | Date of the first message |
| `follow_up_due` | `sent` plus about a week |
| `follow_up_sent` | Date, or empty |
| `status` | One of: drafted, sent, followed up, replied, recorded, reviewed, declined, no reply, do not contact |
| `may_publish` | yes, range only, no, or not asked yet |
| `confidential` | What was given in confidence, in a few words |
| `change` | The pull request or commit that recorded the reply |
| `review_by` | When to ask whether the figures are still current |
| `notes` | Anything else |

Example:

| id | vendor | wave | route | template | sent | follow_up_due | follow_up_sent | status | may_publish | confidential | change | review_by | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| example-supplier | Example Supplier | 1 | Contact form on their site | (e) | 2027-01-11 | 2027-01-25 | | sent | not asked yet | | | | |

Keep a separate do-not-contact list, and check it before every message.

## Follow-up timing

- Day 0: the message goes to the first contact.
- After about a week with no answer: the same message goes to the next
  contact, with the extra line from template (b). The first round fell just
  before Christmas, so allow longer over the holiday.
- After the last contact on the list and another week: mark "no reply" and
  stop. The entry stays in the tool, built from public sources.

## What not to do

- No bulk mail. If a mailing tool is ever used, every message still needs a
  real sender identity and a working unsubscribe line.
- No bought, scraped or guessed addresses. Use the route the vendor publishes.
- No messages to personal addresses. Where a named person in a business role
  has no published address, a LinkedIn message about their employer's
  listing is the fallback.
- No more than one unsolicited message to any one contact, and no more than
  the contacts on the list (three at most) at any vendor.
- No claims about user numbers, traffic, partners or endorsements. The
  project is new.
- No suggestion that a listing, its position or its accuracy depends on
  replying, paying or joining a referral programme. It does not.
- No request for anything that would help someone forge a card: no production
  parameters, no origination files, no key material.
- No publishing of anything given in confidence, and no forwarding of a
  vendor's reply to another vendor.
- No new facts about a vendor in a message. Say only what the record says, and
  ask about the rest.
- No personal details of the maintainer in templates or generated files. Use
  the placeholders.
- No referral talk in a first contact.

## Legal basics

This is a working summary for a small project, not legal advice. The pages
cited were read on 2026-12-14. Check them again before sending.

**United States: CAN-SPAM.** The FTC's guide says the Act makes no exception
for business-to-business email. Its main requirements: accurate "From",
"Reply-To" and routing information; a subject line that reflects the content;
a clear statement when a message is an advertisement; a valid physical postal
address, which may be a registered post office box or private mailbox; a clear
way to opt out; and opt-outs honoured within 10 business days. A request for
information is not an advertisement, but the referral proposal (h) is a
commercial message, and keeps its postal address line and opt-out line. The
first-contact messages are plain enquiries signed with a name only: the
maintainer chose to drop the address and opt-out lines from them to keep them
personal. If a vendor asks not to be written to, add them to the
do-not-contact list the same day.
Source: FTC, "CAN-SPAM Act: A Compliance Guide for Business",
<https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business>

**United Kingdom: PECR and UK GDPR.** The ICO's guidance on
business-to-business marketing says:

- Email to a corporate subscriber (a company or similar body) does not need
  prior consent under PECR, but the sender must not conceal their identity and
  must give a valid address for opting out. The ICO recommends honouring
  opt-outs and keeping a "do not email" list.
- Sole traders and some partnerships count as individual subscribers and have
  the same protection as private individuals, so unsolicited marketing email
  to them needs consent. If you cannot tell which a business is, the ICO says
  to treat it as an individual subscriber. In practice: for a small UK bureau
  that may be a sole trader, use the enquiry form on their site or leave them
  out.
- UK GDPR applies whenever the address identifies a person, for example
  firstname.lastname@company. You then need a lawful basis, which is usually
  legitimate interests, you must tell the person how you are using their
  data, and they have an absolute right to object to direct marketing. A
  generic address such as info@company generally falls outside UK GDPR, which
  is one more reason to prefer role addresses.

Source: ICO, "Business-to-business marketing",
<https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/>

The legitimate interest here is narrow and easy to state: to make a vendor's
own public entry accurate, by asking the vendor once through its published
business contact route. Write that down in two or three lines before sending,
keep only the contact details needed to avoid writing twice, and delete them
for any vendor marked "do not contact" apart from the entry on the
do-not-contact list itself.

**European Union and elsewhere.** GDPR applies in the same way to named
contacts. The rules on unsolicited business email are set country by country
and some are stricter than the UK's. Check current guidance for the
recipient's country before sending. When unsure, use the vendor's own contact
form and keep the message to a plain question.

## Open questions for the maintainer

These came up while preparing the pack. None is settled here, because each
needs a change under `src/` or a decision by the maintainer.

1. **No price field for a single supplier.** `Manufacturer` has no price
   field, so a supplier's own figures can only feed the range for its class in
   `pricing.json`. A `prices` field on the record would let the tool show
   "this supplier, at this quantity". Until it exists, keep a supplier's own
   figures in the private tracker.
2. **No `basis` value for a supplier statement.** The three values are
   `published`, `derived` and `estimate`. A figure given by email fits none
   of them exactly. A fourth value, for example `supplier-stated`, would be
   more honest than stretching `published`.
3. **Source address for an email.** The dataset checks require an address on
   every source. This plan uses the vendor's website or a public issue. A
   policy line in `docs/data.md` would settle it.
4. **Postal address.** The templates carry a [Postal address] line for
   CAN-SPAM. Decide what goes there, or whether the project will write only to
   vendors outside the United States at first.
5. **Class mismatch in the price sources.** The `commercial` price points in
   `pricing.json` cite CPcards and The Card Network, which `manufacturers.json`
   classes as `bureau`. One of the two files should change.
6. **Suppliers that do not sell staff badges.** Nine high-security records
   describe a supplier that works for governments, banks or transit operators.
   Decide whether the tool should show them as suppliers at all, or as a
   reference list.
