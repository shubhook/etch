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
