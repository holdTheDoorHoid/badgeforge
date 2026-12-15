// Security rating. Deliberately a transparent checklist rather than a mystery score: each item
// says what it checks, whether the design meets it, and what to do if not.
//
// The model follows the layered approach in the research notes: features at more than one
// inspection level, at least one that ordinary equipment cannot reproduce, protection of the
// portrait, and above all a credential technology that cannot be cloned, since a look at the
// printed card alone gives little assurance (FIPS 201-3, section 6.2.6).

import { feature as featureById, features, tech as techById } from '../data'
import { featureAvailabilityIn } from './routes'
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

/**
 * A visitor or temporary pass does a different job from a staff badge, so it is judged against
 * a different list: is it unmistakable, does it expire, is someone responsible, does it come
 * back. The reasons are in data/guidance.json with their sources.
 */
function ratePass(design: Design, kind: 'visitor' | 'temporary'): Rating {
  const fs = design.features.map(featureById).filter((f): f is SecurityFeature => !!f)
  const ts = design.techs.map(techById).filter((t): t is CredentialTech => !!t)
  const electronic = ts.filter((t) => t.band !== 'none' && t.band !== 'magstripe' && t.band !== 'contact')
  const front = design.sides.front.filter((e) => !e.hidden)
  const els = [...front, ...design.sides.back.filter((e) => !e.hidden)]
  const uses = (...keys: string[]) => els.some((el) => fieldsUsed(el).some((k) => keys.includes(k)))
  const onFront = (...keys: string[]) => front.some((el) => fieldsUsed(el).some((k) => keys.includes(k)))
  const hasPhoto = els.some((el) => el.type === 'photo' && !el.ghost)
  const word = kind === 'visitor' ? 'VISITOR' : 'TEMPORARY'
  const marked = front.some((el) => el.type === 'text' && el.size >= 12 && (fieldsUsed(el).includes('category') || /visitor|temporary|guest|contractor/i.test(el.text)))
  const multiDay = uses('valid_to')
  const person = kind === 'visitor' ? 'visitor' : 'holder'
  // A reusable numbered pass carries no name and cannot carry a date; the sign-out sheet does that job.
  const reusable = !uses('visitor_name', 'first_name', 'last_name', 'valid_date', 'valid_to', 'expires') && uses('badge_no', 'card_id')

  const items: CheckItem[] = [
    {
      id: 'pass-marked',
      title: `The word ${word} is printed large on the front`,
      ok: marked,
      why: 'The pass must be visibly different from a staff badge at a glance, and the word does not depend on colour vision.',
      todo: `Add the word ${word} to the front in large letters.`,
      step: 'layout',
      weight: 8,
    },
    {
      id: 'pass-dated',
      title: 'The date it is valid for is printed on the front',
      ok: onFront('valid_date', 'valid_to', 'expires'),
      why: 'A pass that shows when it stops being valid cannot quietly be used again another day.',
      todo: reusable
        ? 'A reusable pass cannot show a date. Sign each one out against the visitor’s name and count them all back in at the end of the day, or switch to a dated pass.'
        : 'Add the valid-on date (or the from and to dates) to the front.',
      step: 'layout',
      weight: 8,
    },
    {
      id: 'pass-numbered',
      title: 'Each pass carries a number',
      ok: uses('badge_no', 'card_id'),
      why: 'Numbered passes can be signed out and counted back in, so a missing one is noticed the same day.',
      todo: 'Add a pass number.',
      step: 'layout',
      weight: 5,
    },
    {
      id: 'pass-host',
      title: kind === 'visitor' ? 'The host is named on the pass' : 'The pass says who issued it',
      ok: kind === 'visitor' ? uses('host') : uses('issued_by', 'host', 'sponsor'),
      why: `Anyone who finds the ${person} alone or in the wrong place knows whom to call.`,
      todo: kind === 'visitor' ? 'Add the host field.' : 'Add the issued-by field.',
      step: 'layout',
      weight: 5,
    },
    {
      id: 'pass-photo',
      title: multiDay ? 'A pass valid for several days carries a photo' : 'A one-day pass may go without a photo',
      ok: !multiDay || hasPhoto,
      why: 'Over several days a pass can change hands. A photo ties it to one person.',
      todo: 'Add a portrait, or issue a fresh one-day pass each day.',
      step: 'layout',
      weight: 4,
    },
    {
      id: 'pass-no-doors',
      title: 'The pass opens no doors on its own',
      ok: electronic.length === 0,
      why: `A ${person} should not have unescorted access. With no chip in the pass there is nothing to forget to switch off.`,
      todo: 'If the pass must open doors, limit it to escorted areas in the door system and deactivate it when the visit ends.',
      step: 'technology',
      weight: 3,
    },
    {
      id: 'overt',
      title: 'One feature a home printer cannot copy',
      ok: fs.length > 0,
      why: 'A pass printed on plain stock can be imitated with any printer. One distinctive feature, such as a fine-line pattern or a numbered self-expiring label, stops the casual copy.',
      todo: 'Add one security feature, or issue passes on pre-numbered stock.',
      step: 'features',
      weight: 3,
    },
  ]
  const max = items.reduce((s, i) => s + i.weight, 0)
  const got = items.reduce((s, i) => s + (i.ok ? i.weight : 0), 0)
  const ok = (id: string) => items.find((i) => i.id === id)!.ok
  let tier: Tier = 'minimal'
  if (ok('pass-marked') && (ok('pass-dated') || reusable)) tier = 'basic'
  if (tier === 'basic' && ok('pass-numbered') && ok('pass-host') && ok('pass-photo')) tier = 'enhanced'
  if (tier === 'enhanced' && ok('pass-no-doors') && ok('overt')) tier = 'high'
  const firstMissing = items.filter((i) => !i.ok).sort((a, b) => b.weight - a.weight)[0]
  const headline =
    tier === 'high'
      ? `Does everything a ${kind} pass should: unmistakable, dated, numbered and tied to a named person.`
      : tier === 'enhanced'
        ? `A sound ${kind} pass. One or two additions would finish it.`
        : tier === 'basic'
          ? `Recognisable as a ${kind} pass and dated. It still needs a number and a named ${kind === 'visitor' ? 'host' : 'issuer'}.`
          : `Not yet clearly a ${kind} pass, or not dated.`
  if (tier === 'basic' && reusable) return { tier, score: Math.round((got / max) * 100), items, weakestTech: null, headline: 'A reusable numbered pass. It relies on the sign-out sheet for the date and the name, so count the passes back in every day.', next: firstMissing ? (firstMissing.todo ?? firstMissing.title) : null }
  return { tier, score: Math.round((got / max) * 100), items, weakestTech: null, headline, next: firstMissing ? (firstMissing.todo ?? firstMissing.title) : null }
}

