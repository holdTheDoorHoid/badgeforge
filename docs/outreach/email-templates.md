# Message templates

The messages for the outreach plan in `README.md`. The first round to the
wave 1 card suppliers went out on 15 December 2026; nothing else has been
sent.

- Fields in [square brackets] are merge fields. Replace every one before
  sending.
- The voice is one person writing to another: short sentences, plain words,
  first person. No sales language.
- Templates (a) and (d) are the first-contact messages. `npm run outreach`
  builds a filled-in version for every supplier and printer brand in
  `drafts/`. Start from the draft. The wording there mirrors these templates:
  if you change a template, change `scripts/outreach.mjs` to match.
- A supplier draft lists everything the record holds, one line per fact, so
  the supplier can check it. It is as long as the record is.
- A shared sales or marketing mailbox gets a plain "Hello,". For a named
  person, use their first name.
- Send one message to one vendor at a time. These are not for bulk mailing.
- First-contact messages are signed with a name only. Read "Legal basics" in
  `README.md` before changing that, and keep the full footer on (h).

Contents: [(a) card supplier](#a-first-contact-card-supplier),
[(b) next contact](#b-the-next-contact-when-there-is-no-answer),
[(c) high-security manufacturer](#c-high-security-manufacturer-what-changes),
[(d) printer maker](#d-first-contact-desktop-card-printer-maker),
[(e) contact form](#e-contact-form-version),
[(g) thank you and review](#g-thank-you-and-please-review-your-listing),
[(h) referral proposal](#h-later-stage-referral-proposal).

## (a) First contact: card supplier

For card manufacturers and online print bureaus. The two lists are built from
the record: the first states every fact on file and says "nothing on file"
where a field is empty; the second asks only for what is missing, and always
for rough prices and what each security feature adds to them.

Subject: Is our listing for [Supplier name] right?

```text
Hello,

I run badgeforge, a free, open source tool for designing staff ID badges. The idea is that an organisation should not have to build its badge in Canva. The tool helps them make a more secure badge, then points them to suppliers who can produce it.

[Supplier name] is one of the suppliers listed. Everything we have on you came from your public pages, so I would like to check it with you and fill in what is missing.

What we have for you now:
- Card materials: [list, or "nothing on file"]
- Card technologies: [list, or "nothing on file"]
- Security features: [list, or "nothing on file"]
- Minimum order: [number, or "nothing on file"]
- Lead time: [range, or "nothing on file"]
- [One line for each artwork requirement on file: file types, colour, resolution, bleed, safe margin, outlining, smallest type, thinnest line, template and guide links, and our notes from their guide]

If any of that is wrong or out of date, tell me and I will fix it.

What I am hoping you can add:
- The full list of security features you offer, if ours is short
- Any other card materials you offer
- Any chip or RFID card types we have missed
- [Minimum order, lead time or artwork details, where the record lacks them]
- A ballpark price per card at a few quantities, say 100, 500, 1,000 and 5,000
- Roughly what each security feature adds to the price of a card

Rough figures are fine. A price list or brochure would do the job too. If something is not for publication, say so and it stays out.

Being listed costs nothing.

The tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thanks,
[Your name]
```

For a bureau the price line asks about 10, 100 and 500 cards. A supplier
whose public price list already feeds the cost estimate is asked whether
those prices are current instead.

## (b) The next contact, when there is no answer

Write to one contact at a time. If about a week passes with no answer, send
the same message, (a) or (d), to the next contact on the list, as a new
message and not a reply, with this line added after the greeting:

```text
I wrote to [first contact] about this on [date] and did not hear back, so I am trying you in case you are the better person to ask.
```

Stop after the last contact on the list. The entry stays in the tool, built
from public sources.

## (c) High-security manufacturer: what changes

These suppliers are rightly careful about enquiries. The draft is template
(a) with two changes. Never ask how a feature is made.

- One line is added before the list, to say early what the tool is for:

  ```text
  The tool is only for an organisation's own staff badges, not government identity documents.
  ```

- The first thing asked is whether they take orders for an organisation's own
  staff badges, and from what quantity. The artwork line is dropped, and the
  price line accepts a rough budget range.

## (d) First contact: desktop card printer maker

For the maker's channel, alliances or developer relations team. [Brand] is
the printer brand and [Number] the count of its models in `vendors.md`. This
round has not been sent, and its opening still needs the same rewrite as (a).

Subject: Checking the [Brand] entries in badgeforge, a free open-source staff badge design tool

```text
Hello [Contact name or team],

I am [Your name], [Your role] at badgeforge, a free, open-source browser tool for designing a secure staff ID badge and exporting print-ready files for a desktop card printer. It lists [Number] [Brand] models, and I would like to check those entries with you and fill the gaps.

We currently list:
- Current: [models]
- Discontinued: [models]

Gaps we would like to fill:
- [Up to five, from the records: driver canvas size, list price, edge margin, UV and laminate options, whether the model list is current]

Datasheets, a price list or your driver or SDK guide would do the job too. If something is not for publication, say so and it stays out.

Being listed costs nothing.

The tool: https://holdthedoorhoid.github.io/badgeforge/
Code and data: https://github.com/holdTheDoorHoid/badgeforge

Thanks,
[Your name]
```

## (e) Contact-form version

For vendors whose only published route is a web form. Forms often cap the
length, so this names one or two gaps only. If the form takes long text,
paste the full draft instead. Choose "partnership", "press" or "general
enquiry" if the form asks for a subject, not "sales quote".

```text
Hello. I run badgeforge, a free, open source tool for designing staff ID badges. It helps an organisation make a more secure badge and points them to suppliers who can produce it. [Supplier name] is one of the suppliers listed, from your public pages only, and I would like to check the listing with you and fill in what is missing: [One or two gaps]. A price list or brochure would do the job, and rough figures are fine. Being listed costs nothing. The tool: https://holdthedoorhoid.github.io/badgeforge/ Code and data: https://github.com/holdTheDoorHoid/badgeforge Please reply to [Reply-to address]. Thanks, [Your name]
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

Thanks again,
[Your name]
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
