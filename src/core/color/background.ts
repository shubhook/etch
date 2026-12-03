// CSS backgrounds: gradients (linear, radial, conic, mesh) and repeating
// patterns (dots, grid, stripes, checkers, zigzag, noise). Each builder returns
// the background layers, so the UI can render them and print the CSS.

import { rng } from '../gen/mock.ts'

export interface Background {
  color: string
  image: string
  size?: string
  position?: string
}

/** The declarations for a .css file or a style attribute. */
export function backgroundCss(bg: Background): string {
  const lines = [`background-color: ${bg.color};`, `background-image: ${bg.image};`]
  if (bg.size) lines.push(`background-size: ${bg.size};`)
  if (bg.position) lines.push(`background-position: ${bg.position};`)
  return lines.join('\n')
}

// ---- gradients ----

export const GRADIENT_KINDS = ['linear', 'radial', 'conic', 'mesh'] as const
export type GradientKind = (typeof GRADIENT_KINDS)[number]

export const INTERPOLATIONS = ['srgb', 'oklab', 'oklch'] as const
export type Interpolation = (typeof INTERPOLATIONS)[number]

export interface GradientStop {
  color: string
  /** 0..100 */
  pos: number
}

export interface GradientInput {
  kind: GradientKind
  stops: GradientStop[]
  angle: number
  centerX: number
  centerY: number
  shape: 'circle' | 'ellipse'
  interpolation: Interpolation
  /** Mesh only: blob positions come from this seed. */
  seed: number
}

const stopList = (stops: GradientStop[]) =>
  [...stops]
    .sort((a, b) => a.pos - b.pos)
    .map((s) => `${s.color} ${Math.round(s.pos)}%`)
    .join(', ')

/** Mesh blob positions for a seed: spread out, one per color after the first. */
export function meshPoints(count: number, seed: number): { x: number; y: number }[] {
  const r = rng(seed)
  return Array.from({ length: count }, (_, i) => {
    // Jittered around a circle so blobs don't pile up in one corner.
    const t = (i / count) * Math.PI * 2 + r() * 0.8
    const d = 25 + r() * 25
    return { x: Math.round(50 + Math.cos(t) * d), y: Math.round(50 + Math.sin(t) * d) }
  })
}

export function gradient(g: GradientInput): Background {
  const space = g.interpolation === 'srgb' ? '' : `in ${g.interpolation}`
  const at = `at ${g.centerX}% ${g.centerY}%`
  const stops = stopList(g.stops)
  const first = g.stops[0]?.color ?? '#000'
  switch (g.kind) {
    case 'linear':
      return { color: first, image: `linear-gradient(${[space, `${g.angle}deg`].filter(Boolean).join(' ')}, ${stops})` }
    case 'radial':
      return { color: first, image: `radial-gradient(${[g.shape, at, space].filter(Boolean).join(' ')}, ${stops})` }
    case 'conic':
      return { color: first, image: `conic-gradient(${[`from ${g.angle}deg`, at, space].filter(Boolean).join(' ')}, ${stops})` }
    case 'mesh': {
      // A base color and one soft radial blob per other color.
      const colors = g.stops.map((s) => s.color)
      const points = meshPoints(colors.length - 1, g.seed)
      const layers = colors.slice(1).map((c, i) => `radial-gradient(at ${points[i].x}% ${points[i].y}%, ${c} 0px, transparent 50%)`)
      return { color: first, image: layers.join(',\n    ') || 'none' }
    }
  }
}

// ---- patterns ----

export const PATTERN_KINDS = ['dots', 'grid', 'lines', 'diagonal', 'checker', 'zigzag', 'noise'] as const
export type PatternKind = (typeof PATTERN_KINDS)[number]

export interface PatternInput {
  kind: PatternKind
  fg: string
  bg: string
  /** Tile size in px. */
  size: number
  /** Dot radius or line width in px. */
  thickness: number
  /** Noise only: 0..100. */
  opacity: number
  /** Noise only: grain size, 1 (fine) to 10 (coarse). */
  grain: number
}

/** An SVG turbulence tile as a data URI, for grain and paper textures. */
export function noiseSvg(size: number, opacity: number, grain: number): string {
  const freq = (1.2 - grain * 0.1).toFixed(2)
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='${(opacity / 100).toFixed(2)}'/></svg>`
}

const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}")`

export function pattern(p: PatternInput): Background {
  const { fg, bg, size: s, thickness: t } = p
  switch (p.kind) {
    case 'dots':
      return { color: bg, image: `radial-gradient(circle, ${fg} ${t}px, transparent ${t + 0.5}px)`, size: `${s}px ${s}px` }
    case 'grid':
      return {
        color: bg,
        image: `linear-gradient(to right, ${fg} ${t}px, transparent ${t}px), linear-gradient(to bottom, ${fg} ${t}px, transparent ${t}px)`,
        size: `${s}px ${s}px`,
      }
    case 'lines':
      return { color: bg, image: `repeating-linear-gradient(0deg, ${fg} 0 ${t}px, transparent ${t}px ${s}px)` }
    case 'diagonal':
      return { color: bg, image: `repeating-linear-gradient(45deg, ${fg} 0 ${t}px, transparent ${t}px ${s}px)` }
    case 'checker':
      return { color: bg, image: `repeating-conic-gradient(${fg} 0% 25%, transparent 0% 50%)`, size: `${s}px ${s}px` }
    case 'zigzag': {
      const h = s / 2
      return {
        color: bg,
        image: [135, 225, 315, 45].map((a) => `linear-gradient(${a}deg, ${fg} 25%, transparent 25%)`).join(', '),
        size: `${s}px ${s}px`,
        position: `-${h}px 0, -${h}px 0, 0 0, 0 0`,
      }
    }
    case 'noise':
      return { color: bg, image: svgUri(noiseSvg(Math.max(64, s * 4), p.opacity, p.grain)) }
  }
}
