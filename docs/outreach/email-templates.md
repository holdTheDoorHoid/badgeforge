# Message templates

Ready-to-personalise messages for the outreach plan in `README.md`. Nothing
here has been sent.

- Fields in [square brackets] are merge fields. Replace every one before
  sending, and delete any line whose field you leave empty.
- The sender fields are [Your name], [Your role], [Reply-to address] and
  [Postal address]. Use a real person and a mailbox that is read. The postal
  address line is explained under "Legal basics" in `README.md`.
- Templates (a) to (d) are the first-contact messages. `npm run outreach`
  builds a personalised version of the right one for every supplier and
  printer brand in `drafts/`, naming what we already list and the gaps in that
  record. Start from the draft when there is one. The wording there mirrors
  these templates: if you change a template, change `scripts/outreach.mjs` to
  match.
- Keep each first-contact message under 220 words, with at most five asks.
- Send one message to one vendor at a time. These are not for bulk mailing.

Contents: [(a) card manufacturer](#a-first-contact-commercial-card-manufacturer),
[(b) print bureau](#b-first-contact-online-print-bureau),
[(c) high-security manufacturer](#c-first-contact-high-security-manufacturer),
[(d) printer maker](#d-first-contact-desktop-card-printer-maker),
[(e) contact form](#e-contact-form-version),
[(f) follow-up](#f-follow-up-after-10-working-days),
[(g) thank you and review](#g-thank-you-and-please-review-your-listing),
[(h) referral proposal](#h-later-stage-referral-proposal).

## (a) First contact: commercial card manufacturer

Subject: Checking your entry in badgeforge, a free open-source staff badge design tool

```text
Hello [Contact name or team],

I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting press-ready files a card manufacturer can use. [Supplier name] is listed in it, and I would like to check that entry with you and fill its gaps.

The tool shows which suppliers can make a design and what it may cost. Most publish little, so it often says "ask" or "quote only". Could you help with any of these?

1. Your artwork specification or template: file formats, colour mode, bleed, safe margin.
2. The security features you offer, such as UV ink, guilloche, foil or holograms.
3. The card bodies and credential technologies you supply.
4. Your minimum order and usual lead time.
5. Indicative price bands for a plain printed card at 100, 500, 1,000, 5,000 and 10,000 cards.

The easy option: reply with a price list, brochure or artwork guide PDF. Tell us if anything is not for publication.

A listing is free and never depends on a commercial relationship. The project is new.

Tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]

If you would rather not hear from us, say so and we will not write again.
```

## (b) First contact: online print bureau

Subject: Checking your entry in badgeforge, a free open-source staff badge design tool

```text
Hello [Contact name or team],

I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting print-ready files. [Supplier name] is listed in it as an online print bureau, and I would like to check that entry with you and fill its gaps.

The tool points organisations that need a short run of finished cards, each with a name and photo, to bureaus. Could you help with any of these?

1. How you like artwork, names and photos supplied: file formats, size with bleed, resolution.
2. The card types you can print on or encode, such as MIFARE or proximity cards.
3. Security extras you offer, such as laminates, holographic overlays or UV printing.
4. Your minimum order and usual turnaround.
5. Indicative price per finished card at, say, 10, 100 and 500 cards.

The easy option: reply with a price list, brochure or artwork guide PDF. Tell us if anything is not for publication.

A listing is free and never depends on a commercial relationship. The project is new.

Tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]

If you would rather not hear from us, say so and we will not write again.
```

## (c) First contact: high-security manufacturer

These suppliers are rightly careful about enquiries. Say early what the tool
is for and what it does not publish. Do not ask how any feature is made.

Subject: Checking your entry in badgeforge, an open-source design tool for staff badges

```text
Hello [Contact name or team],

I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge. [Supplier name] is listed in it as a high-security card manufacturer, and I would like to check that entry with you.

badgeforge is only for an organisation's own staff badges and has no templates for government identity documents. We publish feature names and how a guard checks them, as a public brochure would, never anything that would help a forger. Anything given in confidence stays unpublished.

Could you help with any of these?

1. Whether you take staff badge orders, and from what quantity.
2. Which security features you are content to see named in your entry.
3. The card bodies and credential technologies you offer.
4. Typical lead time, and a rough budget range or "quote only".
5. The right route for an organisation that wants to enquire.

The easy option: reply with a public brochure or capability sheet PDF.

A listing is free and never depends on a commercial relationship. The project is new.

Tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]

If you would rather not hear from us, say so and we will not write again.
```

## (d) First contact: desktop card printer maker

For the maker's channel, alliances or developer relations team. [Brand] is
the printer brand and [Number] the count of its models in `vendors.md`.

Subject: Checking the [Brand] entries in badgeforge, a free open-source staff badge design tool

```text
Hello [Contact name or team],

I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting print-ready files for a desktop card printer. It lists [Number] [Brand] models, and I would like to check those entries with you and fill their gaps.

For each model the tool sizes artwork to the driver's canvas, keeps text clear of the edge margin and offers only the features that printer supports. Could you help with any of these?

1. Driver canvas size in pixels and unprintable edge margin, for each model.
2. UV or fluorescent panel options, and the ribbons that carry them.
3. Lamination and custom holographic overlaminate options, with minimum orders.
4. List prices (MSRP) for current models.
5. Ribbon yields and list prices, so that cost per card can be worked out.

The easy option: reply with datasheets, a price list or your driver or SDK guide. Tell us if anything is not for publication.

A listing is free and never depends on a commercial relationship. The project is new.

Tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]

If you would rather not hear from us, say so and we will not write again.
```

## (e) Contact-form version

For vendors whose only published route is a web form. Under 900 characters
with the fields filled in, so name one or two gaps only. Choose "partnership",
"press" or "general enquiry" if the form asks for a subject, not "sales
quote".

```text
Hello. I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting files a card supplier or desktop card printer can use. [Supplier name] is listed in it, and I would like to check the entry and fill its gaps: [One or two gaps]. A price list, brochure or artwork guide PDF would be enough. A listing is free and never depends on a commercial relationship. The project is new. Tool: https://holdthedoorhoid.github.io/badgeforge/ Code and data: https://github.com/holdTheDoorHoid/badgeforge Please reply to [Reply-to address]. If you would rather not hear from us, say so and we will not write again. Thank you, [Your name]
```

## (f) Follow-up after 10 working days

Send once, as a reply to your first message so the thread is kept. If there
is still no answer after another 10 working days, mark the vendor "no reply"
in the tracker and stop.

Subject: Re: Checking your entry in badgeforge

```text
Hello [Contact name or team],

I wrote on [Date of first message] about the entry for [Supplier name] in badgeforge, a free, open-source tool for designing staff ID badges. I am following up once in case that message went astray.

The entry is built from public pages only. If you have two minutes, the most useful single thing would be [Most useful single item, for example your artwork guide or a price list PDF].

If this is not for you, no reply is needed and we will not write again. Your entry stays in the tool, free of charge, and you can correct it at any time here: https://github.com/holdTheDoorHoid/badgeforge/issues/new/choose

Tool: https://holdthedoorhoid.github.io/badgeforge/

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]
```

## (g) Thank you, and please review your listing

Send after the record has been updated from a reply, and before or as the
change goes live. Paste the entry as the tool will show it.

Subject: Thank you, and your updated badgeforge entry to review

```text
Hello [Contact name],

Thank you for the information you sent on [Date of their reply]. We have updated the entry for [Supplier name] and would like you to check it.

What the tool will show:

[Paste the entry: card bodies, technologies, security features, minimum order, lead time, artwork requirements, and any price figures with their wording]

Each fact you gave us is recorded with the source "Supplier statement by email, [Date of their reply]". We have left out [Anything they marked as not for publication], as you asked.

Could you tell us:

1. Is anything wrong or out of date?
2. Is there anything here you would prefer we did not publish?
3. [If they sent prices] May we show the price figures with your name and the date, or only as part of an unnamed range?

The change is planned to go live on [Date]. Anything you have not cleared for publication stays out. You can ask for a correction at any time by replying, or here: https://github.com/holdTheDoorHoid/badgeforge/issues/new/choose

Thank you again,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]
```

## (h) Later-stage referral proposal

Only for a vendor who has already replied and reviewed their listing, and only
once `affiliate-policy.md` has been adopted and the tool can show the label.
This is a commercial message: keep the postal address line and the opt-out
line.

Subject: A labelled referral link for [Supplier name] in badgeforge

```text
Hello [Contact name],

Thank you for your help with the entry for [Supplier name] in badgeforge. I am writing with a separate, commercial question: do you run a referral or partner programme that a project like ours could join?

What we have in mind:

- The tool already links to your site from your entry. Under a referral arrangement that link would carry a referral code, with a visible label saying that badgeforge earns a commission if the user orders.
- Nothing else would change. Your entry, its position and whether you appear in "who can make it" results are worked out from the data alone, in the same way for every supplier. Our written policy is here: [Link to affiliate-policy.md]
- The tool has no user accounts and collects no user data, so we can pass on a visitor who clicks, and nothing else: no leads and no contact details.
- No exclusivity, and either side can end it at any time.

To be honest about where we are: the project is new, we have no traffic figures to offer, and we will decline terms that conflict with the policy.

If this is of interest, could you tell us who handles it and what terms you normally offer? If not, nothing changes and your listing stays free.

Thank you,
[Your name]
[Your role], badgeforge
[Reply-to address]
[Postal address]

If you would rather not receive messages like this from us, say so and we will not send another.
```
