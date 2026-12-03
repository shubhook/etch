// Palettes: harmonies, a 50–950 shade scale, image color extraction, and tokens.

import { rng } from '../gen/mock.ts'
import { gamutMapOklch, rgbToOklab, rgbToOklch, toHex, type Rgba } from './color.ts'

export const HARMONIES = ['complementary', 'analogous', 'triadic', 'split', 'tetradic', 'monochrome'] as const
export type Harmony = (typeof HARMONIES)[number]

export const HARMONY_INFO: Record<Harmony, { name: string; offsets: number[] }> = {
  complementary: { name: 'Complementary', offsets: [0, 180] },
  analogous: { name: 'Analogous', offsets: [-30, 0, 30] },
  triadic: { name: 'Triadic', offsets: [0, 120, 240] },
  split: { name: 'Split complementary', offsets: [0, 150, 210] },
  tetradic: { name: 'Tetradic', offsets: [0, 90, 180, 270] },
  monochrome: { name: 'Monochrome', offsets: [0, 0, 0, 0, 0] },
}

/** Harmony colors, rotating hue in OKLCH so lightness stays even. */
export function harmony(base: Rgba, kind: Harmony): Rgba[] {
  const { L, C, h } = rgbToOklch(base)
  if (kind === 'monochrome') {
    return [0.3, 0.45, L, 0.75, 0.9].map((l) => ({ ...gamutMapOklch(l, C, h), a: 1 }))
  }
  return HARMONY_INFO[kind].offsets.map((o) => ({ ...gamutMapOklch(L, C, h + o), a: 1 }))
}

export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
// Target OKLCH lightness per step, close to Tailwind's v4 palette.
const SHADE_L = [0.97, 0.936, 0.885, 0.808, 0.711, 0.637, 0.555, 0.479, 0.404, 0.346, 0.26]
// Chroma tapers toward white and black.
const SHADE_C = [0.12, 0.25, 0.45, 0.7, 0.9, 1, 0.95, 0.85, 0.72, 0.6, 0.45]

export function shadeScale(base: Rgba): { step: number; color: Rgba }[] {
  const { C, h } = rgbToOklch(base)
  // Scale so the 500 step carries the base color's chroma.
  return SHADE_STEPS.map((step, i) => ({ step, color: { ...gamutMapOklch(SHADE_L[i], C * SHADE_C[i], h), a: 1 } }))
}

/** The scale step closest to the base color in lightness. */
export function nearestShade(base: Rgba): number {
  const { L } = rgbToOklch(base)
  let best = 0
  SHADE_L.forEach((l, i) => {
    if (Math.abs(l - L) < Math.abs(SHADE_L[best] - L)) best = i
  })
  return SHADE_STEPS[best]
}

export const PALETTE_FORMATS = ['css', 'tailwind', 'scss', 'json'] as const
export type PaletteFormat = (typeof PALETTE_FORMATS)[number]

export function paletteTokens(entries: { name: string; color: Rgba }[], format: PaletteFormat): string {
  const hex = (c: Rgba) => toHex(c)
  switch (format) {
    case 'css':
      return `:root {\n${entries.map((e) => `  --${e.name}: ${hex(e.color)};`).join('\n')}\n}`
    case 'tailwind':
      return `@theme {\n${entries.map((e) => `  --color-${e.name}: ${hex(e.color)};`).join('\n')}\n}`
    case 'scss':
      return entries.map((e) => `$${e.name}: ${hex(e.color)};`).join('\n')
    case 'json':
      return JSON.stringify(Object.fromEntries(entries.map((e) => [e.name, hex(e.color)])), null, 2)
  }
}

/**
 * The main colors of an image: k-means in OKLab on a sample of its pixels.
 * Seeded, so the same image gives the same palette. Returns colors with the
 * share of pixels each one covers, largest first.
 */
export function extractPalette(pixels: Uint8ClampedArray, k: number, { maxSamples = 6000, seed = 1 } = {}): { color: Rgba; share: number }[] {
  const total = pixels.length / 4
  const stride = Math.max(1, Math.floor(total / maxSamples))
  const points: [number, number, number][] = []
  for (let i = 0; i < total; i += stride) {
    if (pixels[i * 4 + 3] < 128) continue
    const { L, a, b } = rgbToOklab({ r: pixels[i * 4] / 255, g: pixels[i * 4 + 1] / 255, b: pixels[i * 4 + 2] / 255 })
    points.push([L, a, b])
  }
  if (!points.length) return []
  k = Math.min(k, points.length)
  const rand = rng(seed)
  const dist = (p: number[], q: number[]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2

  // k-means++ start: spread the first centers apart.
  const centers: number[][] = [points[Math.floor(rand() * points.length)]]
  while (centers.length < k) {
    const d = points.map((p) => Math.min(...centers.map((c) => dist(p, c))))
    const sum = d.reduce((x, y) => x + y, 0)
    let pick = rand() * sum
    let idx = 0
    while (idx < d.length - 1 && (pick -= d[idx]) > 0) idx++
    centers.push(points[idx])
  }

  const assign = new Array<number>(points.length).fill(0)
  for (let iter = 0; iter < 16; iter++) {
    let moved = false
    points.forEach((p, i) => {
      let best = 0
      for (let c = 1; c < k; c++) if (dist(p, centers[c]) < dist(p, centers[best])) best = c
      if (assign[i] !== best) {
        assign[i] = best
        moved = true
      }
    })
    const sums = centers.map(() => [0, 0, 0, 0])
    points.forEach((p, i) => {
      const s = sums[assign[i]]
      s[0] += p[0]
      s[1] += p[1]
      s[2] += p[2]
      s[3]++
    })
    sums.forEach((s, c) => {
      if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
    if (!moved && iter > 0) break
  }

  const counts = centers.map((_, c) => assign.filter((a) => a === c).length)
  return centers
    .map((c, i) => {
      const C = Math.sqrt(c[1] ** 2 + c[2] ** 2)
      const h = (Math.atan2(c[2], c[1]) * 180) / Math.PI
      return { color: { ...gamutMapOklch(c[0], C, h), a: 1 }, share: counts[i] / points.length }
    })
    .filter((x) => x.share > 0)
    .sort((a, b) => b.share - a.share)
}
