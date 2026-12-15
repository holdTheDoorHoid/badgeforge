// Browser-side rasterising: SVG to PNG for printer-ready images and proofs, and image
// conversion for PDF embedding. Everything happens locally; no file leaves the page.

import type { ResolvedImage } from '../render/pdf'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image could not be decoded'))
    img.src = src
  })
}

const toBlob = (canvas: HTMLCanvasElement, type = 'image/png', quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), type, quality))

export async function svgToPng(svg: string, pxW: number, pxH: number, background: string | null = '#ffffff'): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = pxW
    canvas.height = pxH
    const ctx = canvas.getContext('2d')!
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, pxW, pxH)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, pxW, pxH)
    return new Uint8Array(await (await toBlob(canvas)).arrayBuffer())
  } finally {
    URL.revokeObjectURL(url)
  }
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * Image bytes for the PDF writer. JPEGs pass through untouched (no recompression); everything
 * else, and anything that must be greyscale, is redrawn to PNG. SVG logos are rasterised large
 * enough to stay sharp on a card.
 */
export async function resolveImage(href: string, opts: { grey: boolean; raw?: boolean }): Promise<ResolvedImage> {
  if (!opts.raw && !opts.grey && /^data:image\/jpeg/i.test(href)) return { bytes: dataUrlBytes(href), kind: 'jpg' }
  if (!opts.raw && !opts.grey && /^data:image\/png/i.test(href)) return { bytes: dataUrlBytes(href), kind: 'png' }
  const img = await loadImage(href)
  const vector = /^data:image\/svg/i.test(href)
  let w = img.naturalWidth || 600
  let h = img.naturalHeight || 600
  if (vector || (opts.raw && Math.max(w, h) > 2400)) {
    const k = 2400 / Math.max(w, h)
    w = Math.round(w * k)
    h = Math.round(h * k)
  }
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  if (opts.grey) ctx.filter = 'grayscale(1)'
  ctx.drawImage(img, 0, 0, w, h)
  if (opts.raw) {
    const data = ctx.getImageData(0, 0, w, h).data
    return { bytes: new Uint8Array(data.buffer, data.byteOffset, data.byteLength), kind: 'rgba', w, h }
  }
  return { bytes: new Uint8Array(await (await toBlob(canvas)).arrayBuffer()), kind: 'png' }
}

/**
 * Prepare a person's photo: honour EXIF rotation, cap the size (a card portrait never needs
 * more than about 1,200 px), and return a JPEG data URL plus its pixel size.
 */
export async function preparePhoto(file: Blob, maxPx = 1400): Promise<{ href: string; w: number; h: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * k)
  const h = Math.round(bitmap.height * k)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await toBlob(canvas, 'image/jpeg', 0.92)
  const href = await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
  return { href, w, h }
}

export function download(name: string, data: Uint8Array | string, type: string) {
  const blob = new Blob([data as BlobPart], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Some browsers start saving only after asking the user, so the data must outlive that wait.
  const url = a.href
  setTimeout(() => URL.revokeObjectURL(url), 120_000)
}
