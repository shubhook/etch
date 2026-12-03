// Color parsing, conversion (sRGB, HSL, HSV, HWB, OKLab, OKLCH, CMYK), WCAG
// and APCA contrast, gamut mapping and color-vision simulation. Pure functions.

/** sRGB, each channel 0..1, plus alpha 0..1. */
export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const round = (n: number, d = 0) => Math.round(n * 10 ** d) / 10 ** d

// ---- named colors (CSS Color 4) ----

const NAMED: Record<string, string> = {
  aliceblue: 'f0f8ff', antiquewhite: 'faebd7', aqua: '00ffff', aquamarine: '7fffd4', azure: 'f0ffff', beige: 'f5f5dc', bisque: 'ffe4c4', black: '000000',
  blanchedalmond: 'ffebcd', blue: '0000ff', blueviolet: '8a2be2', brown: 'a52a2a', burlywood: 'deb887', cadetblue: '5f9ea0', chartreuse: '7fff00',
  chocolate: 'd2691e', coral: 'ff7f50', cornflowerblue: '6495ed', cornsilk: 'fff8dc', crimson: 'dc143c', cyan: '00ffff', darkblue: '00008b',
  darkcyan: '008b8b', darkgoldenrod: 'b8860b', darkgray: 'a9a9a9', darkgreen: '006400', darkgrey: 'a9a9a9', darkkhaki: 'bdb76b', darkmagenta: '8b008b',
  darkolivegreen: '556b2f', darkorange: 'ff8c00', darkorchid: '9932cc', darkred: '8b0000', darksalmon: 'e9967a', darkseagreen: '8fbc8f',
  darkslateblue: '483d8b', darkslategray: '2f4f4f', darkslategrey: '2f4f4f', darkturquoise: '00ced1', darkviolet: '9400d3', deeppink: 'ff1493',
  deepskyblue: '00bfff', dimgray: '696969', dimgrey: '696969', dodgerblue: '1e90ff', firebrick: 'b22222', floralwhite: 'fffaf0', forestgreen: '228b22',
  fuchsia: 'ff00ff', gainsboro: 'dcdcdc', ghostwhite: 'f8f8ff', gold: 'ffd700', goldenrod: 'daa520', gray: '808080', green: '008000',
  greenyellow: 'adff2f', grey: '808080', honeydew: 'f0fff0', hotpink: 'ff69b4', indianred: 'cd5c5c', indigo: '4b0082', ivory: 'fffff0', khaki: 'f0e68c',
  lavender: 'e6e6fa', lavenderblush: 'fff0f5', lawngreen: '7cfc00', lemonchiffon: 'fffacd', lightblue: 'add8e6', lightcoral: 'f08080', lightcyan: 'e0ffff',
  lightgoldenrodyellow: 'fafad2', lightgray: 'd3d3d3', lightgreen: '90ee90', lightgrey: 'd3d3d3', lightpink: 'ffb6c1', lightsalmon: 'ffa07a',
  lightseagreen: '20b2aa', lightskyblue: '87cefa', lightslategray: '778899', lightslategrey: '778899', lightsteelblue: 'b0c4de', lightyellow: 'ffffe0',
  lime: '00ff00', limegreen: '32cd32', linen: 'faf0e6', magenta: 'ff00ff', maroon: '800000', mediumaquamarine: '66cdaa', mediumblue: '0000cd',
  mediumorchid: 'ba55d3', mediumpurple: '9370db', mediumseagreen: '3cb371', mediumslateblue: '7b68ee', mediumspringgreen: '00fa9a',
  mediumturquoise: '48d1cc', mediumvioletred: 'c71585', midnightblue: '191970', mintcream: 'f5fffa', mistyrose: 'ffe4e1', moccasin: 'ffe4b5',
  navajowhite: 'ffdead', navy: '000080', oldlace: 'fdf5e6', olive: '808000', olivedrab: '6b8e23', orange: 'ffa500', orangered: 'ff4500', orchid: 'da70d6',
  palegoldenrod: 'eee8aa', palegreen: '98fb98', paleturquoise: 'afeeee', palevioletred: 'db7093', papayawhip: 'ffefd5', peachpuff: 'ffdab9',
  peru: 'cd853f', pink: 'ffc0cb', plum: 'dda0dd', powderblue: 'b0e0e6', purple: '800080', rebeccapurple: '663399', red: 'ff0000', rosybrown: 'bc8f8f',
  royalblue: '4169e1', saddlebrown: '8b4513', salmon: 'fa8072', sandybrown: 'f4a460', seagreen: '2e8b57', seashell: 'fff5ee', sienna: 'a0522d',
  silver: 'c0c0c0', skyblue: '87ceeb', slateblue: '6a5acd', slategray: '708090', slategrey: '708090', snow: 'fffafa', springgreen: '00ff7f',
  steelblue: '4682b4', tan: 'd2b48c', teal: '008080', thistle: 'd8bfd8', tomato: 'ff6347', turquoise: '40e0d0', violet: 'ee82ee', wheat: 'f5deb3',
  white: 'ffffff', whitesmoke: 'f5f5f5', yellow: 'ffff00', yellowgreen: '9acd32',
}

