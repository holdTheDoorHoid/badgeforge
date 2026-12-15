// Reading a font file the user supplies: which family it belongs to, which weight it is, and
// whether it can be used at all. Nothing here touches the network or storage.

import opentype from 'opentype.js'
import { CUSTOM } from './fonts'

export interface FontFileInfo {
  /** "custom:" + family, the id text elements refer to. */
  id: string
  family: string
  /** Style name from the file, such as "Bold" or "Light Italic". */
  styleName: string
  /** The file's own weight, 100 to 900. */
  rawWeight: number
  /** Which of the tool's three weights it fills. */
  slot: 400 | 600 | 700
  italic: boolean
  /** The maker has marked the font as not to be embedded in documents. */
  restricted: boolean
  /** Has the letters A to Z and a to z. A symbol font does not. */
  latin: boolean
  variable: boolean
}

export class FontFileError extends Error {}

const MAX_BYTES = 8 * 1024 * 1024

const slotFor = (w: number): 400 | 600 | 700 => (w <= 500 ? 400 : w < 650 ? 600 : 700)

/** Read a TTF, OTF or WOFF file. Throws a FontFileError with a message fit to show the user. */
export function readFontFile(data: ArrayBuffer, fileName = 'That file'): FontFileInfo {
  if (data.byteLength > MAX_BYTES) throw new FontFileError(`${fileName} is larger than 8 MB. Font files are normally far smaller; check it is a single font.`)
  const sig = new TextDecoder('latin1').decode(new Uint8Array(data, 0, Math.min(4, data.byteLength)))
  if (sig === 'wOF2') throw new FontFileError(`${fileName} is a WOFF2 file, which cannot be read here. Use the TTF, OTF or WOFF version of the same font.`)
  if (sig === 'ttcf') throw new FontFileError(`${fileName} is a font collection (TTC). Use a file that holds a single font.`)
  let font: opentype.Font
  try {
    font = opentype.parse(data)
  } catch {
    throw new FontFileError(`${fileName} could not be read as a font. Use a TTF, OTF or WOFF file.`)
  }
  const name = (key: string): string => {
    try {
      return ((font as unknown as { getEnglishName(k: string): string | undefined }).getEnglishName(key) ?? '').trim()
    } catch {
      return ''
    }
  }
  const os2 = (font.tables.os2 ?? {}) as { usWeightClass?: number; fsSelection?: number; fsType?: number }
  const head = (font.tables.head ?? {}) as { macStyle?: number }
  const styleName = name('preferredSubfamily') || name('fontSubfamily') || 'Regular'
  // The family as a brand guide would name it: "Gotham", not "Gotham Bold".
  let family = (name('preferredFamily') || name('fontFamily') || fileName.replace(/\.[a-z0-9]+$/i, '')).replace(/\s+/g, ' ')
  const tail = new RegExp(`\\s+(${styleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|thin|extra ?light|light|regular|book|medium|semi ?bold|demi ?bold|bold|extra ?bold|black|heavy|italic|oblique)$`, 'i')
  if (!name('preferredFamily')) while (tail.test(family) && family.replace(tail, '').length > 1) family = family.replace(tail, '')
  if (!family) throw new FontFileError(`${fileName} does not say what it is called.`)
  const rawWeight = Math.min(900, Math.max(100, os2.usWeightClass || ((head.macStyle ?? 0) & 1 ? 700 : 400)))
  const italic = !!((os2.fsSelection ?? 0) & 1) || !!((head.macStyle ?? 0) & 2) || /italic|oblique/i.test(styleName)
  const fsType = os2.fsType ?? 0
  const has = (ch: string) => font.charToGlyphIndex(ch) !== 0
  return {
    id: CUSTOM + family,
    family,
    styleName,
    rawWeight,
    slot: slotFor(rawWeight),
    italic,
    // Bit 1 of fsType: "restricted licence embedding".
    restricted: (fsType & 0x0002) !== 0,
    latin: [...'AaEeMmRrSsZz09'].every(has),
    variable: !!(font.tables as { fvar?: unknown }).fvar,
  }
}

/**
 * From several files of one family, the file to use for each of the three weights: upright
 * before italic, then the one whose own weight is nearest.
 */
export function pickWeights<T extends { info: FontFileInfo }>(files: T[]): Partial<Record<400 | 600 | 700, T>> {
  const out: Partial<Record<400 | 600 | 700, T>> = {}
  for (const slot of [400, 600, 700] as const) {
    const fits = files.filter((f) => f.info.slot === slot)
    fits.sort((a, b) => Number(a.info.italic) - Number(b.info.italic) || Math.abs(a.info.rawWeight - slot) - Math.abs(b.info.rawWeight - slot))
    if (fits[0]) out[slot] = fits[0]
  }
  return out
}
