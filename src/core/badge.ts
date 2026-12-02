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
} as const

export type BadgeColorPreset = keyof typeof BADGE_COLOR_PRESETS

export type BadgeInput = Omit<BadgeState, 'schemaVersion'>

const FONT_FAMILY = 'Verdana,Geneva,DejaVu Sans,sans-serif'
const HORIZONTAL_PADDING = 5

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
  colors: { fill: string; shadow: string },
): string {
  const x = Math.round(centerX * 10)
  const baseline = Math.round((height / 2 + 4) * 10)
  const length = textWidth * 10
  const content = escapeXml(text)
  return (
    `<text aria-hidden="true" x="${x}" y="${baseline + 10}" fill="${colors.shadow}" fill-opacity=".3" transform="scale(.1)" textLength="${length}">${content}</text>` +
    `<text x="${x}" y="${baseline}" fill="${colors.fill}" transform="scale(.1)" textLength="${length}">${content}</text>`
  )
}

export function buildBadgeSvg(input: BadgeInput): string {
  const { height, radius } = STYLE_GEOMETRY[input.style]
  const label = input.label
  const message = input.message || ' '
  const hasLabel = label.length > 0

  const labelTextWidth = hasLabel ? estimateTextWidth(label) : 0
  const messageTextWidth = estimateTextWidth(message)
  const labelWidth = hasLabel ? labelTextWidth + HORIZONTAL_PADDING * 2 : 0
  const messageWidth = messageTextWidth + HORIZONTAL_PADDING * 2
  const width = labelWidth + messageWidth

  const labelColor = resolveBadgeColor(input.labelColor)
  const messageColor = resolveBadgeColor(input.color)
  const title = escapeXml(hasLabel ? `${label}: ${message}` : message)

  // Unique-ish ids so several inline badges on one page don't share gradients.
  const id = `b${hash(`${input.style}|${label}|${message}|${labelColor}|${messageColor}`)}`

  const labelText = hasLabel
    ? textLayer(label, labelWidth / 2, labelTextWidth, height, textColors(labelColor))
    : ''
  const messageText = textLayer(
    message,
    labelWidth + messageWidth / 2,
    messageTextWidth,
    height,
    textColors(messageColor),
  )

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<linearGradient id="${id}s" x2="0" y2="100%">${gradientStops(input.style)}</linearGradient>`,
    `<clipPath id="${id}r"><rect width="${width}" height="${height}" rx="${radius}" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#${id}r)">`,
    hasLabel ? `<rect width="${labelWidth}" height="${height}" fill="${escapeXml(labelColor)}"/>` : '',
    `<rect x="${labelWidth}" width="${messageWidth}" height="${height}" fill="${escapeXml(messageColor)}"/>`,
    `<rect width="${width}" height="${height}" fill="url(#${id}s)" opacity="${GRADIENT_OPACITY[input.style]}"/>`,
    `</g>`,
    `<g text-anchor="middle" font-family="${FONT_FAMILY}" text-rendering="geometricPrecision" font-size="110">`,
    labelText,
    messageText,
    `</g>`,
    `</svg>`,
  ].join('')
}

/** Markdown snippet for embedding a badge stored at `url`. */
export function badgeMarkdown(input: BadgeInput, url: string): string {
  const alt = input.label ? `${input.label}: ${input.message}` : input.message
  return `![${alt.replace(/[[\]]/g, '')}](${url})`
}

function hash(value: string): string {
  let h = 5381
  for (let i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
