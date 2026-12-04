// Sprites from a set of icons: an SVG <symbol> sprite, or a packed sheet
// (drawn as an SVG of <image> tiles and rasterized like every other image)
// with the CSS that shows each tile.

import { toSymbol, fmt, type ParsedSvg } from './svg.ts'
import { escapeXml } from './xml.ts'

/** A file name as a CSS- and id-safe slug: "Arrow Left.svg" → "arrow-left". */
export function slug(name: string): string {
  const s = name
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return /^[a-z_]/.test(s) ? s : `i-${s || 'icon'}`
}

/** Slugs for a list of names, numbered where two would collide. */
export function uniqueSlugs(names: string[]): string[] {
  const seen = new Map<string, number>()
  return names.map((n) => {
    const base = slug(n)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base}-${count}`
  })
}

export function cleanPrefix(prefix: string): string {
  return prefix.replace(/[^a-zA-Z0-9_-]/g, '')
}

// ---- <symbol> sprite ----

export function symbolSprite(icons: { id: string; svg: ParsedSvg }[]): string {
  const symbols = icons.map((i) => `  ${toSymbol(i.svg, i.id)}`)
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join('\n')}\n</svg>\n`
}

export function symbolUsage(id: string, file = 'sprite.svg'): string {
  return `<svg width="24" height="24" aria-hidden="true"><use href="${file}#${id}"/></svg>`
}

// ---- packed sheet ----

export interface SheetOptions {
  cell: number
  gap: number
  /** 0 picks a near-square grid. */
  columns: number
}

export interface SheetTile {
  id: string
  /** Top-left corner of the cell in the sheet. */
  x: number
  y: number
}

export interface SheetLayout {
  width: number
  height: number
  columns: number
  rows: number
  tiles: SheetTile[]
}

export function sheetLayout(ids: string[], o: SheetOptions): SheetLayout {
  const n = ids.length
  const columns = Math.max(1, Math.min(n || 1, o.columns > 0 ? o.columns : Math.ceil(Math.sqrt(n))))
  const rows = Math.max(1, Math.ceil(n / columns))
  const step = o.cell + o.gap
  return {
    width: columns * o.cell + (columns - 1) * o.gap,
    height: rows * o.cell + (rows - 1) * o.gap,
    columns,
    rows,
    tiles: ids.map((id, i) => ({ id, x: (i % columns) * step, y: Math.floor(i / columns) * step })),
  }
}

/** The sheet as an SVG: each image fitted into its cell. `href`s are data: URIs. */
export function sheetSvg(layout: SheetLayout, images: { href: string }[], cell: number): string {
  const tiles = layout.tiles.map(
    (t, i) =>
      `<image href="${escapeXml(images[i].href)}" x="${t.x}" y="${t.y}" width="${cell}" height="${cell}" preserveAspectRatio="xMidYMid meet"/>`,
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">${tiles.join('')}</svg>`
}

export function sheetCss(layout: SheetLayout, o: { prefix: string; cell: number; file: string; retina: boolean }): string {
  const p = cleanPrefix(o.prefix) || 'sprite'
  const base = [
    `.${p} {`,
    `  display: inline-block;`,
    `  width: ${o.cell}px;`,
    `  height: ${o.cell}px;`,
    `  background-image: url("${o.file}");`,
    `  background-repeat: no-repeat;`,
    ...(o.retina ? [`  background-size: ${layout.width}px ${layout.height}px;`] : []),
    `}`,
  ]
  const tiles = layout.tiles.map((t) => `.${p}-${t.id} { background-position: ${px(-t.x)} ${px(-t.y)}; }`)
  return [...base, '', ...tiles, ''].join('\n')
}

const px = (n: number) => (n === 0 ? '0' : `${fmt(n)}px`)
