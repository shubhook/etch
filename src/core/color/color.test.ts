import { describe, expect, it } from 'vitest'
import {
  apcaContrast,
  colorName,
  contrastRatio,
  fixContrast,
  parseColor,
  rgbToOklch,
  simulateVision,
  toHex,
  toHslString,
  toOklchString,
  toRgbString,
  wcagGrades,
} from './color.ts'
import { extractPalette, harmony, paletteTokens, shadeScale } from './palette.ts'

const hex = (s: string) => toHex(parseColor(s))

describe('parsing and formatting', () => {
  it('reads every syntax', () => {
    expect(hex('#38f')).toBe('#3388ff')
    expect(hex('rebeccapurple')).toBe('#663399')
    expect(hex('rgb(59, 130, 246)')).toBe('#3b82f6')
    expect(hex('rgb(59 130 246 / 50%)')).toBe('#3b82f680')
    expect(hex('hsl(217 91% 60%)')).toBe('#3c83f6') // the rounded HSL of #3b82f6
    expect(hex('hsl(0.5turn 100% 50%)')).toBe('#00ffff')
    expect(hex('hwb(0 0% 0%)')).toBe('#ff0000')
    expect(hex('oklch(62.8% 0.2577 29.23)')).toBe('#ff0000')
    expect(() => parseColor('nope')).toThrow()
    expect(() => parseColor('lab(50 20 20)')).toThrow(/isn't supported/)
  })
  it('writes formats', () => {
    const c = parseColor('#3b82f6')
    expect(toRgbString(c)).toBe('rgb(59 130 246)')
    expect(toHslString(c)).toBe('hsl(217 91% 60%)')
    expect(toOklchString(parseColor('#ff0000'))).toBe('oklch(62.8% 0.258 29.2)')
    expect(colorName(parseColor('#663399'))).toBe('rebeccapurple')
  })
  it('maps out-of-gamut OKLCH into sRGB', () => {
    const c = parseColor('oklch(70% 0.4 150)')
    expect([c.r, c.g, c.b].every((x) => x >= 0 && x <= 1)).toBe(true)
    expect(rgbToOklch(c).L).toBeCloseTo(0.7, 2)
  })
})

describe('contrast', () => {
  it('matches WCAG 2', () => {
    expect(contrastRatio(parseColor('#000'), parseColor('#fff'))).toBeCloseTo(21)
    expect(contrastRatio(parseColor('#777'), parseColor('#fff'))).toBeCloseTo(4.48, 2)
    expect(wcagGrades(4.6)).toEqual({ aaNormal: true, aaLarge: true, aaaNormal: false, aaaLarge: true, ui: true })
  })
  it('matches APCA reference values', () => {
    expect(apcaContrast(parseColor('#000'), parseColor('#fff'))).toBeCloseTo(106.04, 1)
    expect(apcaContrast(parseColor('#fff'), parseColor('#000'))).toBeCloseTo(-107.88, 1)
    expect(apcaContrast(parseColor('#888'), parseColor('#fff'))).toBeCloseTo(63.06, 1)
  })
  it('suggests a passing color', () => {
    const fixed = fixContrast(parseColor('#7c9cff'), parseColor('#fff'), 4.5)!
    expect(contrastRatio(fixed, parseColor('#fff'))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(fixed, parseColor('#fff'))).toBeLessThan(4.7)
  })
})

describe('vision and palettes', () => {
  it('simulates color vision', () => {
    const red = parseColor('#ff0000')
    const prot = simulateVision(red, 'protanopia')
    expect(prot.r).toBeLessThan(0.5) // red looks dark and muddy without red cones
    const gray = simulateVision(parseColor('#3b82f6'), 'achromatopsia')
    expect(gray.r).toBeCloseTo(gray.g, 6)
  })
  it('builds harmonies and shades', () => {
    expect(harmony(parseColor('#3b82f6'), 'triadic')).toHaveLength(3)
    const shades = shadeScale(parseColor('#3b82f6'))
    expect(shades.map((s) => s.step)).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950])
    const L = shades.map((s) => rgbToOklch(s.color).L)
    expect(L.every((l, i) => i === 0 || l < L[i - 1])).toBe(true)
    expect(paletteTokens([{ name: 'brand-500', color: parseColor('#3b82f6') }], 'tailwind')).toBe('@theme {\n  --color-brand-500: #3b82f6;\n}')
  })
  it('extracts image colors', () => {
    // 3/4 red, 1/4 blue.
    const px = new Uint8ClampedArray(400 * 4)
    for (let i = 0; i < 400; i++) px.set(i < 300 ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4)
    const out = extractPalette(px, 2)
    expect(out.map((x) => toHex(x.color))).toEqual(['#ff0000', '#0000ff'])
    expect(out[0].share).toBeCloseTo(0.75)
  })
})

describe('safety', () => {
  it('rejects anything that could add CSS', async () => {
    const { isSafeColor } = await import('./color.ts')
    expect(['#fff', 'rebeccapurple', 'rgb(1, 2, 3)', 'oklch(60% 0.2 250 / 50%)'].every(isSafeColor)).toBe(true)
    expect(['rgb(1 2 3 / 1), url(https://x.test/a.png), rgb(0 0 0 / 1)', 'red; color: blue', 'url(x)', 'red)', 'notacolor'].some(isSafeColor)).toBe(false)
  })
})
