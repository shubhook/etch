// shields.io-style badge SVG built from a string template. No DOM, no canvas,
// so it runs the same in a browser and in Node.

import type { BadgeState, BadgeStyle } from './types.ts'

export const BADGE_COLOR_PRESETS = {
  brightgreen: '#4c1',
  green: '#97ca00',
  yellow: '#dfb317',
  orange: '#fe7d37',
  red: '#e05d44',
  blue: '#007ec6',
  lightgrey: '#9f9f9f',
  yellowgreen: '#a4a61d',
  blueviolet: '#8a2be2',
  grey: '#555',
  pink: '#e5679b',
  teal: '#0f9d9a',
  black: '#111111',
} as const

export type BadgeColorPreset = keyof typeof BADGE_COLOR_PRESETS

export type BadgeInput = Omit<BadgeState, 'schemaVersion'>

const FONT_FAMILY = 'Verdana,Geneva,DejaVu Sans,sans-serif'
/** shields.io metrics: 11px text, 5px side padding. Size and padding scale from these. */
const BASE_FONT_SIZE = 11
const DEFAULT_PADDING = 5

/** Overlay gradient opacity per style. */
const GRADIENT_OPACITY: Record<BadgeStyle, number> = {
  'flat-square': 0,
  flat: 0.6,
  plastic: 1,
}

const STYLE_GEOMETRY: Record<BadgeStyle, { height: number; radius: number }> = {
  flat: { height: 20, radius: 3 },
  'flat-square': { height: 20, radius: 0 },
  plastic: { height: 18, radius: 4 },
}

/**
 * Approximate rendered width of `text` in Verdana 11px, in pixels.
 * Based on character counts per width class rather than font metrics,
 * which keeps this free of canvas/DOM measurement.
 */
export function estimateTextWidth(text: string): number {
  let width = 0
  for (const ch of text) {
    if (/[ilj.,:;'|!`]/.test(ch)) width += 3.6
    else if (/[frtI()[\]{} \-"/\\]/.test(ch)) width += 4.6
    else if (/[mwMW@%]/.test(ch)) width += 10.4
    else if (/[A-Z&#]/.test(ch)) width += 7.6
    else if (/[0-9a-z$?_+=<>*^~]/.test(ch)) width += 6.9
    else width += 8.5 // non-Latin, emoji, etc.
  }
  return Math.ceil(width)
}

export function resolveBadgeColor(color: string): string {
  const trimmed = color.trim()
  if (trimmed in BADGE_COLOR_PRESETS) {
    return BADGE_COLOR_PRESETS[trimmed as BadgeColorPreset]
  }
  if (/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(trimmed)) return `#${trimmed}`
  return trimmed || '#555'
}

/** Rough perceived brightness 0..1 for hex colors. Non-hex colors count as dark. */
function brightness(color: string): number {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)
  if (!m) return 0
  let hex = m[1]
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join('')
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 255000
}

function textColors(background: string): { fill: string; shadow: string } {
  return brightness(background) > 0.69
    ? { fill: '#333', shadow: '#ccc' }
    : { fill: '#fff', shadow: '#010101' }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function gradientStops(style: BadgeStyle): string {
  if (style === 'plastic') {
    return [
      '<stop offset="0" stop-color="#fff" stop-opacity=".7"/>',
      '<stop offset=".1" stop-color="#aaa" stop-opacity=".1"/>',
      '<stop offset=".9" stop-color="#000" stop-opacity=".3"/>',
      '<stop offset="1" stop-color="#000" stop-opacity=".5"/>',
    ].join('')
  }
  return [
    '<stop offset="0" stop-color="#bbb" stop-opacity=".1"/>',
    '<stop offset="1" stop-opacity=".1"/>',
  ].join('')
}

/**
 * Text is drawn at 10x size and scaled down by 0.1, which gives sub-pixel
 * positioning in every renderer. A dark copy sits 1px lower for the embossed look.
 */
function textLayer(
  text: string,
  centerX: number,
  textWidth: number,
  height: number,
  k: number,
  colors: { fill: string; shadow: string },
): string {
  const x = Math.round(centerX * 10)
  const baseline = Math.round((height / 2 + 4 * k) * 10)
  const length = textWidth * 10
  const content = escapeXml(text)
  return (
    `<text aria-hidden="true" x="${x}" y="${baseline + Math.round(10 * k)}" fill="${colors.shadow}" fill-opacity=".3" transform="scale(.1)" textLength="${length}">${content}</text>` +
    `<text x="${x}" y="${baseline}" fill="${colors.fill}" transform="scale(.1)" textLength="${length}">${content}</text>`
  )
}

export function buildBadgeSvg(input: BadgeInput): string {
  const fontSize = input.fontSize ?? BASE_FONT_SIZE
  const padding = input.padding ?? DEFAULT_PADDING
  // Everything vertical (height, corners, baseline, text) scales with the font size.
  const k = fontSize / BASE_FONT_SIZE
  const geometry = STYLE_GEOMETRY[input.style]
  const height = Math.round(geometry.height * k)
  const radius = Math.round(geometry.radius * k * 10) / 10
  const label = input.label
  const message = input.message || ' '
  const hasLabel = label.length > 0

  const labelTextWidth = hasLabel ? Math.ceil(estimateTextWidth(label) * k) : 0
  const messageTextWidth = Math.ceil(estimateTextWidth(message) * k)
  const labelWidth = hasLabel ? labelTextWidth + padding * 2 : 0
  const messageWidth = messageTextWidth + padding * 2
  const width = labelWidth + messageWidth

  const labelColor = resolveBadgeColor(input.labelColor)
  const messageColor = resolveBadgeColor(input.color)
  const title = escapeXml(hasLabel ? `${label}: ${message}` : message)

  // Unique-ish ids so several inline badges on one page don't share gradients.
  const id = `b${hash(`${input.style}|${label}|${message}|${labelColor}|${messageColor}|${fontSize}|${padding}`)}`

  const labelText = hasLabel
    ? textLayer(label, labelWidth / 2, labelTextWidth, height, k, textColors(labelColor))
    : ''
  const messageText = textLayer(
    message,
    labelWidth + messageWidth / 2,
    messageTextWidth,
    height,
    k,
    textColors(messageColor),
  )

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<linearGradient id="${id}s" x2="0" y2="100%">${gradientStops(input.style)}</linearGradient>`,
    `<clipPath id="${id}r"><rect width="${width}" height="${height}" rx="${radius}" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#${id}r)">`,
    hasLabel ? `<rect width="${labelWidth}" height="${height}" fill="${escapeXml(labelColor)}"/>` : '',
    `<rect x="${labelWidth}" width="${messageWidth}" height="${height}" fill="${escapeXml(messageColor)}"/>`,
    `<rect width="${width}" height="${height}" fill="url(#${id}s)" opacity="${GRADIENT_OPACITY[input.style]}"/>`,
    `</g>`,
    `<g text-anchor="middle" font-family="${FONT_FAMILY}" text-rendering="geometricPrecision" font-size="${Math.round(fontSize * 10)}">`,
    labelText,
    messageText,
    `</g>`,
    `</svg>`,
  ].join('')
}

function hash(value: string): string {
  let h = 5381
  for (let i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
