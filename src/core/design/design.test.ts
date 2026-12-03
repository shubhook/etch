import { describe, expect, it } from 'vitest'
import { effectiveDpi, goldenSequence, mmForPx, nearestRatio, PHI, pxForMm, reduceRatio, resize } from './ratio.ts'
import { parseNumbers, snap, spacingScale, spacingTokens } from './spacing.ts'
import { fluidClamp, scaleCss, stepName, typeScale } from './typescale.ts'
import { convertUnit } from './units.ts'

const base = { base: 16, ratio: 1.25, stepsUp: 2, stepsDown: 1, root: 16, fluid: false, minViewport: 320, maxViewport: 1280, maxBase: 20, maxRatio: 1.333 }

describe('type scale', () => {
  it('computes fixed steps', () => {
    const s = typeScale(base)
    expect(s.map((x) => x.step)).toEqual([2, 1, 0, -1])
    expect(s.map((x) => x.css)).toEqual(['1.5625rem', '1.25rem', '1rem', '0.8rem'])
  })
  it('computes fluid clamps', () => {
    // 16px at 320 → 20px at 1280: slope 4/960, intercept 16 - 320×4/960 = 14.6667px.
    expect(fluidClamp(16, 20, 320, 1280)).toBe('clamp(1rem, 0.9167rem + 0.4167vw, 1.25rem)')
    expect(fluidClamp(16, 16, 320, 1280)).toBe('1rem')
    // A steep slope makes the intercept negative.
    expect(fluidClamp(16, 64, 600, 700)).toBe('clamp(1rem, 48vw - 17rem, 4rem)')
    const fluid = typeScale({ ...base, fluid: true })
    expect(fluid.find((x) => x.step === 0)!.max).toBe(20)
  })
  it('names steps and writes CSS', () => {
    expect([stepName(2, 'tshirt'), stepName(0, 'tshirt'), stepName(-2, 'tshirt'), stepName(-1, 'step')]).toEqual(['xl', 'base', 'xs', 'step--1'])
    expect(scaleCss(typeScale({ ...base, stepsUp: 0, stepsDown: 0 }), 'step')).toBe(':root {\n  --font-size-step-0: 1rem;\n}')
  })
})

describe('units', () => {
  const c = { root: 16, parent: 20, viewportWidth: 1440, viewportHeight: 900 }
  it('converts', () => {
    expect(convertUnit(24, 'px', 'rem', c)).toBe(1.5)
    expect(convertUnit(1, 'em', 'px', c)).toBe(20)
    expect(convertUnit(10, 'vw', 'px', c)).toBe(144)
    expect(convertUnit(1, 'vmin', 'px', c)).toBe(9)
    expect(convertUnit(1, 'in', 'cm', c)).toBeCloseTo(2.54)
    expect(convertUnit(12, 'pt', 'px', c)).toBe(16)
  })
})

describe('spacing', () => {
  it('builds scales and snaps', () => {
    expect(spacingScale(8, 'tshirt', 4).map((t) => t.px)).toEqual([4, 8, 12, 16])
    expect(spacingScale(4, 'fibonacci', 5).map((t) => t.px)).toEqual([4, 8, 12, 20, 32])
    expect([snap(13, 8), snap(13, 8, 'down'), snap(13, 8, 'up'), snap(12, 8)]).toEqual([16, 8, 16, 16])
    expect(parseNumbers('13px, 22 37.5')).toEqual([13, 22, 37.5])
    expect(spacingTokens(spacingScale(8, 'multiples', 2), 'css', { unit: 'rem' })).toBe(':root {\n  --space-1: 0.5rem;\n  --space-2: 1rem;\n}')
    expect(spacingTokens(spacingScale(4, 'multiples', 1), 'tailwind')).toBe('@theme {\n  --spacing-1: 4px;\n}')
  })
})

describe('ratios and print', () => {
  it('reduces and resizes', () => {
    expect(reduceRatio(1920, 1080)).toBe('16:9')
    expect(reduceRatio(1200, 630)).toBe('40:21')
    expect(nearestRatio(1200, 630).name).toBe('Open Graph image')
    expect(resize(1920, 1080, 1280, 'width')).toBe(720)
    expect(goldenSequence(10, 1).map((x) => Math.round(x.value * 100) / 100)).toEqual([16.18, 10, 6.18])
    expect(PHI).toBeCloseTo(1.618034)
  })
  it('computes print sizes', () => {
    expect(pxForMm(210, 300)).toBe(2480) // A4 width at 300 dpi
    expect(mmForPx(2480, 300)).toBeCloseTo(209.97, 1)
    expect(Math.round(effectiveDpi(3508, 2480, 210, 297))).toBe(300) // landscape A4 pixels fit A4
  })
})
