// Font file URLs for the browser. Vite copies each file into the build and returns its URL.
// Each face lists its Latin file first, then the files that add other scripts (see FONT_FILES).

import type { FontKey } from './fonts'
import f0 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff?url'
import f1 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-400-normal.woff?url'
import f2 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff?url'
import f3 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-700-normal.woff?url'
import f4 from '@fontsource/inter/files/inter-latin-400-normal.woff?url'
import f5 from '@fontsource/inter/files/inter-latin-ext-400-normal.woff?url'
import f6 from '@fontsource/inter/files/inter-vietnamese-400-normal.woff?url'
import f7 from '@fontsource/inter/files/inter-greek-400-normal.woff?url'
import f8 from '@fontsource/inter/files/inter-cyrillic-400-normal.woff?url'
import f9 from '@fontsource/inter/files/inter-latin-600-normal.woff?url'
import f10 from '@fontsource/inter/files/inter-latin-ext-600-normal.woff?url'
import f11 from '@fontsource/inter/files/inter-vietnamese-600-normal.woff?url'
import f12 from '@fontsource/inter/files/inter-greek-600-normal.woff?url'
import f13 from '@fontsource/inter/files/inter-cyrillic-600-normal.woff?url'
import f14 from '@fontsource/inter/files/inter-latin-700-normal.woff?url'
import f15 from '@fontsource/inter/files/inter-latin-ext-700-normal.woff?url'
import f16 from '@fontsource/inter/files/inter-vietnamese-700-normal.woff?url'
import f17 from '@fontsource/inter/files/inter-greek-700-normal.woff?url'
import f18 from '@fontsource/inter/files/inter-cyrillic-700-normal.woff?url'
import f19 from '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff?url'
import f20 from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-400-normal.woff?url'
import f21 from '@fontsource/source-sans-3/files/source-sans-3-vietnamese-400-normal.woff?url'
import f22 from '@fontsource/source-sans-3/files/source-sans-3-greek-400-normal.woff?url'
import f23 from '@fontsource/source-sans-3/files/source-sans-3-cyrillic-400-normal.woff?url'
import f24 from '@fontsource/source-sans-3/files/source-sans-3-latin-600-normal.woff?url'
import f25 from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-600-normal.woff?url'
import f26 from '@fontsource/source-sans-3/files/source-sans-3-vietnamese-600-normal.woff?url'
import f27 from '@fontsource/source-sans-3/files/source-sans-3-greek-600-normal.woff?url'
import f28 from '@fontsource/source-sans-3/files/source-sans-3-cyrillic-600-normal.woff?url'
import f29 from '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff?url'
import f30 from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-700-normal.woff?url'
import f31 from '@fontsource/source-sans-3/files/source-sans-3-vietnamese-700-normal.woff?url'
import f32 from '@fontsource/source-sans-3/files/source-sans-3-greek-700-normal.woff?url'
import f33 from '@fontsource/source-sans-3/files/source-sans-3-cyrillic-700-normal.woff?url'
import f34 from '@fontsource/public-sans/files/public-sans-latin-400-normal.woff?url'
import f35 from '@fontsource/public-sans/files/public-sans-latin-ext-400-normal.woff?url'
import f36 from '@fontsource/public-sans/files/public-sans-vietnamese-400-normal.woff?url'
import f37 from '@fontsource/public-sans/files/public-sans-latin-600-normal.woff?url'
import f38 from '@fontsource/public-sans/files/public-sans-latin-ext-600-normal.woff?url'
import f39 from '@fontsource/public-sans/files/public-sans-vietnamese-600-normal.woff?url'
import f40 from '@fontsource/public-sans/files/public-sans-latin-700-normal.woff?url'
import f41 from '@fontsource/public-sans/files/public-sans-latin-ext-700-normal.woff?url'
import f42 from '@fontsource/public-sans/files/public-sans-vietnamese-700-normal.woff?url'
import f43 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url'
import f44 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff?url'
import f45 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-400-normal.woff?url'
import f46 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-400-normal.woff?url'
import f47 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff?url'
import f48 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-600-normal.woff?url'
import f49 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-vietnamese-600-normal.woff?url'
import f50 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-cyrillic-600-normal.woff?url'

export const FONT_URLS: Record<FontKey, string[]> = {
  'atkinson-400': [f0, f1],
  'atkinson-700': [f2, f3],
  'inter-400': [f4, f5, f6, f7, f8],
  'inter-600': [f9, f10, f11, f12, f13],
  'inter-700': [f14, f15, f16, f17, f18],
  'source-sans-400': [f19, f20, f21, f22, f23],
  'source-sans-600': [f24, f25, f26, f27, f28],
  'source-sans-700': [f29, f30, f31, f32, f33],
  'public-sans-400': [f34, f35, f36],
  'public-sans-600': [f37, f38, f39],
  'public-sans-700': [f40, f41, f42],
  'plex-mono-400': [f43, f44, f45, f46],
  'plex-mono-600': [f47, f48, f49, f50],
} as Record<FontKey, string[]>
