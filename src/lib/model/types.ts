// Core types for badgeforge.
// All lengths are millimetres unless a name says otherwise. Origin is the top-left corner of the
// finished (trimmed) card, x to the right, y down.

// ---------------------------------------------------------------------------------------------
// Reference data (src/lib/data/*.json). Every record carries its sources so that a claim shown
// in the UI can be traced back to where it came from.
// ---------------------------------------------------------------------------------------------

export interface Source {
  title: string
  url: string
  /** ISO date the page was read. */
  retrieved: string
  note?: string
}

/** How much trust a number deserves. Shown next to every price. */
export type Basis = 'published' | 'derived' | 'estimate'

export interface Money {
  low: number
  high: number
  basis: Basis
  note?: string
}

export type Verdict = 'avoid' | 'conditional' | 'recommended'

export type TechBand = '125kHz' | '13.56MHz' | 'UHF' | 'mobile' | 'contact' | 'magstripe' | 'none'

export interface CredentialTech {
  id: string
  name: string
  vendor: string
  band: TechBand
  standard: string
  crypto: string
  /** Who controls the keys: the vendor, the customer, or nobody (no keys at all). */
  keyModel: string
  status: 'active' | 'legacy' | 'end-of-life'
  verdict: Verdict
  /** 0 (no security) to 5 (current best practice). Drives the security rating. */
  strength: 0 | 1 | 2 | 3 | 4 | 5
  /** One or two plain-language sentences for a newcomer. */
  summary: string
  /** Denser notes for experts: modes, key diversification, certifications. */
  detail: string
  /** What has been publicly broken, summarised defensively. */
  knownIssues: { summary: string; year?: number; sourceIndex?: number }[]
  /** Ids of technologies to move to instead, when verdict is not "recommended". */
  upgradeTo: string[]
  /** Price of one blank card carrying this technology, at roughly 100 and 1,000 cards. */
  cardPrice: { q100?: Money; q1000?: Money }
  physical: {
    /** Direct-to-card printers print poorly over embedded electronics. */
    dtcPrintable: 'good' | 'visible-artifacts' | 'no'
    hasAntenna: boolean
    hasContactPad: boolean
    hasMagStripe: boolean
    /** Free-text guidance on slot punching for this card family. */
    slotPunch: string
    thicknessMm?: number
  }
  sources: Source[]
}

export type FeatureCategory =
  | 'print'
  | 'ink'
  | 'ovd'
  | 'laser'
  | 'substrate'
  | 'personalisation'
  | 'data'

export type Threat =
  | 'counterfeit'
  | 'alteration'
  | 'photo-swap'
  | 'copying'
  | 'blank-theft'
  | 'impostor'
  | 'delamination'

/** Classes of production route. A feature says, for each class, whether it can be made there. */
export type RouteClass =
  | 'desktop-dtc'
  | 'desktop-retransfer'
  | 'desktop-inkjet'
  | 'desktop-laser'
  | 'bureau'
  | 'commercial'
  | 'high-security'

/**
 * Capability flags a desktop printer may have. A feature that needs one of these is only offered
 * when the chosen printer has the flag.
 */
export type PrinterFlag =
  | 'uv-panel'
  | 'lamination'
  | 'holo-overlay'
  | 'custom-holo-overlay'
  | 'tactile-impression'
  | 'laser-engraving'
  | 'dpi-600'
  | 'over-the-edge'
  | 'dual-sided'
  | 'k-resin'
  | 'mag-encoder'
  | 'contact-encoder'
  | 'contactless-encoder'
  | 'colour-shift-ribbon'

export type Material = 'pvc' | 'composite' | 'petg' | 'polycarbonate' | 'teslin' | 'eco'