/** The CSS name of an exact color, if it has one. */
export function colorName(c: Rgba): string | null {
  if (c.a < 1) return null
  const hex = toHex({ ...c, a: 1 }).slice(1)
  return Object.keys(NAMED).find((k) => NAMED[k] === hex && !k.includes('grey')) ?? null
}

// ---- parsing ----

function num(token: string, scale: number): number {
  const t = token.trim()
  if (t.endsWith('%')) return (parseFloat(t) / 100) * scale
  const n = parseFloat(t)
  if (!Number.isFinite(n)) throw new Error(`"${t}" is not a number.`)
  return n
}

function hue(token: string): number {
  const t = token.trim()
  const n = parseFloat(t)
  if (!Number.isFinite(n)) throw new Error(`"${t}" is not a hue.`)
  if (t.endsWith('turn')) return n * 360
  if (t.endsWith('rad')) return (n * 180) / Math.PI
  if (t.endsWith('grad')) return n * 0.9
  return n
}

/** Splits "a b c / d" or "a, b, c, d" into [a, b, c, d?]. */
function args(inner: string): string[] {
  const [main, alpha] = inner.split('/')
  const parts = main.includes(',') ? main.split(',') : main.trim().split(/\s+/)
  const all = parts.map((p) => p.trim()).filter(Boolean)
  if (alpha !== undefined) all.push(alpha.trim())
  return all
}

/** Parses hex, rgb(), hsl(), hwb(), oklab(), oklch() and named colors. */
export function parseColor(text: string): Rgba {
  const s = text.trim().toLowerCase()
  if (!s) throw new Error('Enter a color, like #3b82f6 or rgb(59 130 246).')
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const named = NAMED[s]
  if (named) return parseColor(`#${named}`)

  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)
  if (hex) {
    let h = hex[1]
    if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 }
  }

  const fn = /^([a-z]+)\((.*)\)$/.exec(s)
  if (!fn) throw new Error(`Couldn't read "${text.trim()}" as a color.`)
  const [, name, inner] = fn
  const a = args(inner)
  if (a.length < 3) throw new Error(`${name}() needs three values.`)
  const alpha = a[3] !== undefined ? clamp01(num(a[3], 1)) : 1
  switch (name) {
    case 'rgb':
    case 'rgba':
      return { r: clamp01(num(a[0], 255) / 255), g: clamp01(num(a[1], 255) / 255), b: clamp01(num(a[2], 255) / 255), a: alpha }
    case 'hsl':
    case 'hsla':
      return { ...hslToRgb(hue(a[0]), clamp01(num(a[1], 100) / 100), clamp01(num(a[2], 100) / 100)), a: alpha }
    case 'hwb':
      return { ...hwbToRgb(hue(a[0]), clamp01(num(a[1], 100) / 100), clamp01(num(a[2], 100) / 100)), a: alpha }
    case 'oklab':
      return { ...gamutClip(oklabToRgb(num(a[0], 1), num(a[1], 0.4), num(a[2], 0.4))), a: alpha }
    case 'oklch':
      return { ...gamutMapOklch(num(a[0], 1), num(a[1], 0.4), hue(a[2])), a: alpha }
    default:
      throw new Error(`${name}() isn't supported. Try hex, rgb, hsl, hwb, oklab or oklch.`)
  }
}

