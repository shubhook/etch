// Icon and placeholder images as SVG strings, built the same way as the badge
// (core/badge.ts): a string template, no DOM or canvas. The UI rasterizes them
// with svgToPngBlob from core/export.ts, the same path badge PNGs take.

import type { ICON_FONTS, ICON_SHAPES } from '../types.ts'
import { fmt, nestedSvg, type ParsedSvg } from './svg.ts'
import { escapeXml } from './xml.ts'

export type IconFont = (typeof ICON_FONTS)[number]
export type IconShape = (typeof ICON_SHAPES)[number]

/**
 * System font stacks only: an SVG drawn as an image can't load web fonts, so
 * these are the fonts that show up the same in the preview and the PNG.
 */
export const FONT_STACKS: Record<IconFont, string> = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', system-ui, sans-serif",
}

/** Corner radius of the "rounded" shape, as a share of the icon size (iOS-like). */
const ROUNDED = 0.225

/** What goes in the middle of the icon. */
export type IconContent =
  | { kind: 'text'; text: string; font: IconFont; weight: number; color: string; /** % of the icon */ size: number }
  | { kind: 'svg'; svg: ParsedSvg }
  /** A raster image as a data: URI, with its pixel size for the aspect ratio. */
  | { kind: 'image'; href: string; width: number; height: number }

export interface IconOptions {
  /** Output width and height in px. The drawing itself is vector and scales. */
  size: number
  shape: IconShape
  bg: string
  /**
   * Share of the icon the content box takes (0-1), centered. Text ignores it
   * and uses its own size, scaled by `contentScale`.
   */
  box: number
  /** Extra scale for everything inside, e.g. to fit a platform's safe zone. Default 1. */
  contentScale?: number
}

/** One square icon. The same function draws every favicon and app icon size. */
export function iconSvg(content: IconContent, o: IconOptions): string {
  const s = o.size
  const scale = o.contentScale ?? 1
  const parts: string[] = []
  const fill = escapeXml(o.bg)
  if (o.shape === 'square') parts.push(`<rect width="${s}" height="${s}" fill="${fill}"/>`)
  if (o.shape === 'rounded') parts.push(`<rect width="${s}" height="${s}" rx="${fmt(s * ROUNDED)}" fill="${fill}"/>`)
  if (o.shape === 'circle') parts.push(`<circle cx="${fmt(s / 2)}" cy="${fmt(s / 2)}" r="${fmt(s / 2)}" fill="${fill}"/>`)

  if (content.kind === 'text') {
    const fontSize = (s * content.size * scale) / 100
    // Baseline 0.35em below the middle puts capitals and emoji near the optical center.
    parts.push(
      `<text x="${fmt(s / 2)}" y="${fmt(s / 2 + fontSize * 0.35)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS[content.font])}" font-weight="${content.weight}" font-size="${fmt(fontSize)}" fill="${escapeXml(content.color)}">${escapeXml(content.text)}</text>`,
    )
  } else {
    const side = s * Math.max(0.05, Math.min(1, o.box)) * scale
    const box = { x: (s - side) / 2, y: (s - side) / 2, width: side, height: side }
    parts.push(
      content.kind === 'svg'
        ? nestedSvg(content.svg, box)
        : `<image href="${escapeXml(content.href)}" x="${fmt(box.x)}" y="${fmt(box.y)}" width="${fmt(box.width)}" height="${fmt(box.height)}" preserveAspectRatio="xMidYMid meet"/>`,
    )
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${parts.join('')}</svg>`
}

export interface PlaceholderOptions {
  width: number
  height: number
  bg: string
  fg: string
  /** Empty shows the size. */
  text: string
  font: IconFont
  /** % of the largest text size that fits. */
  textSize: number
}

export function placeholderLabel(o: Pick<PlaceholderOptions, 'width' | 'height' | 'text'>): string {
  return o.text.trim() || `${o.width} × ${o.height}`
}

/** A flat placeholder image with its size (or a custom label) in the middle. */
export function placeholderSvg(o: PlaceholderOptions): string {
  const { width: w, height: h } = o
  const label = placeholderLabel(o)
  const chars = Math.max(1, [...label].length)
  // About 0.6em per character in a sans font; keep a margin on each side.
  const fit = Math.min((w * 0.9) / (chars * 0.6), h * 0.6)
  const fontSize = Math.max(1, (fit * o.textSize) / 100)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="${escapeXml(o.bg)}"/>`,
    `<text x="${fmt(w / 2)}" y="${fmt(h / 2 + fontSize * 0.35)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS[o.font])}" font-weight="500" font-size="${fmt(fontSize)}" fill="${escapeXml(o.fg)}">${escapeXml(label)}</text>`,
    `</svg>`,
  ].join('')
}
