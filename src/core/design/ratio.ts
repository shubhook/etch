// Aspect ratios, the golden ratio, and print size at a given DPI.

export const PHI = (1 + Math.sqrt(5)) / 2

function gcd(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

export const COMMON_RATIOS = [
  { w: 1, h: 1, name: 'Square' },
  { w: 4, h: 5, name: 'Portrait post' },
  { w: 2, h: 3, name: 'Photo portrait' },
  { w: 3, h: 4, name: 'iPad, old TV' },
  { w: 4, h: 3, name: 'Classic screen' },
  { w: 3, h: 2, name: '35mm photo' },
  { w: 16, h: 10, name: 'Laptop screen' },
  { w: 16, h: 9, name: 'HD video' },
  { w: 1.91, h: 1, name: 'Open Graph image' },
  { w: 2, h: 1, name: 'Univisium' },
  { w: 21, h: 9, name: 'Ultrawide' },
  { w: 9, h: 16, name: 'Stories, Reels' },
] as const

/** 1920×1080 → "16:9". Integer sizes only; others give the decimal ratio. */
export function reduceRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—'
  if (Number.isInteger(width) && Number.isInteger(height)) {
    const g = gcd(width, height)
    return `${width / g}:${height / g}`
  }
  return `${Math.round((width / height) * 1000) / 1000}:1`
}

/** The closest named ratio and how far off it is (as a fraction). */
export function nearestRatio(width: number, height: number) {
  const r = width / height
  let best: (typeof COMMON_RATIOS)[number] = COMMON_RATIOS[0]
  let diff = Infinity
  for (const c of COMMON_RATIOS) {
    const d = Math.abs(c.w / c.h - r) / r
    if (d < diff) {
      best = c
      diff = d
    }
  }
  return { ...best, off: diff }
}

/** The other side for a new width (or height) at the same ratio. */
export function resize(width: number, height: number, newSize: number, side: 'width' | 'height'): number {
  return side === 'width' ? (newSize * height) / width : (newSize * width) / height
}

/** Larger and smaller neighbours of `value` by powers of φ. */
export function goldenSequence(value: number, steps = 4): { power: number; value: number }[] {
  const out = []
  for (let p = steps; p >= -steps; p--) out.push({ power: p, value: value * PHI ** p })
  return out
}

// ---- print ----

export const PAPER_SIZES = [
  { id: 'a5', name: 'A5', w: 148, h: 210 },
  { id: 'a4', name: 'A4', w: 210, h: 297 },
  { id: 'a3', name: 'A3', w: 297, h: 420 },
  { id: 'a2', name: 'A2', w: 420, h: 594 },
  { id: 'letter', name: 'US Letter', w: 215.9, h: 279.4 },
  { id: 'legal', name: 'US Legal', w: 215.9, h: 355.6 },
  { id: 'tabloid', name: 'Tabloid', w: 279.4, h: 431.8 },
  { id: '4x6', name: '4 × 6 in photo', w: 101.6, h: 152.4 },
  { id: '5x7', name: '5 × 7 in photo', w: 127, h: 177.8 },
  { id: '8x10', name: '8 × 10 in photo', w: 203.2, h: 254 },
  { id: 'card', name: 'Business card (US)', w: 88.9, h: 50.8 },
  { id: 'poster', name: '18 × 24 in poster', w: 457.2, h: 609.6 },
] as const

export const MM_PER_INCH = 25.4

/** Pixels needed to print `mm` at `dpi`. */
export function pxForMm(mm: number, dpi: number): number {
  return Math.round((mm / MM_PER_INCH) * dpi)
}

/** Printed size in mm of `px` pixels at `dpi`. */
export function mmForPx(px: number, dpi: number): number {
  return (px / dpi) * MM_PER_INCH
}

/** The DPI an image gets when stretched to fill a paper size (either orientation, best fit). */
export function effectiveDpi(pxW: number, pxH: number, mmW: number, mmH: number): number {
  const portrait = Math.min(pxW / (mmW / MM_PER_INCH), pxH / (mmH / MM_PER_INCH))
  const landscape = Math.min(pxW / (mmH / MM_PER_INCH), pxH / (mmW / MM_PER_INCH))
  return Math.max(portrait, landscape)
}

/** Rough print quality for a DPI. */
export function printQuality(dpi: number): 'Excellent' | 'Good' | 'Fair' | 'Low' {
  return dpi >= 300 ? 'Excellent' : dpi >= 200 ? 'Good' : dpi >= 150 ? 'Fair' : 'Low'
}