export function tryParseColor(text: string): Rgba | null {
  try {
    return parseColor(text)
  } catch {
    return null
  }
}

// ---- sRGB-based spaces ----

export function hslToRgb(h: number, s: number, l: number): Omit<Rgba, 'a'> {
  h = ((h % 360) + 360) % 360
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return { r: f(0), g: f(8), b: f(4) }
}

export function rgbToHsl({ r, g, b }: Rgba): { h: number; s: number; l: number } {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

export function rgbToHsv({ r, g, b }: Rgba): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  const { h } = rgbToHsl({ r, g, b, a: 1 })
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

export function hsvToRgb(h: number, s: number, v: number): Omit<Rgba, 'a'> {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return { r: f(5), g: f(3), b: f(1) }
}

export function hwbToRgb(h: number, w: number, bl: number): Omit<Rgba, 'a'> {
  if (w + bl >= 1) {
    const gray = w / (w + bl)
    return { r: gray, g: gray, b: gray }
  }
  const { r, g, b } = hslToRgb(h, 1, 0.5)
  const f = (c: number) => c * (1 - w - bl) + w
  return { r: f(r), g: f(g), b: f(b) }
}

// ---- OKLab / OKLCH (Björn Ottosson) ----

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function rgbToOklab({ r, g, b }: Omit<Rgba, 'a'>): { L: number; a: number; b: number } {
  const lr = toLinear(r)
  const lg = toLinear(g)
  const lb = toLinear(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

/** May return channels outside 0..1 for colors outside sRGB. */
export function oklabToRgb(L: number, a: number, b: number): Omit<Rgba, 'a'> {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  }
}

export function rgbToOklch(c: Rgba): { L: number; C: number; h: number } {
  const { L, a, b } = rgbToOklab(c)
  const C = Math.sqrt(a * a + b * b)
  const h = C < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  return { L, C, h }
}

const inGamut = ({ r, g, b }: Omit<Rgba, 'a'>) => [r, g, b].every((c) => c >= -1e-4 && c <= 1 + 1e-4)
const gamutClip = ({ r, g, b }: Omit<Rgba, 'a'>) => ({ r: clamp01(r), g: clamp01(g), b: clamp01(b) })

/** OKLCH → sRGB, lowering chroma (keeping lightness and hue) until it fits. */
export function gamutMapOklch(L: number, C: number, h: number): Omit<Rgba, 'a'> {
  const at = (c: number) => oklabToRgb(L, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180))
  L = clamp01(L)
  if (inGamut(at(C))) return gamutClip(at(C))
  let lo = 0
  let hi = C
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (inGamut(at(mid))) lo = mid
    else hi = mid
  }
  return gamutClip(at(lo))
}

// ---- formatting ----

const byte = (c: number) => Math.round(clamp01(c) * 255)

export function toHex(c: Rgba): string {
  const h = (n: number) => byte(n).toString(16).padStart(2, '0')
  return `#${h(c.r)}${h(c.g)}${h(c.b)}${c.a < 1 ? h(c.a) : ''}`
}

const alphaPart = (a: number) => (a < 1 ? ` / ${round(a * 100)}%` : '')

export function toRgbString(c: Rgba): string {
  return `rgb(${byte(c.r)} ${byte(c.g)} ${byte(c.b)}${alphaPart(c.a)})`
}

export function toHslString(c: Rgba): string {
  const { h, s, l } = rgbToHsl(c)
  return `hsl(${round(h)} ${round(s * 100)}% ${round(l * 100)}%${alphaPart(c.a)})`
}

export function toHwbString(c: Rgba): string {
  const { h } = rgbToHsl(c)
  const w = Math.min(c.r, c.g, c.b)
  const bl = 1 - Math.max(c.r, c.g, c.b)
  return `hwb(${round(h)} ${round(w * 100)}% ${round(bl * 100)}%${alphaPart(c.a)})`
}