export interface SecurityFeature {
  id: string
  name: string
  aka: string[]
  category: FeatureCategory
  /** 1 = seen or felt unaided; 2 = needs a simple tool (UV torch, loupe); 3 = laboratory. */
  level: 1 | 2 | 3
  threats: Threat[]
  summary: string
  detail: string
  /** How a guard or colleague verifies it, in a sentence. */
  howToCheck: string
  /**
   * Who creates the feature: `drawn` = part of the artwork this tool produces; `brief` = the
   * supplier originates it from a written brief; `stock` = picked from the supplier's catalogue;
   * `hardware` = a property of the printer, consumable or card body.
   */
  origin: 'drawn' | 'brief' | 'stock' | 'hardware'
  /** Production classes that can make it. */
  routes: RouteClass[]
  /** For desktop routes: flags the printer must have (all of them). */
  needsPrinterFlags: PrinterFlag[]
  /** Card bodies it works on. Empty means any. */
  materials: Material[]
  /** Other feature ids that must not be combined with this one. */
  conflicts: string[]
  cost: {
    /** One-off origination, plates or tooling. */
    setup?: Money
    /** Added cost per card. */
    perCard?: Money
    note?: string
  }
  leadTimeWeeks?: [number, number]
  /** How hard it is to imitate convincingly with commercial equipment. */
  resistance: 'low' | 'medium' | 'high'
  /** Smallest order where this is realistic. */
  minQuantity: number
  /** Spot-colour layer this feature's artwork goes on in the export, if any. */
  exportLayer?: string
  /** Set when the editor has a generator that draws this feature. */
  generator?: 'guilloche' | 'microtext' | 'uv' | 'ghost' | 'rainbow' | 'pattern' | 'hologram' | 'barcode' | 'repeat' | 'mark'
  /** For hologram-type features: a patch, or a film over the whole face. */
  placement?: 'patch' | 'full-face'
  sources: Source[]
}

export interface Printer {
  id: string
  brand: string
  model: string
  /**
   * Follows the maker's own listing: `discontinued` when the maker says so, files the model as
   * legacy, has dropped it from its catalogue or has retired the brand. A reseller may still
   * have stock; the notes say when one did.
   */
  status: 'current' | 'discontinued'
  cls: 'desktop-dtc' | 'desktop-retransfer' | 'desktop-inkjet' | 'desktop-laser'
  dpi: number
  /**
   * Unprintable border on each edge. 0 for over-the-edge. Left out when the maker does not
   * publish it; the tool then assumes 1 mm for a direct-to-card printer, or over the edge for
   * other kinds, and says so.
   */
  marginMm?: number
  /**
   * Bitmap the maker's driver or SDK documents for a full card, in pixels, long edge first
   * (for example [1016, 648]). Left out when the maker does not publish one.
   */
  canvasPx?: [number, number]
  flags: PrinterFlag[]
  /** Flags available only as a factory or field option. */
  optionalFlags: PrinterFlag[]
  cardSizes: string[]
  thicknessMm?: [number, number]
  materials: Material[]
  price?: Money
  /** Ribbon (and film) for one full-colour side, without the blank card, where it could be worked out. */
  costPerCard?: Money
  notes?: string
  sources: Source[]
}

export interface ArtworkSpec {
  /** True when the supplier publishes artwork requirements; false means we use safe defaults. */
  published: boolean
  formats: string[]
  /** Left out when the supplier does not say. `either` only when both are stated as accepted. */
  colourMode?: 'CMYK' | 'RGB' | 'either'
  dpi?: number
  bleedMm?: number
  safeMm?: number
  outlineFonts?: boolean
  minFontPt?: number
  minLineMm?: number
  templateUrl?: string
  specUrl?: string
  notes?: string
}

