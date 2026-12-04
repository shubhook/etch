// SVG helpers on top of the XML parser: sizing, inspection, nesting and data
// URIs. String in, string out; no DOM, so the same code runs in Node.

import { escapeXml, parseXml, walk, XmlError, type XmlElement, type XmlNode } from './xml.ts'

export const SVG_NS = 'http://www.w3.org/2000/svg'
export const XLINK_NS = 'http://www.w3.org/1999/xlink'

export interface ParsedSvg {
  source: string
  nodes: XmlNode[]
  root: XmlElement
}

/** Parse markup whose root element is <svg>. Throws XmlError with a line and column. */
export function parseSvg(source: string): ParsedSvg {
  const nodes = parseXml(source)
  const root = nodes.find((n): n is XmlElement => n.type === 'element')
  if (!root) throw new XmlError('No <svg> element found', source, 0)
  if (localName(root.name) !== 'svg') throw new XmlError(`The root element is <${root.name}>, not <svg>`, source, root.start)
  return { source, nodes, root }
}

/** parseSvg that returns the error instead of throwing. */
export function trySvg(source: string): { svg: ParsedSvg; error: null } | { svg: null; error: XmlError } {
  try {
    return { svg: parseSvg(source), error: null }
  } catch (err) {
    if (err instanceof XmlError) return { svg: null, error: err }
    throw err
  }
}

export const localName = (name: string) => name.slice(name.indexOf(':') + 1)

// ---- sizes ----

const UNIT_PX: Record<string, number> = { '': 1, px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, em: 16, rem: 16, ex: 8 }

/** A length attribute in px, or null for percentages, "auto" and anything unparseable. */
export function parseLength(value: string | undefined): number | null {
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z]*)\s*$/i.exec(value ?? '')
  if (!m) return null
  const unit = UNIT_PX[m[2].toLowerCase()]
  const n = Number(m[1]) * (unit ?? NaN)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function parseViewBox(value: string | undefined): [number, number, number, number] | null {
  const parts = (value ?? '').trim().split(/[\s,]+/).map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n)) || parts[2] <= 0 || parts[3] <= 0) return null
  return parts as [number, number, number, number]
}

export interface SvgSize {
  width: number
  height: number
  viewBox: [number, number, number, number] | null
  /** Where the size came from. "default" means neither size nor viewBox was set (browsers use 300 × 150). */
  from: 'attributes' | 'viewBox' | 'default'
}

/** The size the SVG renders at, the way a browser works it out for an <img>. */
export function svgSize(root: XmlElement): SvgSize {
  const viewBox = parseViewBox(root.attrs.viewBox)
  let width = parseLength(root.attrs.width)
  let height = parseLength(root.attrs.height)
  const ratio = viewBox ? viewBox[2] / viewBox[3] : null
  if (width && !height && ratio) height = width / ratio
  if (height && !width && ratio) width = height * ratio
  if (width && height) return { width, height, viewBox, from: 'attributes' }
  if (viewBox) return { width: viewBox[2], height: viewBox[3], viewBox, from: 'viewBox' }
  return { width: width ?? 300, height: height ?? 150, viewBox, from: 'default' }
}

// ---- rewriting the root ----

function openTag(name: string, attrs: Record<string, string>, selfClosing: boolean): string {
  const list = Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeXml(v)}"`).join('')
  return `<${name}${list}${selfClosing ? '/>' : '>'}`
}

/** The root element (prolog and comments around it dropped) with its attributes changed. null removes one. */
export function rootWith(svg: ParsedSvg, changes: Record<string, string | null>): string {
  const { root, source } = svg
  const attrs: Record<string, string> = {}
  for (const [k, v] of Object.entries({ ...root.attrs, ...changes })) if (v !== null && v !== undefined) attrs[k] = v
  const selfClosing = root.contentStart === root.end
  if (selfClosing) return openTag(root.name, attrs, true)
  return openTag(root.name, attrs, false) + source.slice(root.contentStart, root.end)
}

