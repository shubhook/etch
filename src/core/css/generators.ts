// CSS generators: layered shadows, border radius and blobs, glass /
// neumorphic / neo-brutalist surfaces, buttons, and fluid clamp() values.

import { rng } from '../gen/mock.ts'
import { gamutMapOklch, parseColor, rgbToOklch, toHex, toRgbString, tryParseColor, type Rgba } from '../color/color.ts'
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

// ---- border radius ----

export interface Corners {
  tl: number
  tr: number
  br: number
  bl: number
}

export function radiusCss(c: Corners, unit: 'px' | '%'): string {
  const v = [c.tl, c.tr, c.br, c.bl]
  if (v.every((x) => x === v[0])) return `${v[0]}${unit}`
  if (c.tl === c.br && c.tr === c.bl) return `${c.tl}${unit} ${c.tr}${unit}`
  return v.map((x) => `${x}${unit}`).join(' ')
}

/**
 * An organic blob from eight radii ("fancy border radius"): four horizontal
 * and four vertical percentages, each pair summing to 100 so the curves meet.
 */
export function blobRadius(seed: number, wobble = 30): string {
  const r = rng(seed)
  const v = () => Math.round(50 + (r() * 2 - 1) * wobble)
  const [a, b, c, d] = [v(), v(), v(), v()]
  return `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`
}

// ---- surfaces ----

export interface GlassInput {
  tint: string
  /** Fill opacity 0..100. */
  opacity: number
  blur: number
  saturation: number
  /** Border opacity 0..100. */
  border: number
  radius: number
}

export function glassCss(g: GlassInput): string {
  return [
    `background: ${withAlpha(g.tint, g.opacity / 100)};`,
    `backdrop-filter: blur(${g.blur}px) saturate(${g.saturation}%);`,
    `-webkit-backdrop-filter: blur(${g.blur}px) saturate(${g.saturation}%);`,
    `border: 1px solid ${withAlpha(g.tint, g.border / 100)};`,
    `border-radius: ${g.radius}px;`,
  ].join('\n')
}

export const NEU_SHAPES = ['flat', 'concave', 'convex', 'pressed'] as const
export type NeuShape = (typeof NEU_SHAPES)[number]

export interface NeuInput {
  base: string
  distance: number
  blur: number
  /** 0..100: how far the light and dark shadows move from the base. */
  intensity: number
  shape: NeuShape
  radius: number
}

/** Lighter and darker versions of a color in OKLCH lightness. */
function shift(c: Rgba, dl: number): string {
  const { L, C, h } = rgbToOklch(c)
  return toHex({ ...gamutMapOklch(Math.min(1, Math.max(0, L + dl)), C, h), a: 1 })
}

export function neuCss(n: NeuInput): string {
  const base = tryParseColor(n.base) ?? parseColor('#e0e5ec')
  const amount = n.intensity / 100 / 3
  const light = shift(base, amount)
  const dark = shift(base, -amount)
  const d = n.distance
  const bg =
    n.shape === 'concave'
      ? `linear-gradient(145deg, ${dark}, ${light})`
      : n.shape === 'convex'
        ? `linear-gradient(145deg, ${light}, ${dark})`
        : toHex(base)
  const shadow =
    n.shape === 'pressed'
      ? `inset ${d}px ${d}px ${n.blur}px ${dark},\n    inset -${d}px -${d}px ${n.blur}px ${light}`
      : `${d}px ${d}px ${n.blur}px ${dark},\n    -${d}px -${d}px ${n.blur}px ${light}`
  return [`background: ${bg};`, `border-radius: ${n.radius}px;`, `box-shadow: ${shadow};`].join('\n')
}

export interface BrutalInput {
  fill: string
  ink: string
  border: number
  offset: number
  radius: number
}

export function brutalCss(b: BrutalInput): string {
  return [
    `background: ${b.fill};`,
    `color: ${b.ink};`,
    `border: ${b.border}px solid ${b.ink};`,
    `border-radius: ${b.radius}px;`,
    `box-shadow: ${b.offset}px ${b.offset}px 0 0 ${b.ink};`,
  ].join('\n')
}

// ---- buttons ----

export interface ButtonInput {
  bg: string
  fg: string
  radius: number
  padX: number
  padY: number
  fontSize: number
  weight: number
  border: number
  borderColor: string
  shadow: 'none' | 'soft' | 'raised' | 'hard'
  /** How much darker the hover state is, 0..30 (OKLCH lightness points). */
  hover: number
}

const BUTTON_SHADOW = {
  none: 'none',
  soft: '0 1px 2px rgb(0 0 0 / 0.08), 0 2px 8px rgb(0 0 0 / 0.08)',
  raised: 'inset 0 1px 0 rgb(255 255 255 / 0.15), 0 1px 2px rgb(0 0 0 / 0.2)',
  hard: '3px 3px 0 0 rgb(0 0 0)',
} as const

export function buttonCss(b: ButtonInput): { css: string; hoverBg: string; activeBg: string } {
  const base = tryParseColor(b.bg) ?? parseColor('#2b2b2f')
  const hoverBg = shift(base, -b.hover / 100)
  const activeBg = shift(base, (-b.hover * 1.6) / 100)
  const css = `.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: ${b.padY}px ${b.padX}px;
  font: ${b.weight} ${b.fontSize}px/1.2 system-ui, sans-serif;
  color: ${b.fg};
  background: ${toHex(base)};
  border: ${b.border ? `${b.border}px solid ${b.borderColor}` : 'none'};
  border-radius: ${b.radius}px;
  box-shadow: ${BUTTON_SHADOW[b.shadow]};
  cursor: pointer;
  transition: background-color 150ms ease-out, transform 100ms ease-out;
}

.button:hover {
  background: ${hoverBg};
}

.button:active {
  background: ${activeBg};
  transform: scale(0.97);
}

.button:focus-visible {
  outline: 2px solid ${toHex(base)};
  outline-offset: 2px;
}`
  return { css, hoverBg, activeBg }
}

export const BUTTON_SHADOWS = BUTTON_SHADOW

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