export function toOklchString(c: Rgba): string {
  const { L, C, h } = rgbToOklch(c)
  return `oklch(${round(L * 100, 1)}% ${round(C, 3)} ${round(h, 1)}${alphaPart(c.a)})`
}

export function toOklabString(c: Rgba): string {
  const { L, a, b } = rgbToOklab(c)
  return `oklab(${round(L * 100, 1)}% ${round(a, 3)} ${round(b, 3)}${alphaPart(c.a)})`
}

/** Naive CMYK (no ICC profile): fine for a rough idea, not for print proofs. */
export function toCmykString({ r, g, b }: Rgba): string {
  const k = 1 - Math.max(r, g, b)
  if (k >= 1) return 'cmyk(0% 0% 0% 100%)'
  const f = (c: number) => round(((1 - c - k) / (1 - k)) * 100)
  return `cmyk(${f(r)}% ${f(g)}% ${f(b)}% ${round(k * 100)}%)`
}

export const COLOR_FORMATS = ['hex', 'rgb', 'hsl', 'hwb', 'oklch', 'oklab'] as const
export type ColorFormat = (typeof COLOR_FORMATS)[number]

export function formatColor(c: Rgba, format: ColorFormat): string {
  switch (format) {
    case 'hex':
      return toHex(c)
    case 'rgb':
      return toRgbString(c)
    case 'hsl':
      return toHslString(c)
    case 'hwb':
      return toHwbString(c)
    case 'oklch':
      return toOklchString(c)
    case 'oklab':
      return toOklabString(c)
  }
}

// ---- contrast ----

export function relativeLuminance({ r, g, b }: Omit<Rgba, 'a'>): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/** A translucent color drawn over an opaque background. */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 }
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const f = relativeLuminance(composite(fg, bg))
  const b = relativeLuminance(bg)
  return (Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)
}

export interface WcagGrades {
  aaNormal: boolean
  aaLarge: boolean
  aaaNormal: boolean
  aaaLarge: boolean
  /** Non-text contrast (icons, borders, focus rings): 3:1. */
  ui: boolean
}

export function wcagGrades(ratio: number): WcagGrades {
  return { aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5, ui: ratio >= 3 }
}

/** APCA lightness contrast (Lc), the WCAG 3 draft method. Positive = dark text on light. */
export function apcaContrast(text: Rgba, background: Rgba): number {
  const y = ({ r, g, b }: Omit<Rgba, 'a'>) => {
    const Y = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4
    return Y > 0.022 ? Y : Y + (0.022 - Y) ** 1.414
  }
  const t = y(composite(text, background))
  const bg = y(background)
  if (Math.abs(bg - t) < 0.0005) return 0
  if (bg > t) {
    const s = (bg ** 0.56 - t ** 0.57) * 1.14
    return s < 0.1 ? 0 : (s - 0.027) * 100
  }
  const s = (bg ** 0.65 - t ** 0.62) * 1.14
  return s > -0.1 ? 0 : (s + 0.027) * 100
}

/**
 * The nearest color to `fg` (same hue and chroma in OKLCH, new lightness)
 * that reaches `target` contrast on `bg`, or null if none does.
 */
export function fixContrast(fg: Rgba, bg: Rgba, target: number): Rgba | null {
  if (contrastRatio(fg, bg) >= target) return fg
  const { L, C, h } = rgbToOklch(fg)
  const make = (l: number) => ({ ...gamutMapOklch(l, C, h), a: 1 })
  let best: Rgba | null = null
  let bestDist = Infinity
  // Search darker and lighter; keep the passing color closest in lightness.
  for (const dir of [-1, 1]) {
    const end = dir < 0 ? 0 : 1
    if (contrastRatio(make(end), bg) < target) continue
    let lo = L
    let hi = end
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2
      if (contrastRatio(make(mid), bg) >= target) hi = mid
      else lo = mid
    }
    const d = Math.abs(hi - L)
    if (d < bestDist) {
      bestDist = d
      best = make(hi)
    }
  }
  return best
}

