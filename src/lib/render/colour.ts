// Colour conversion shared by the checks, the specification sheet and the PDF writer.

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const v = parseInt(full.slice(0, 6), 16)
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
}

/**
 * Screen colour to CMYK without a colour profile. Neutral greys and black go to the K plate
 * only, which is what keeps small text and barcodes sharp. Brand colours should be confirmed
 * against a Pantone reference; the specification sheet says so.
 */
/**
 * Screen colour to press inks, with no colour profile. Two choices keep the result printable:
 * greys and near-blacks use black ink alone (so small dark text sits on one plate), and black
 * is only mixed into colours that are darker than mid-tone (so pale tints stay clean).
 */
export function hexToCmyk(hex: string): [number, number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  return rgbToCmyk(r, g, b)
}

/** The same conversion for colour given as red, green and blue from 0 to 1. */
export function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const hi = Math.max(r, g, b)
  if (hi - Math.min(r, g, b) <= 0.06) return [0, 0, 0, +(1 - (0.299 * r + 0.587 * g + 0.114 * b)).toFixed(4)]
  const k = Math.max(0, (1 - hi - 0.5) * 2)
  if (k >= 0.9999) return [0, 0, 0, 1]
  const c = (1 - r - k) / (1 - k)
  const m = (1 - g - k) / (1 - k)
  const y = (1 - b - k) / (1 - k)
  return [c, m, y, k]
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Blend two colours; t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t)
}

/** Relative luminance as defined by WCAG 2. */
export function luminance(hex: string): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const [r, g, b] = hexToRgb(hex).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** White or near-black, whichever reads better on the given background. */
export function readableOn(bg: string): string {
  return contrast(bg, '#ffffff') >= contrast(bg, '#1b1f24') ? '#ffffff' : '#1b1f24'
}
