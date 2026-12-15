# Editorial independence and referral disclosure policy

Status: draft for the maintainer to adopt. badgeforge has no referral,
affiliate or sponsorship arrangement with anyone today, and no link in the
tool earns the project money. This policy has to be adopted and published
before the first such arrangement is accepted.

## What we commit to

1. **A listing is free.** A supplier or printer is listed because it can be
   documented from public sources or from the vendor's own statement. No one
   pays to be listed, and no one is removed for declining to pay.
2. **Results are never ranked or filtered by commercial relationship.**
   Whether a supplier or printer appears in "who can make it", where it
   appears, and what the tool says it can do are worked out from the datasets
   alone, by the same rules for every vendor. The order of any list follows a
   rule stated in the interface that takes no account of who has an
   arrangement with the project. There is no "featured", "recommended" or
   "partner" position.
3. **Security verdicts are never influenced.** The verdict, strength rating
   and known issues of a credential technology, and the ratings of security
   features, come from cited public research. A vendor can correct a fact by
   pointing to a source. A vendor cannot buy, soften or delay a verdict, and
   does not see security content before it is published.
4. **Cost estimates are never influenced.** Prices follow the sourcing rules
   in `docs/data.md`. A vendor with an arrangement is priced by the same rules
   as one without.
5. **Every referral link is labelled, where the link is.** See the wording
   below. The vendor's ordinary link is always shown as well, so a user can
   reach the vendor without the referral.
6. **No user data goes to vendors.** The tool has no accounts and uploads
   nothing: designs, names and photos stay in the user's browser. A referral
   link carries a fixed code that identifies badgeforge and nothing about the
   user or the design. We add no vendor scripts, pixels or cookies to the
   tool, and we decline any programme that requires them.
7. **Arrangements are public.** Every arrangement is listed in this folder
   with the vendor's name, its start date and how the project is paid (for
   example a percentage of an order). Free samples and loaned equipment are
   listed too.

## What we decline

- Payment for inclusion, for position, for a badge or for a better
  description.
- Exclusivity, or any term that limits which other vendors we list.
- Any say for a vendor over security verdicts, cost estimates or another
  vendor's entry.
- Terms that require user details, leads or tracking of users.
- Terms that would stop us publishing a correction.

If an arrangement comes to conflict with this policy, the arrangement ends.

## Disclosure wording shown in the tool

Beside every referral link, always visible and not hidden in a tooltip:

> **Ad.** Paid link: badgeforge earns a commission if you order through it.
> This does not change what we show. Plain link: [vendor's ordinary address]

Above any list that contains a referral link:

> Links marked "Ad" are paid links. badgeforge earns a commission if you
> order through them. Suppliers are listed and ordered by the data alone,
> never by whether they pay us. [How badgeforge is funded]

On the "How badgeforge is funded" page, and in the README, while any
arrangement exists:

> badgeforge has referral arrangements with: [vendors]. We earn a commission
> when someone orders through a link marked "Ad". Listings, results, security
> verdicts and cost estimates are not affected. The full policy is in
> `docs/outreach/affiliate-policy.md`.

While there is none:

> badgeforge has no referral or affiliate arrangements. No link in this tool
> earns the project money.

Specification sheets and other exported files carry no referral links.

## Why the wording is like this

The guidance below is written mainly for consumer advertising, and most
badgeforge users are organisations. We apply the same standard to everyone.
This is a summary of pages read on 2026-12-14, not legal advice: check current
guidance before the first arrangement, and again if the wording changes.

- **United States.** The FTC's questions and answers on its Endorsement Guides
  say a commission on purchases through a link should be disclosed clearly
  and conspicuously, as close as possible to the recommendation. They say
  "affiliate link" on its own may not tell readers that the publisher is
  paid, that "paid link" beside the link is adequate, and that a single
  disclosure on a home page, or behind a "Disclosure" link, does not cover
  individual recommendations. That is why the label sits beside each link and
  says in plain words that we are paid.
  <https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking>
- **United Kingdom, CMA.** The CMA's "Social media endorsements: guidance for
  content creators" (updated 3 September 2025) says any incentive, including commission and affiliate
  links, has to be disclosed, that the disclosure has to be obvious at first
  sight, and that an affiliate link alone is not a disclosure. It accepts
  "Ad", "Advert" and "Advertising" as labels and advises against vaguer terms
  such as "affiliate" or "in association with". It also treats gifts as
  incentives, which is why samples are listed.
  <https://www.gov.uk/government/publications/social-media-endorsements-guide-for-influencers/social-media-endorsements-being-transparent-with-your-followers>
- **United Kingdom, ASA and CAP.** CAP's advice on online affiliate marketing
  (22 March 2023) treats affiliates as advertisers under the CAP Code. It
  says affiliate content must be obviously identifiable as advertising before
  the reader engages with it, suggests "Ad" as the simplest label, says that
  where only some content is affiliate-linked the specific items should be
  labelled, and says a disclaimer at the foot of a page or wording such as
  "may earn commission" is unlikely to be enough. That is why the label is
  "Ad", sits on the individual link, and says "earns", not "may earn".
  <https://www.asa.org.uk/advice-online/affiliate-marketing.html>
- **Elsewhere.** Check current guidance for the countries the tool is used
  in. The wording above is meant to meet the strictest of the three.

## How revenue would be used

In this order:

1. Running costs: domain and hosting.
2. Independent checks: review of the export package by a prepress
   professional, and test prints with suppliers.
3. Keeping the data current: rechecking sources and prices on a schedule.
4. Maintenance and development time, at the maintainer's discretion.

The tool stays free, with no paid tier and no feature held back. Once a year
in which there is any referral income, the project publishes a short summary:
income by arrangement and spending under the four headings above.

## Keeping the promise

- Referral data lives in its own file, apart from the datasets. The code that
  decides who can make a design and what it costs (`src/lib/engine/`) does
  not read that file, and a test should fail if it ever does.
- Maintainers and contributors say so in the pull request if they work for,
  own part of, or are paid by a vendor whose entry they are changing.
- This policy changes only by a public pull request that explains the change.
- Anyone who thinks a listing or verdict has been influenced can open an
  issue. It will be answered in public.
