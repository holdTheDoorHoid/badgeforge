// The display list: a flat list of drawing primitives in millimetres. Every renderer (screen
// preview, SVG, PDF, PNG) consumes this same list, so what you see is what is exported.

import type { Mat, Seg } from './path'

/**
 * Export layers. Each becomes a named layer in the PDF, and every layer except Artwork and
 * Black-K is written as a spot colour so that it lands on its own separation at the printer.
 */
export type ExportLayer =
  | 'Artwork'
  | 'Black-K'
  | 'UV-Blue'
  | 'UV-Green'
  | 'UV-Yellow'
  | 'UV-Red'
  | 'Hologram'
  | 'Holo-Background'
  | 'Holo-Image-A'
  | 'Holo-Image-B'
  | 'Holo-Microtext'
  | 'Technical'
  | 'Reserved'
  | 'Placeholder'

export interface LayerInfo {
  id: ExportLayer
  label: string
  /** What the supplier should do with this layer; printed in the spec sheet. */
  instruction: string
  /** Spot colour name in the PDF, or null for process colour. */
  spot: string | null
  /** Screen colour for the spot. */
  preview: string
  /** CMYK stand-in used when a viewer has no such ink (0..1 each). */
  alt: [number, number, number, number]
  printing: boolean
}

export const LAYERS: LayerInfo[] = [
  { id: 'Artwork', label: 'Colour artwork', instruction: 'Print in process colour (CMYK).', spot: null, preview: '#000000', alt: [0, 0, 0, 1], printing: true },
  { id: 'Black-K', label: 'Black (K only)', instruction: 'Print in black only (K plate, or the resin K panel on a card printer). Used for barcodes and small text so edges stay sharp.', spot: null, preview: '#000000', alt: [0, 0, 0, 1], printing: true },
  { id: 'UV-Blue', label: 'UV ink, blue', instruction: 'Print in invisible ink that fluoresces blue under 365 nm UV light.', spot: 'UV-Blue', preview: '#3aa0ff', alt: [0.7, 0.3, 0, 0], printing: true },
  { id: 'UV-Green', label: 'UV ink, green', instruction: 'Print in invisible ink that fluoresces green under 365 nm UV light.', spot: 'UV-Green', preview: '#4dff88', alt: [0.6, 0, 0.7, 0], printing: true },
  { id: 'UV-Yellow', label: 'UV ink, yellow', instruction: 'Print in invisible ink that fluoresces yellow under 365 nm UV light.', spot: 'UV-Yellow', preview: '#ffe94d', alt: [0, 0.05, 0.8, 0], printing: true },
  { id: 'UV-Red', label: 'UV ink, red', instruction: 'Print in invisible ink that fluoresces red under 365 nm UV light.', spot: 'UV-Red', preview: '#ff5a4d', alt: [0, 0.75, 0.7, 0], printing: true },
  { id: 'Hologram', label: 'Hologram / foil position', instruction: 'Position and outline of the hologram or foil. The image itself is described in the specification sheet.', spot: 'Hologram', preview: '#b9c4d6', alt: [0.2, 0.1, 0, 0.2], printing: true },
  { id: 'Holo-Background', label: 'Hologram artwork: background', instruction: 'Background pattern of the custom hologram. Not printed: artwork for the hologram maker, with the optical effect given in the hologram brief.', spot: 'Holo-Background', preview: '#2f9bd6', alt: [0.75, 0.2, 0, 0], printing: true },
  { id: 'Holo-Image-A', label: 'Hologram artwork: main image', instruction: 'Main image of the custom hologram (seen at the first viewing angle). Artwork for the hologram maker; see the hologram brief.', spot: 'Holo-Image-A', preview: '#d6308f', alt: [0, 0.85, 0.1, 0], printing: true },
  { id: 'Holo-Image-B', label: 'Hologram artwork: second image', instruction: 'Image that replaces the main image when the card is tilted (second channel). Artwork for the hologram maker; see the hologram brief.', spot: 'Holo-Image-B', preview: '#2fb36a', alt: [0.75, 0, 0.8, 0], printing: true },
  { id: 'Holo-Microtext', label: 'Hologram artwork: microtext', instruction: 'Very small lettering inside the custom hologram. Artwork for the hologram maker; see the hologram brief.', spot: 'Holo-Microtext', preview: '#6b4fd6', alt: [0.6, 0.7, 0, 0], printing: true },
  { id: 'Technical', label: 'Technical (do not print)', instruction: 'Cut line, bleed, safe area and keep-out zones. For reference only. Do not print.', spot: 'Technical', preview: '#e6007e', alt: [0, 1, 0, 0], printing: false },
  { id: 'Reserved', label: 'Printed on site (do not print)', instruction: 'Outlines of the areas that are printed later, on site. Keep them clear as the specification describes. For reference only. Do not print.', spot: 'Reserved', preview: '#00a3e0', alt: [1, 0.2, 0, 0], printing: false },
  { id: 'Placeholder', label: 'Variable data sample', instruction: 'Sample personal data showing where each person\'s name and photo go. Replace per card.', spot: null, preview: '#000000', alt: [0, 0, 0, 1], printing: true },
]

export const layerInfo = (id: ExportLayer) => LAYERS.find((l) => l.id === id)!

export interface Gradient {
  from: string
  to: string
  /** Axis end points in mm. */
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface PathPrim {
  t: 'path'
  layer: ExportLayer
  segs: Seg[]
  /** Hex colour. On a spot layer the colour is ignored and the spot ink is used. */
  fill?: string
  gradient?: Gradient
  stroke?: string
  strokeW?: number
  evenOdd?: boolean
  opacity?: number
  dash?: number[]
  /** Draw only inside this outline (same coordinates as `segs`). */
  clip?: Seg[]
}

export interface ImagePrim {
  t: 'image'
  layer: ExportLayer
  href: string
  /** Maps the unit square (0,0)-(1,1), y down, onto the card. */
  m: Mat
  clip?: Seg[]
  opacity?: number
  grey?: boolean
}

export type Prim = PathPrim | ImagePrim

/** Deterministic random numbers, so a design renders identically every time. */
export function rng(seed: number) {
  let a = (seed | 0) + 0x6d2b79f5
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The hologram position and every layer of hologram artwork. */
export const isHolo = (l: ExportLayer) => l.startsWith('Holo')