// ---- color vision ----

export const VISION_TYPES = ['normal', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const
export type VisionType = (typeof VISION_TYPES)[number]

export const VISION_INFO: Record<VisionType, { name: string; note: string }> = {
  normal: { name: 'Typical vision', note: '' },
  protanopia: { name: 'Protanopia', note: 'No red cones, about 1% of men' },
  deuteranopia: { name: 'Deuteranopia', note: 'No green cones, about 1% of men' },
  tritanopia: { name: 'Tritanopia', note: 'No blue cones, rare' },
  achromatopsia: { name: 'Achromatopsia', note: 'No color, very rare' },
}

/** Machado, Oliveira & Fernandes (2009), severity 1, applied in linear RGB. */
export const VISION_MATRICES: Record<Exclude<VisionType, 'normal' | 'achromatopsia'>, number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}

export function simulateVision(c: Rgba, type: VisionType): Rgba {
  if (type === 'normal') return c
  const r = toLinear(c.r)
  const g = toLinear(c.g)
  const b = toLinear(c.b)
  if (type === 'achromatopsia') {
    const y = fromLinear(0.2126 * r + 0.7152 * g + 0.0722 * b)
    return { r: y, g: y, b: y, a: c.a }
  }
  const m = VISION_MATRICES[type]
  return {
    r: clamp01(fromLinear(clamp01(m[0] * r + m[1] * g + m[2] * b))),
    g: clamp01(fromLinear(clamp01(m[3] * r + m[4] * g + m[5] * b))),
    b: clamp01(fromLinear(clamp01(m[6] * r + m[7] * g + m[8] * b))),
    a: c.a,
  }
}

/**
 * An SVG feColorMatrix for the simulation. It runs in linearRGB (the SVG
 * filter default), which matches how the matrices were derived.
 */
export function visionFilterMatrix(type: VisionType): string | null {
  if (type === 'normal') return null
  const m = type === 'achromatopsia' ? [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722] : VISION_MATRICES[type]
  return `${m.slice(0, 3).join(' ')} 0 0 ${m.slice(3, 6).join(' ')} 0 0 ${m.slice(6, 9).join(' ')} 0 0 0 0 0 1 0`
}

// ---- safety ----

/** One hex, name or single color function: nothing that could add a url() or another layer. */
const SAFE_COLOR = /^\s*(#[0-9a-f]{3,8}|[a-z]+|[a-z]+\([^();,:]*(,[^();,:]*){0,3}\))\s*$/i

/**
 * True for a color string that is safe to drop into CSS as-is. Colors from
 * links end up in style attributes, so anything else is rejected.
 */
export function isSafeColor(text: string): boolean {
  return text.length <= 64 && SAFE_COLOR.test(text) && !/url/i.test(text) && tryParseColor(text) !== null
}

export function safeColor(text: string, fallback: string): string {
  return isSafeColor(text) ? text.trim() : fallback
}

/** Applies the color-vision simulation to RGBA pixels in place (lookup tables keep it fast). */
export function simulateImageData(data: Uint8ClampedArray, type: VisionType): void {
  if (type === 'normal') return
  const lin = Float64Array.from({ length: 256 }, (_, i) => toLinear(i / 255))
  const SIZE = 4096
  const gamma = Uint8ClampedArray.from({ length: SIZE + 1 }, (_, i) => Math.round(fromLinear(i / SIZE) * 255))
  const enc = (v: number) => gamma[Math.round(clamp01(v) * SIZE)]
  const m = type === 'achromatopsia' ? [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722] : VISION_MATRICES[type]
  for (let i = 0; i < data.length; i += 4) {
    const r = lin[data[i]]
    const g = lin[data[i + 1]]
    const b = lin[data[i + 2]]
    data[i] = enc(m[0] * r + m[1] * g + m[2] * b)
    data[i + 1] = enc(m[3] * r + m[4] * g + m[5] * b)
    data[i + 2] = enc(m[6] * r + m[7] * g + m[8] * b)
  }
}
