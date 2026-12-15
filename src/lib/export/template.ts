// Small helpers needed outside the export step, kept apart from the heavy package builder.

import type { Design } from '../model/types'

/**
 * Pixel size of a card image at a given resolution. Where the printer's maker documents its own
 * full-card bitmap (they differ by a few pixels between brands), that is used instead of the
 * nominal CR80 frame.
 */
export function pixelSize(d: Design, dpi: number, canvas?: [number, number]): { w: number; h: number } {
  const long = canvas?.[0] ?? Math.round(3.375 * dpi)
  const short = canvas?.[1] ?? Math.round(2.125 * dpi)
  return d.card.orientation === 'landscape' ? { w: long, h: short } : { w: short, h: long }
}

export function csvTemplate(d: Design): string {
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  return d.fields.map((f) => q(f.key)).join(',') + '\r\n' + d.fields.map((f) => q(f.sample)).join(',') + '\r\n'
}

/** Today's date as the user sees it (not UTC), for stamping exported documents. */
export function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
