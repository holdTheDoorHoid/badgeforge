// Saving a design to a file and reading one back. Files are plain JSON.

import type { Design } from './model/types'

export const fileSlug = (name: string) => name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'badge'

export function saveDesignFile(design: Design) {
  const blob = new Blob([JSON.stringify(design, null, 1)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${fileSlug(design.name)}.badgeforge.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/** Parses a design file. Throws if the file is not one. */
export async function readDesignFile(file: Blob): Promise<Design> {
  const d = JSON.parse(await file.text()) as Design
  if (!d || d.schema !== 1 || !d.sides?.front || !d.card) throw new Error('not a badgeforge design')
  return d
}
