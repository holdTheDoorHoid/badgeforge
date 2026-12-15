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
export function hexToCmyk(hex: string): [number, number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  const k = 1 - Math.max(r, g, b)
  if (k >= 0.9999) return [0, 0, 0, 1]
  const c = (1 - r - k) / (1 - k)
  const m = (1 - g - k) / (1 - k)
  const y = (1 - b - k) / (1 - k)
  return [c, m, y, k]
}
