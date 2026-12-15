// Security rating. Deliberately a transparent checklist rather than a mystery score: each item
// says what it checks, whether the design meets it, and what to do if not.
//
// The model follows the layered approach in the research notes: features at more than one
// inspection level, at least one that ordinary equipment cannot reproduce, protection of the
// portrait, and above all a credential technology that cannot be cloned, since a look at the
// printed card alone gives little assurance (FIPS 201-3, section 6.2.6).

import { feature as featureById, tech as techById } from '../data'
import type { CredentialTech, Design, SecurityFeature } from '../model/types'
import { fieldsUsed } from '../render/elements'

export interface CheckItem {
  id: string
  title: string
  ok: boolean
  /** Shown either way: why it matters. */
  why: string
  /** Shown when not ok: the next step. */
  todo?: string
  /** Step of the wizard where it is fixed. */
  step: 'technology' | 'features' | 'layout'
  weight: number
}

export type Tier = 'minimal' | 'basic' | 'enhanced' | 'high'

export interface Rating {
  tier: Tier
  /** 0..100, for the meter. */
  score: number
  items: CheckItem[]
  /** Weakest electronic technology on the card, which sets the real level. */
  weakestTech: CredentialTech | null
  headline: string
  next: string | null
}

export const TIER_LABEL: Record<Tier, string> = {
  minimal: 'Minimal',
  basic: 'Basic',
  enhanced: 'Enhanced',
  high: 'High security',
}

export function rate(design: Design): Rating {
  const fs = design.features.map(featureById).filter((f): f is SecurityFeature => !!f)
  const ts = design.techs.map(techById).filter((t): t is CredentialTech => !!t)
  // Only technologies a door reader talks to count. A magnetic stripe or a contact-only chip is an
  // add-on for other uses (the Technology step warns about stripes separately).
  const electronic = ts.filter((t) => t.band !== 'none' && t.band !== 'magstripe' && t.band !== 'contact')
  const weakest = electronic.length ? electronic.reduce((a, b) => (b.strength < a.strength ? b : a)) : null
  const strongest = electronic.length ? electronic.reduce((a, b) => (b.strength > a.strength ? b : a)) : null

  const els = [...design.sides.front, ...design.sides.back]
  const usesField = (key: string) => els.some((el) => fieldsUsed(el).includes(key))
  const hasPhoto = els.some((el) => el.type === 'photo' && !el.ghost)

  const level = (n: number) => fs.filter((f) => f.level === n)
  const items: CheckItem[] = [
    {
      id: 'tech-present',
      title: 'The card carries an electronic credential',
      ok: electronic.length > 0,
      why: 'A reader checking a chip is far more reliable than a person glancing at a card.',
      todo: 'Add a contactless technology, or accept that this is a visual-only badge.',
      step: 'technology',
      weight: 10,
    },
    {
      id: 'tech-strong',
      title: 'The credential cannot be cloned with hobbyist tools',
      ok: !!weakest && weakest.strength >= 4,
      why: 'Older card types can be copied in seconds with a device that costs less than a tank of fuel.',
      todo: weakest
        ? weakest.strength >= 4
          ? undefined
          : `${weakest.name} is the weak point${weakest.upgradeTo.length ? `. Move to ${weakest.upgradeTo.map((id) => techById(id)?.name ?? id).join(' or ')}.` : '.'}`
        : 'Choose a technology marked Recommended.',
      step: 'technology',
      weight: 30,
    },
    {
      id: 'tech-no-legacy',
      title: 'No legacy technology rides along on the same card',
      ok: !strongest || !weakest || weakest.strength >= 4 || strongest.strength < 4,
      why: 'A dual-technology card is only as strong as its weakest chip: readers that still accept the old one can be fooled by a copy of it.',
      todo: 'Plan a date to drop the legacy technology and switch it off in the readers.',
      step: 'technology',
      weight: 8,
    },
    {
      id: 'overt',
      title: 'At least one feature anyone can check at a glance',
      ok: level(1).length > 0,
      why: 'Colleagues and guards have seconds, no tools and no training. They need something obvious that a plain printed copy lacks.',
      todo: 'Add an overt feature such as a hologram, colour-shifting ink or a ghost image.',
      step: 'features',
      weight: 10,
    },
    {
      id: 'covert',
      title: 'At least one hidden feature for a closer check',
      ok: level(2).length > 0,
      why: 'When a card is doubted, security staff need a second test the forger may not know about: UV ink, microtext, a deliberate error.',
      todo: 'Add a covert feature such as UV ink or microtext.',
      step: 'features',
      weight: 10,
    },
    {
      id: 'hard-to-copy',
      title: 'At least one feature ordinary equipment cannot reproduce',
      ok: fs.some((f) => f.resistance === 'high'),
      why: 'Anything a desktop card printer can make, a forger with the same printer can make too.',
      todo: 'Add something that needs factory tooling: a custom hologram, optically variable ink, or laser engraving.',
      step: 'features',
      weight: 10,
    },
    {
      id: 'photo-protected',
      title: 'The portrait is protected against swapping',
      ok: fs.some((f) => f.threats.includes('photo-swap')),
      why: 'The commonest fraud on a genuine card is replacing the photo.',
      todo: 'Add a ghost image, an overlapping hologram or laminate, or laser engraving.',
      step: 'features',
      weight: 8,
    },
    {
      id: 'layers',
      title: 'Three or more independent features',
      ok: fs.length >= 3,
      why: 'Layering means a forger has to defeat several unrelated techniques at once.',
      todo: 'Combine features of different kinds rather than relying on one.',
      step: 'features',
      weight: 6,
    },
    {
      id: 'photo-present',
      title: 'A portrait large enough to compare with the wearer',
      ok: hasPhoto,
      why: 'Without a portrait, anyone holding the card looks like its owner.',
      todo: 'Add a portrait to the front.',
      step: 'layout',
      weight: 4,
    },
    {
      id: 'expiry',
      title: 'An expiry date is printed on the front',
      ok: usesField('expires'),
      why: 'An expiry date limits how long a lost or copied card stays plausible and forces a fresh photo.',
      todo: 'Add the expiry field to the front.',
      step: 'layout',
      weight: 4,
    },
  ]

  const max = items.reduce((s, i) => s + i.weight, 0)
  const got = items.reduce((s, i) => s + (i.ok ? i.weight : 0), 0)
  const score = Math.round((got / max) * 100)
  const ok = (id: string) => items.find((i) => i.id === id)!.ok

  let tier: Tier = 'minimal'
  if (ok('overt') && ok('photo-present') && (ok('tech-present') || fs.length >= 2)) tier = 'basic'
  if (tier === 'basic' && ok('tech-strong') && ok('covert') && ok('layers')) tier = 'enhanced'
  if (tier === 'enhanced' && ok('hard-to-copy') && ok('photo-protected') && ok('tech-no-legacy') && ok('expiry')) tier = 'high'

  const firstMissing = [...items].filter((i) => !i.ok).sort((a, b) => b.weight - a.weight)[0]
  const headline =
    tier === 'high'
      ? 'Layered physical features on a credential that resists cloning.'
      : tier === 'enhanced'
        ? 'A sound design. A few additions would make forgery much harder.'
        : tier === 'basic'
          ? 'Stops casual misuse. A determined copier would not be held up for long.'
          : 'Easy to copy as it stands.'
  return { tier, score, items, weakestTech: weakest, headline, next: firstMissing ? (firstMissing.todo ?? firstMissing.title) : null }
}