export function rate(design: Design): Rating {
  if (design.kind === 'visitor' || design.kind === 'temporary') return ratePass(design, design.kind)
  // A feature the chosen route cannot make will not be on the card, so it earns nothing.
  const fs = design.features
    .map(featureById)
    .filter((f): f is SecurityFeature => !!f)
    .filter((f) => design.route.kind === 'undecided' || featureAvailabilityIn(design, f).state !== 'no')
  const ts = design.techs.map(techById).filter((t): t is CredentialTech => !!t)
  // Only technologies a door reader talks to count. A magnetic stripe or a contact-only chip is an
  // add-on for other uses (the Technology step warns about stripes separately).
  const electronic = ts.filter((t) => t.band !== 'none' && t.band !== 'magstripe' && t.band !== 'contact')
  const weakest = electronic.length ? electronic.reduce((a, b) => (b.strength < a.strength ? b : a)) : null
  const strongest = electronic.length ? electronic.reduce((a, b) => (b.strength > a.strength ? b : a)) : null

  const els = [...design.sides.front, ...(design.card.sides === 2 ? design.sides.back : [])].filter((el) => !el.hidden)
  const frontUses = (key: string) => design.sides.front.some((el) => !el.hidden && fieldsUsed(el).includes(key))
  const hasPhoto = els.some((el) => el.type === 'photo' && !el.ghost)
  const visual = !!design.visualOnly && electronic.length === 0
  const strongOnes = features.filter((f) => f.resistance === 'high' && f.level === 1 && (design.route.kind === 'undecided' || featureAvailabilityIn(design, f).state !== 'no')).slice(0, 3).map((f) => f.name.toLowerCase())

  const level = (n: number) => fs.filter((f) => f.level === n)
  let items: CheckItem[] = [
    {
      id: 'tech-present',
      title: 'The card carries an electronic credential',
      ok: electronic.length > 0,
      why: 'A reader checking a chip is far more reliable than a person glancing at a card.',
      todo: 'Add a contactless technology, or choose “No chip: a photo badge” on the Technology step if this card will never open a door.',
      step: 'technology',
      weight: 10,
    },
    {
      id: 'tech-strong',
      title: 'The card technology has no known way to be copied with hobbyist tools',
      ok: !!weakest && weakest.strength >= 4,
      why: 'Older card types can be copied in seconds with a device that costs less than a tank of fuel. Even a strong chip depends on your own keys and on readers set up to match, which this checklist cannot see.',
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
      todo: strongOnes.length ? `Add something that needs specialist tooling, such as ${strongOnes.join(', ')}.` : 'Nothing your current production route offers needs specialist tooling. A manufacturer can add such a feature.',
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
      ok: frontUses('expires') || frontUses('valid_to'),
      why: 'An expiry date limits how long a lost or copied card stays plausible and forces a fresh photo.',
      todo: 'Add the expiry field to the front.',
      step: 'layout',
      weight: 4,
    },
  ]

  const max = items.reduce((s, i) => s + i.weight, 0)
  const got = items.reduce((s, i) => s + (i.ok ? i.weight : 0), 0)
  const score = Math.round((got / max) * 100)
  // A photo badge by choice: the chip rows are not asked again, though the score still counts them.
  if (visual) items = items.filter((i) => i.step !== 'technology')
  const ok = (id: string) => items.find((i) => i.id === id)?.ok ?? false

  let tier: Tier = 'minimal'
  if (ok('overt') && ok('photo-present') && (ok('tech-present') || fs.length >= 2)) tier = 'basic'
  if (tier === 'basic' && ok('tech-strong') && ok('covert') && ok('layers')) tier = 'enhanced'
  if (tier === 'enhanced' && ok('hard-to-copy') && ok('photo-protected') && ok('tech-no-legacy') && ok('expiry')) tier = 'high'

  const firstMissing = [...items].filter((i) => !i.ok).sort((a, b) => b.weight - a.weight)[0]
  const headline = visual
    ? 'A photo badge that people check by eye. Good for showing who works here; anyone with a card printer could copy it, so do not rely on it to control a door.'
    : tier === 'high'
      ? 'Layered physical features on a card technology with no known hobbyist copying attack. It still depends on how keys and readers are managed.'
      : tier === 'enhanced'
        ? 'A sound design. A few additions would make forgery much harder.'
        : tier === 'basic'
          ? 'Stops casual misuse. A determined copier would not be held up for long.'
          : 'Easy to copy as it stands.'
  return { tier, score, items, weakestTech: weakest, headline, next: firstMissing ? (firstMissing.todo ?? firstMissing.title) : null }
}
