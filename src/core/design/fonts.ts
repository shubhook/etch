// A curated list of Google Fonts families, pairing suggestions, and the CSS
// to use them. Loading happens in the UI; this file only builds names and URLs.

export const FONT_CATEGORIES = ['sans', 'serif', 'mono', 'display', 'handwriting'] as const
export type FontCategory = (typeof FONT_CATEGORIES)[number]

export interface FontFamily {
  name: string
  category: FontCategory
  /** Weights to request; variable fonts take a range. */
  weights: string
}

const f = (name: string, category: FontCategory, weights = '400;700'): FontFamily => ({ name, category, weights })

export const FONT_FAMILIES: FontFamily[] = [
  f('Inter', 'sans', '400;500;600;700'),
  f('Roboto', 'sans', '400;500;700'),
  f('Open Sans', 'sans', '400;600;700'),
  f('Lato', 'sans'),
  f('Montserrat', 'sans', '400;600;700'),
  f('Poppins', 'sans', '400;500;600;700'),
  f('Source Sans 3', 'sans', '400;600;700'),
  f('Work Sans', 'sans', '400;500;700'),
  f('DM Sans', 'sans', '400;500;700'),
  f('Manrope', 'sans', '400;600;800'),
  f('IBM Plex Sans', 'sans', '400;500;700'),
  f('Nunito', 'sans', '400;600;800'),
  f('Outfit', 'sans', '400;500;700'),
  f('Space Grotesk', 'sans', '400;500;700'),
  f('Figtree', 'sans', '400;600;800'),
  f('Merriweather', 'serif', '400;700'),
  f('Playfair Display', 'serif', '400;600;800'),
  f('Lora', 'serif', '400;600;700'),
  f('Source Serif 4', 'serif', '400;600;700'),
  f('EB Garamond', 'serif', '400;600;700'),
  f('Libre Baskerville', 'serif', '400;700'),
  f('Crimson Pro', 'serif', '400;600;700'),
  f('DM Serif Display', 'serif', '400'),
  f('Fraunces', 'serif', '400;600;800'),
  f('Newsreader', 'serif', '400;600'),
  f('JetBrains Mono', 'mono', '400;700'),
  f('Fira Code', 'mono', '400;700'),
  f('IBM Plex Mono', 'mono', '400;600'),
  f('Source Code Pro', 'mono', '400;700'),
  f('Space Mono', 'mono', '400;700'),
  f('Roboto Mono', 'mono', '400;700'),
  f('Bebas Neue', 'display', '400'),
  f('Oswald', 'display', '400;600;700'),
  f('Archivo Black', 'display', '400'),
  f('Abril Fatface', 'display', '400'),
  f('Syne', 'display', '400;700;800'),
  f('Unbounded', 'display', '400;700'),
  f('Caveat', 'handwriting', '400;700'),
  f('Dancing Script', 'handwriting', '400;700'),
  f('Kalam', 'handwriting', '400;700'),
]

export const FONT_FALLBACK: Record<FontCategory, string> = {
  sans: 'system-ui, sans-serif',
  serif: 'Georgia, serif',
  mono: 'ui-monospace, monospace',
  display: 'system-ui, sans-serif',
  handwriting: 'cursive',
}

export function findFamily(name: string): FontFamily | undefined {
  return FONT_FAMILIES.find((x) => x.name === name)
}

/** One css2 URL for several families, e.g. for a <link> or @import. */
export function googleFontsUrl(names: string[]): string {
  const families = [...new Set(names)]
    .map(findFamily)
    .filter((x): x is FontFamily => !!x)
    .map((x) => `family=${x.name.replace(/ /g, '+')}:wght@${x.weights}`)
  return families.length ? `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap` : ''
}

export function fontStack(name: string): string {
  const fam = findFamily(name)
  const quoted = /\s/.test(name) ? `'${name}'` : name
  return `${quoted}, ${fam ? FONT_FALLBACK[fam.category] : 'sans-serif'}`
}

export interface FontPair {
  heading: string
  body: string
  note: string
}

export const FONT_PAIRS: FontPair[] = [
  { heading: 'Playfair Display', body: 'Source Sans 3', note: 'Editorial: high-contrast serif over a neutral sans.' },
  { heading: 'Montserrat', body: 'Merriweather', note: 'Geometric headings, a sturdy serif for long reading.' },
  { heading: 'Space Grotesk', body: 'Inter', note: 'Tech product: quirky grotesk with a quiet UI sans.' },
  { heading: 'Fraunces', body: 'Figtree', note: 'Warm and friendly: soft serif with a round sans.' },
  { heading: 'DM Serif Display', body: 'DM Sans', note: 'One family, two voices: designed to pair.' },
  { heading: 'Oswald', body: 'Lato', note: 'Bold and condensed headings, an even body.' },
  { heading: 'Syne', body: 'Manrope', note: 'Expressive display with a crisp geometric body.' },
  { heading: 'EB Garamond', body: 'Lora', note: 'Bookish: classic serifs for essays and literature.' },
  { heading: 'Bebas Neue', body: 'Work Sans', note: 'Posters and landing pages: all-caps display.' },
  { heading: 'IBM Plex Sans', body: 'IBM Plex Mono', note: 'Docs and dev tools: a superfamily with a mono.' },
  { heading: 'Unbounded', body: 'Outfit', note: 'Playful and wide, with a clean modern body.' },
  { heading: 'Newsreader', body: 'Inter', note: 'News and blogs: a reading serif with a UI sans.' },
]

export function pairCss(heading: string, body: string): string {
  const url = googleFontsUrl([heading, body])
  const rules = `h1, h2, h3 {\n  font-family: ${fontStack(heading)};\n}\n\nbody {\n  font-family: ${fontStack(body)};\n}`
  return url ? `@import url('${url}');\n\n${rules}` : rules
}
