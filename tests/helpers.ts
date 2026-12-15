import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { FONT_FILES, FontSet, type FontKey } from '../src/lib/render/fonts'

let cached: FontSet | null = null

/** Loads the bundled fonts from node_modules, the same files the browser fetches. */
export function loadFonts(): FontSet {
  if (cached) return cached
  const set = new FontSet()
  for (const [key, files] of Object.entries(FONT_FILES)) {
    for (const file of files) {
      const buf = readFileSync(resolve('node_modules', file))
      set.add(key as FontKey, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer)
    }
  }
  cached = set
  return set
}
