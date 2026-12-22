// CSS generators: layered shadows, border radius and blobs, glass /
// neumorphic / neo-brutalist surfaces, buttons, and fluid clamp() values.

import { parseColor, toRgbString, tryParseColor } from '../color/color.ts'
import { fluidClamp } from '../design/typescale.ts'

const r2 = (n: number) => Math.round(n * 100) / 100

/** A color with its alpha replaced (0..1), as rgb(). */
export function withAlpha(color: string, alpha: number): string {
  const c = tryParseColor(color) ?? parseColor('#000')
  return toRgbString({ ...c, a: Math.min(1, Math.max(0, alpha)) })
}

// ---- shadows ----

export interface ShadowLayer {
  x: number
  y: number
  blur: number
  /** Box shadows only. */
  spread: number
  color: string
  /** 0..100 */
  opacity: number
  inset: boolean
}

export function boxShadowCss(layers: ShadowLayer[]): string {
  if (!layers.length) return 'none'
  return layers.map((l) => `${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${withAlpha(l.color, l.opacity / 100)}`).join(',\n    ')
}

export function textShadowCss(layers: ShadowLayer[]): string {
  if (!layers.length) return 'none'
  return layers.map((l) => `${l.x}px ${l.y}px ${l.blur}px ${withAlpha(l.color, l.opacity / 100)}`).join(',\n    ')
}

/**
 * A soft, realistic shadow built from several layers whose offset and blur
 * double each step, so the edge fades gradually instead of as one gray blur.
 */
export function smoothShadow(steps: number, distance: number, opacity: number, color = '#000000'): ShadowLayer[] {
  return Array.from({ length: steps }, (_, i) => {
    const f = 2 ** i / 2 ** (steps - 1)
    return { x: 0, y: r2(distance * f), blur: r2(distance * 2 * f), spread: 0, color, opacity: r2(opacity / steps + 2), inset: false }
  })
}

// ---- clamp ----

export interface ClampInput {
  minSize: number
  maxSize: number
  minViewport: number
  maxViewport: number
  root: number
}

export function clampCss(c: ClampInput): string {
  return fluidClamp(c.minSize, c.maxSize, c.minViewport, c.maxViewport, c.root)
}

/** The size the clamp() gives at a viewport width. */
export function clampAt(c: ClampInput, viewport: number): number {
  if (c.maxViewport <= c.minViewport) return c.minSize
  const t = (viewport - c.minViewport) / (c.maxViewport - c.minViewport)
  const v = c.minSize + (c.maxSize - c.minSize) * t
  return Math.min(Math.max(v, Math.min(c.minSize, c.maxSize)), Math.max(c.minSize, c.maxSize))
}