export interface Manufacturer {
  id: string
  name: string
  country: string
  /** `unknown` when no page read says where the supplier is. */
  region: 'north-america' | 'europe' | 'uk' | 'asia-pacific' | 'latin-america' | 'middle-east-africa' | 'global' | 'unknown'
  cls: 'bureau' | 'commercial' | 'high-security'
  /** Where the supplier's card service starts. This may be a section of a larger site. */
  url: string
  summary: string
  /** Credential technology ids offered. Empty means not stated; treat as "ask". */
  techs: string[]
  materials: Material[]
  /** Security feature ids offered, where stated. */
  features: string[]
  /** True when `features` is known to be the full list rather than a partial one. */
  featuresComplete: boolean
  /**
   * Security options the supplier names without saying what they are (for example "hologram"
   * with no word on how it is made). Shown as things to ask about; never matched to a feature.
   */
  mentions?: string[]
  /** Smallest order of printed cards. Left out when not stated. */
  moq?: number
  leadTimeDays?: [number, number]
  /** Whether `leadTimeDays` counts working or calendar days. Left out when the source does not say. */
  leadTimeUnit?: 'working' | 'calendar'
  artwork: ArtworkSpec
  sources: Source[]
}

export interface LayoutRule {
  id: string
  title: string
  /** What the rule protects: legibility, verification, production, privacy. */
  topic: 'legibility' | 'verification' | 'production' | 'privacy' | 'accessibility'
  severity: 'error' | 'warning' | 'tip'
  /** Shown when the rule fires. */
  message: string
  /** Why it matters, for the explanation panel. */
  rationale: string
  /** Numeric threshold with unit, where the rule has one. */
  value?: number
  unit?: string
  sources: Source[]
}

export interface GlossaryTerm {
  term: string
  aka?: string[]
  definition: string
}

// ---------------------------------------------------------------------------------------------
// The design document (what the user builds, saves and exports).
// ---------------------------------------------------------------------------------------------

export type Route =
  | { kind: 'undecided' }
  | { kind: 'generic'; cls: RouteClass }
  | { kind: 'printer'; id: string }
  | { kind: 'manufacturer'; id: string }

export type SideId = 'front' | 'back'

/**
 * Print layers. `art` is ordinary colour; `k` is resin/pure black (barcodes, small text); `uv` is
 * invisible fluorescent ink; `foil` marks a hologram or foil position; `tech` is never printed.
 */
export type LayerId = 'art' | 'k' | 'uv' | 'foil' | 'tech'

export type UvInk = 'UV-Blue' | 'UV-Green' | 'UV-Yellow' | 'UV-Red'

interface ElBase {
  id: string
  /** Label shown in the layer list. */
  name: string
  x: number
  y: number
  w: number
  h: number
  /** Degrees clockwise about the element centre. */
  rot: number
  layer: LayerId
  /** Only for layer `uv`. */
  uvInk?: UvInk
  opacity: number
  locked?: boolean
  hidden?: boolean
  /** Id of the security feature this element was added for; removed with the feature. */
  feature?: string
  /**
   * Fixed artwork that is added on site instead of at the factory. Only has an effect when the
   * cards are made in two stages; anything that changes per person is added on site regardless.
   */
  onsite?: boolean
  /** Brand colour this element follows. Changing the brand kit recolours it. */
  tint?: Tint
  /** Brand colour for the element's second colour (blend end, alternate guilloche curve). */
  tint2?: Tint
  /** `org` text shows the organisation name; a `logo` image shows the brand logo. */
  role?: 'org' | 'logo'
  /** Position used when the brand has no logo (the main position assumes one). Swapped by the brand kit. */
  alt?: { x: number; y: number; w: number; h: number; size?: number; align?: 'left' | 'center' | 'right' }
}

/** Colours derived from the brand kit. `on-*` is a readable text colour for that background. */
export type Tint =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'on-primary'
  | 'on-secondary'
  | 'on-accent'
  | 'primary-soft'
  | 'secondary-soft'
  | 'primary-pale'
  | 'secondary-pale'
  /** The brand colour for lettering on white: the first of main, second and near-black that is dark enough to read. */
  | 'primary-ink'

