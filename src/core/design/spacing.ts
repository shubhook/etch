// Spacing scales on a base grid (4px, 8px…), snapping values to it, and tokens.

export const SPACING_STYLES = ['multiples', 'tshirt', 'doubling', 'fibonacci'] as const
export type SpacingStyle = (typeof SPACING_STYLES)[number]

export const SPACING_STYLE_INFO: Record<SpacingStyle, { name: string; multipliers: number[] }> = {
  multiples: { name: 'Multiples', multipliers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24] },
  tshirt: { name: 'Common steps', multipliers: [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24] },
  doubling: { name: 'Doubling', multipliers: [0.5, 1, 2, 4, 8, 16, 32] },
  fibonacci: { name: 'Fibonacci', multipliers: [1, 2, 3, 5, 8, 13, 21, 34] },
}

export interface SpacingToken {
  name: string
  px: number
}

/** The first `count` steps of the style on this base. Steps below 1px are skipped. */
export function spacingScale(base: number, style: SpacingStyle, count: number): SpacingToken[] {
  return SPACING_STYLE_INFO[style].multipliers
    .map((m) => base * m)
    .filter((px) => px >= 1)
    .slice(0, count)
    .map((px, i) => ({ name: String(i + 1), px: Math.round(px * 100) / 100 }))
}

export const SNAP_MODES = ['nearest', 'down', 'up'] as const
export type SnapMode = (typeof SNAP_MODES)[number]

export function snap(value: number, base: number, mode: SnapMode = 'nearest'): number {
  const f = mode === 'down' ? Math.floor : mode === 'up' ? Math.ceil : Math.round
  return f(value / base) * base
}

/** Numbers in free text: "13px, 22 37.5" → [13, 22, 37.5]. */
export function parseNumbers(text: string): number[] {
  return (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
}

export const TOKEN_FORMATS = ['css', 'scss', 'json', 'tailwind'] as const
export type TokenFormat = (typeof TOKEN_FORMATS)[number]

const value = (px: number, unit: 'px' | 'rem', root: number) => (unit === 'px' ? `${px}px` : `${Math.round((px / root) * 10000) / 10000}rem`)

export function spacingTokens(tokens: SpacingToken[], format: TokenFormat, { prefix = 'space', unit = 'px' as 'px' | 'rem', root = 16 } = {}): string {
  switch (format) {
    case 'css':
      return `:root {\n${tokens.map((t) => `  --${prefix}-${t.name}: ${value(t.px, unit, root)};`).join('\n')}\n}`
    case 'scss':
      return tokens.map((t) => `$${prefix}-${t.name}: ${value(t.px, unit, root)};`).join('\n')
    case 'json':
      return JSON.stringify(Object.fromEntries(tokens.map((t) => [`${prefix}-${t.name}`, value(t.px, unit, root)])), null, 2)
    case 'tailwind':
      // Tailwind v4: @theme spacing variables become p-*, m-*, gap-* utilities.
      return `@theme {\n${tokens.map((t) => `  --spacing-${t.name}: ${value(t.px, unit, root)};`).join('\n')}\n}`
  }
}
