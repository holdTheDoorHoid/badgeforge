// Font file URLs for the browser. Vite copies each file into the build and returns its URL.

import type { FontKey } from './fonts'
import f0 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff?url'
import f1 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff?url'
import f2 from '@fontsource/inter/files/inter-latin-400-normal.woff?url'
import f3 from '@fontsource/inter/files/inter-latin-600-normal.woff?url'
import f4 from '@fontsource/inter/files/inter-latin-700-normal.woff?url'
import f5 from '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff?url'
import f6 from '@fontsource/source-sans-3/files/source-sans-3-latin-600-normal.woff?url'
import f7 from '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff?url'
import f8 from '@fontsource/public-sans/files/public-sans-latin-400-normal.woff?url'
import f9 from '@fontsource/public-sans/files/public-sans-latin-600-normal.woff?url'
import f10 from '@fontsource/public-sans/files/public-sans-latin-700-normal.woff?url'
import f11 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url'
import f12 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff?url'

export const FONT_URLS: Record<FontKey, string> = {
  'atkinson-400': f0,
  'atkinson-700': f1,
  'inter-400': f2,
  'inter-600': f3,
  'inter-700': f4,
  'source-sans-400': f5,
  'source-sans-600': f6,
  'source-sans-700': f7,
  'public-sans-400': f8,
  'public-sans-600': f9,
  'public-sans-700': f10,
  'plex-mono-400': f11,
  'plex-mono-600': f12,
} as Record<FontKey, string>