/** What the organisation looks like: the answers a brand guide would give. */
export interface BrandKit {
  org: string
  primary: string
  secondary: string
  accent: string
  /** Print references for the three colours, for the specification sheet. */
  pantone?: { primary?: string; secondary?: string; accent?: string }
  font: FontId
  /** Asset id of the logo, if one has been uploaded. */
  logo?: string
}

export type BadgeKind = 'staff' | 'contractor' | 'visitor' | 'temporary'

/**
 * A typeface: the id of a bundled one (see src/lib/data/typefaces.json), or "custom:" followed by
 * the family name of a font the user uploaded. An uploaded font stays in the user's browser; the
 * design only records its name.
 */
export type FontId = string

export interface TextEl extends ElBase {
  type: 'text'
  /** May contain {{field}} placeholders. */
  text: string
  font: FontId
  weight: 400 | 600 | 700
  /** Font size in points. */
  size: number
  color: string
  align: 'left' | 'center' | 'right'
  upper: boolean
  /** Extra letter spacing in thousandths of an em. */
  tracking: number
  /** Shrink long values so they fit the box width instead of overflowing. */
  shrink: boolean
}

export interface PhotoEl extends ElBase {
  type: 'photo'
  /** Field that names the photo file for each person. */
  field: string
  shape: 'rect' | 'rounded' | 'ellipse'
  /** Ghost images are a faded second copy of the portrait. */
  ghost: boolean
  border: number
  borderColor: string
}

export interface ImageEl extends ElBase {
  type: 'image'
  asset: string
  fit: 'contain' | 'cover'
}

export interface ShapeEl extends ElBase {
  type: 'shape'
  shape: 'rect' | 'ellipse' | 'line'
  fill: string | null
  /** Second colour for a left-to-right blend (rainbow / iris print). */
  fill2: string | null
  stroke: string | null
  strokeW: number
  radius: number
}

export type Symbology = 'qrcode' | 'code128' | 'pdf417' | 'datamatrix' | 'azteccode' | 'code39'

export interface BarcodeEl extends ElBase {
  type: 'barcode'
  symbology: Symbology
  /** May contain {{field}} placeholders. */
  value: string
  color: string
}

export interface GuillocheEl extends ElBase {
  type: 'guilloche'
  style: 'rosette' | 'band' | 'border' | 'mesh'
  /** Number of interleaved curves. */
  curves: number
  /** Lobes (rosette) or waves across the width (band). */
  waves: number
  /** 0..1 depth of the modulation. */
  depth: number
  /** Secondary frequency ratio, gives the woven look. */
  twist: number
  seed: number
  color: string
  color2: string | null
  strokeW: number
}

export interface MicrotextEl extends ElBase {
  type: 'microtext'
  text: string
  /** Capital-letter height in mm. */
  heightMm: number
  style: 'line' | 'border' | 'wave'
  color: string
  /** Deliberate misspelling inserted once, as a covert check. Empty for none. */
  deliberateError: string
  /** Which repeat carries the error, counting from 1. Left out or 0: about a third of the way along. */
  errorAt?: number
}

export interface PatternEl extends ElBase {
  type: 'pattern'
  style: 'line-relief' | 'fine-lines' | 'anti-copy'
  /** Line pitch in mm. */
  pitch: number
  strokeW: number
  angle: number
  /** Short word concealed in the pattern (anti-copy / relief). */
  word: string
  color: string
  seed: number
}

/** How a part of a hologram behaves when the card is tilted. */
export type HoloEffect = 'rainbow' | 'colour-switch' | 'kinetic' | 'depth' | 'white'

/**
 * The artwork of a custom hologram, drawn here and handed to the supplier as layered vector
 * files. Each part is a separate layer because a hologram maker assigns one optical effect per
 * layer of the artwork.
 */
