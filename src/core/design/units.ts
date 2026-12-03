// CSS length units, converted through px with a given root, parent and viewport.

export const CSS_UNITS = ['px', 'rem', 'em', '%', 'vw', 'vh', 'vmin', 'vmax', 'pt', 'pc', 'in', 'cm', 'mm'] as const
export type CssUnit = (typeof CSS_UNITS)[number]

export interface UnitContext {
  /** Root font size in px (1rem). */
  root: number
  /** Parent font size in px (1em, and 100% for font sizes). */
  parent: number
  viewportWidth: number
  viewportHeight: number
}

export const UNIT_INFO: Record<CssUnit, string> = {
  px: 'CSS pixels',
  rem: 'Root font size',
  em: 'Parent font size',
  '%': 'Of the parent font size',
  vw: '1% of viewport width',
  vh: '1% of viewport height',
  vmin: '1% of the smaller side',
  vmax: '1% of the larger side',
  pt: 'Points, 1/72 in',
  pc: 'Picas, 12 pt',
  in: 'Inches, 96 px',
  cm: 'Centimeters',
  mm: 'Millimeters',
}

/** How many px one unit is. CSS fixes 1in = 96px. */
export function pxPerUnit(unit: CssUnit, c: UnitContext): number {
  switch (unit) {
    case 'px':
      return 1
    case 'rem':
      return c.root
    case 'em':
      return c.parent
    case '%':
      return c.parent / 100
    case 'vw':
      return c.viewportWidth / 100
    case 'vh':
      return c.viewportHeight / 100
    case 'vmin':
      return Math.min(c.viewportWidth, c.viewportHeight) / 100
    case 'vmax':
      return Math.max(c.viewportWidth, c.viewportHeight) / 100
    case 'pt':
      return 96 / 72
    case 'pc':
      return 16
    case 'in':
      return 96
    case 'cm':
      return 96 / 2.54
    case 'mm':
      return 96 / 25.4
  }
}

export function convertUnit(value: number, from: CssUnit, to: CssUnit, c: UnitContext): number {
  return (value * pxPerUnit(from, c)) / pxPerUnit(to, c)
}

/** Trims float noise: 1.2000000001 → "1.2". */
export function fmtNumber(n: number, digits = 4): string {
  if (!Number.isFinite(n)) return '—'
  return String(Math.round(n * 10 ** digits) / 10 ** digits)
}