/** Namespace declarations an <img> needs to render the markup. Inline SVG pasted from HTML often has none. */
function namespaceFixes(svg: ParsedSvg): Record<string, string> {
  const { root } = svg
  const fixes: Record<string, string> = {}
  const prefix = root.name.includes(':') ? root.name.slice(0, root.name.indexOf(':')) : ''
  const nsAttr = prefix ? `xmlns:${prefix}` : 'xmlns'
  if (!root.attrs[nsAttr]) fixes[nsAttr] = SVG_NS
  if (!root.attrs['xmlns:xlink'] && /\sxlink:[a-z]/i.test(svg.source)) fixes['xmlns:xlink'] = XLINK_NS
  return fixes
}

/** Markup ready to load in an <img> or rasterize: namespaces added, and an explicit size when asked. */
export function forImage(svg: ParsedSvg, size?: { width: number; height: number }): string {
  const fixes = namespaceFixes(svg)
  if (size) {
    const current = svgSize(svg.root)
    fixes.width = fmt(size.width)
    fixes.height = fmt(size.height)
    // Without a viewBox a new width/height crops instead of scaling.
    if (!current.viewBox) fixes.viewBox = `0 0 ${fmt(current.width)} ${fmt(current.height)}`
  }
  return Object.keys(fixes).length ? rootWith(svg, fixes) : svg.source.slice(svg.root.start, svg.root.end)
}

/** The SVG as a nested <svg> placed in a box of a parent drawing. */
export function nestedSvg(svg: ParsedSvg, box: { x: number; y: number; width: number; height: number }): string {
  const current = svgSize(svg.root)
  return rootWith(svg, {
    ...namespaceFixes(svg),
    x: fmt(box.x),
    y: fmt(box.y),
    width: fmt(box.width),
    height: fmt(box.height),
    viewBox: current.viewBox ? svg.root.attrs.viewBox : `0 0 ${fmt(current.width)} ${fmt(current.height)}`,
  })
}

/** Attributes that only make sense on an outermost <svg>; the rest (fill, stroke…) carry over to a <symbol>. */
const ROOT_ONLY = /^(xmlns(:.*)?|version|baseProfile|width|height|x|y|viewBox|id|xml:space|zoomAndPan|contentScriptType|contentStyleType|enable-background)$/

/**
 * The SVG as a <symbol> for a sprite. Ids inside are prefixed with the symbol
 * id so icons in the same sprite can't clash.
 */
