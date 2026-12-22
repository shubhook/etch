import { rng } from './rng.ts'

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