export interface HoloArt {
  /** Mirror-like metal, or a clear film that lets the print beneath show through. */
  finish: 'metallised' | 'transparent'
  background: 'none' | 'rays' | 'rings' | 'guilloche' | 'wallpaper'
  backgroundEffect: HoloEffect
  /** Word repeated across the background when `background` is `wallpaper`. */
  wallpaperText: string
  motif: 'none' | 'text' | 'logo' | 'shield' | 'star' | 'tick' | 'lock' | 'key'
  motifText: string
  motifEffect: HoloEffect
  /** Second image that replaces the motif when the card is tilted the other way. Empty for none. */
  flipText: string
  /** Text set in a ring (or frame) of very small letters round the edge. Empty for none. */
  ringText: string
  ringHeightMm: number
  /** One misspelt copy in the ring, as a covert check. */
  ringError: string
  /** Text too small to read with a loupe; described to the supplier, not drawn. */
  nanotext: string
  /** Hidden image only visible with a laser pointer or a special viewer; described, not drawn. */
  covert: string
  seed: number
}

export interface HologramEl extends ElBase {
  type: 'hologram'
  shape: 'rect' | 'ellipse' | 'full-face'
  /** What the supplier should originate or which stock design to use. */
  brief: string
  /** Set when the hologram has been designed here rather than only described. */
  art?: HoloArt
}

/**
 * A deliberate, tiny mark at an exact spot: a covert check known only to the issuer. It looks
 * like a printing flaw to anyone who has not been told about it.
 */
export interface MarkEl extends ElBase {
  type: 'mark'
  style: 'dot' | 'gap' | 'letter'
  /** The character for style `letter`. */
  char: string
  color: string
  /** What the checker is told to look for. Printed only in the supervisor playbook. */
  note: string
}

export type Element =
  | TextEl
  | PhotoEl
  | ImageEl
  | ShapeEl
  | BarcodeEl
  | GuillocheEl
  | MicrotextEl
  | PatternEl
  | HologramEl
  | MarkEl

export interface Asset {
  id: string
  name: string
  mime: string
  dataUrl: string
  /** Pixel size, or the viewBox size for SVG. */
  w: number
  h: number
}

export interface VariableField {
  key: string
  label: string
  /** Sample value used in the preview and in the artwork proof. */
  sample: string
  kind: 'text' | 'photo' | 'date' | 'number'
  required: boolean
}

export interface CardSpec {
  size: 'CR80'
  orientation: 'portrait' | 'landscape'
  material: Material
  sides: 1 | 2
  /** Lanyard slot. Punching is refused when the chosen technology forbids it. */
  slot: 'none' | 'short-edge' | 'long-edge'
}

export interface Design {
  schema: 1
  name: string
  /** Who the badge is for. Changes the checklist and the guidance. Left out means staff. */
  kind?: BadgeKind
  /** Id of the starting template, for reference. */
  template?: string
  brand?: BrandKit
  route: Route
  /**
   * Who puts each person's details on the card when a supplier makes it. `onsite`: the supplier
   * delivers cards with the fixed artwork only, and names and photos are added later on the
   * organisation's own printer (`onsite`). Left out means the supplier does it.
   */
  /** The owner has said this is a photo badge checked by eye, with no chip, and accepts what that means. */
  visualOnly?: boolean
  personalise?: 'supplier' | 'onsite'
  /** The security level last applied on the Start step (see data/levels.json), if any. */
  level?: string
  /** The desktop printer used on site, for two-stage production. */
  onsite?: Route
  /** Number of cards to order or print; drives pricing. */
  quantity: number
  /** Whether a desktop printer is already owned (hardware then excluded from the estimate). */
  ownsPrinter: boolean
  card: CardSpec
  /** Credential technology ids inside the card. Empty means a plain visual-only card. */
  techs: string[]
  /** Selected security feature ids. */
  features: string[]
  sides: Record<SideId, Element[]>
  fields: VariableField[]
  assets: Record<string, Asset>
  /** Brand colours with optional print references, listed in the spec sheet. */
  swatches: { name: string; hex: string; pantone?: string }[]
  notes: string
}

/** One person in a batch. Keys are VariableField keys. Never written into the saved design. */
export type PersonRecord = Record<string, string>