export function toSymbol(svg: ParsedSvg, id: string): string {
  const { root, source } = svg
  const size = svgSize(root)
  const viewBox = size.viewBox ? root.attrs.viewBox : `0 0 ${fmt(size.width)} ${fmt(size.height)}`
  const attrs: Record<string, string> = { id, viewBox }
  for (const [k, v] of Object.entries(root.attrs)) if (!ROOT_ONLY.test(k)) attrs[k] = v
  let inner = source.slice(root.contentStart, root.contentEnd)
  const ids = [...walk(root.children)].map((el) => el.attrs.id).filter((x): x is string => !!x)
  for (const old of ids) {
    const fresh = `${id}-${old}`
    const re = escapeRe(old)
    inner = inner
      .replace(new RegExp(`(\\sid\\s*=\\s*["'])${re}(["'])`, 'g'), `$1${fresh}$2`)
      .replace(new RegExp(`url\\(\\s*(["']?)#${re}\\1\\s*\\)`, 'g'), `url(#${fresh})`)
      .replace(new RegExp(`((?:xlink:)?href\\s*=\\s*["'])#${re}(["'])`, 'g'), `$1#${fresh}$2`)
  }
  return `<symbol${Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeXml(v)}"`).join('')}>${inner.trim()}</symbol>`
}

// ---- inspection ----

export interface SvgInfo {
  size: SvgSize
  bytes: number
  elements: number
  depth: number
  /** Element counts, most common first. */
  tags: [string, number][]
  ids: string[]
  colors: string[]
  fonts: string[]
  title: string
  /** Things that behave differently, or not at all, when the SVG is used as an image. */
  warnings: string[]
}

const COLOR_ATTRS = ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color', 'color']
const NOT_COLORS = /^(none|inherit|currentcolor|transparent|context-fill|context-stroke|url\(.*)$/i

export function inspectSvg(svg: ParsedSvg): SvgInfo {
  const elements = [...walk([svg.root])]
  const tags = new Map<string, number>()
  const colors = new Set<string>()
  const fonts = new Set<string>()
  const ids: string[] = []
  const warnings = new Set<string>()
  for (const el of elements) {
    const tag = localName(el.name)
    tags.set(tag, (tags.get(tag) ?? 0) + 1)
    if (el.attrs.id) ids.push(el.attrs.id)
    const style = parseStyle(el.attrs.style ?? '')
    for (const key of COLOR_ATTRS) {
      const v = (style[key] ?? el.attrs[key])?.trim()
      if (v && !NOT_COLORS.test(v)) colors.add(v.toLowerCase())
    }
    const font = style['font-family'] ?? el.attrs['font-family']
    if (font) fonts.add(font.trim())
    if (tag === 'script' || Object.keys(el.attrs).some((k) => /^on/i.test(k))) warnings.add('Has scripts or event handlers. They never run when the SVG is used as an image.')
    if (tag === 'foreignObject') warnings.add('Has <foreignObject> (HTML inside SVG). Some renderers and editors skip it.')
    if (tag === 'style') for (const m of textOf(el).matchAll(/font-family\s*:\s*([^;}]+)/g)) fonts.add(m[1].trim())
    const href = el.attrs.href ?? el.attrs['xlink:href']
    if (href && /^(https?:)?\/\//i.test(href)) warnings.add('Loads external files. Browsers block them when the SVG is used as an image.')
  }
  if (fonts.size && elements.some((el) => localName(el.name) === 'text')) warnings.add('Uses fonts for text. Other machines show a fallback unless the text is converted to paths.')
  const size = svgSize(svg.root)
  if (size.from === 'default') warnings.add('Has no width, height or viewBox, so browsers draw it at 300 × 150.')
  if (!size.viewBox) warnings.add('Has no viewBox, so it can’t scale with CSS.')
  const titleEl = svg.root.children.find((n): n is XmlElement => n.type === 'element' && localName(n.name) === 'title')
  return {
    size,
    bytes: new TextEncoder().encode(svg.source).length,
    elements: elements.length,
    depth: depthOf(svg.root),
    tags: [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    ids,
    colors: [...colors],
    fonts: [...fonts],
    title: titleEl ? textOf(titleEl).trim() : '',
    warnings: [...warnings],
  }
}

function depthOf(el: XmlElement): number {
  let max = 0
  for (const c of el.children) if (c.type === 'element') max = Math.max(max, depthOf(c))
  return max + 1
}

function textOf(el: XmlElement): string {
  return el.children.map((c) => (c.type === 'text' ? c.value : c.type === 'element' ? textOf(c) : '')).join('')
}

function parseStyle(style: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const decl of style.split(';')) {
    const i = decl.indexOf(':')
    if (i > 0) out[decl.slice(0, i).trim().toLowerCase()] = decl.slice(i + 1).trim()
  }
  return out
}

// ---- misc ----

/** A data: URI for CSS or <img src>, percent-encoding only what has to be. */
export function svgDataUri(svg: string): string {
  const body = svg
    .replace(/\s+/g, ' ')
    // Control characters are percent-encoded on purpose.
    // oxlint-disable-next-line no-control-regex
    .replace(/[%#<>"{}|\\^`[\]\u{0}-\u{1f}\u{7f}-\u{10ffff}]/gu, (c) => encodeURIComponent(c))
  return `data:image/svg+xml,${body}`
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(2)} MB`
}

/** A number for an attribute: at most 3 decimals, no trailing zeros. */
export function fmt(n: number): string {
  return String(Math.round(n * 1000) / 1000)
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
