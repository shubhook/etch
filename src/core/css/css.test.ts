import { describe, expect, it } from 'vitest'
import { blobRadius, boxShadowCss, brutalCss, buttonCss, clampAt, clampCss, glassCss, neuCss, radiusCss, smoothShadow, textShadowCss, withAlpha } from './generators.ts'

describe('shadows', () => {
  it('writes layers', () => {
    const l = { x: 0, y: 4, blur: 8, spread: -2, color: '#000', opacity: 25, inset: false }
    expect(boxShadowCss([l, { ...l, inset: true }])).toBe('0px 4px 8px -2px rgb(0 0 0 / 25%),\n    inset 0px 4px 8px -2px rgb(0 0 0 / 25%)')
    expect(textShadowCss([l])).toBe('0px 4px 8px rgb(0 0 0 / 25%)')
    expect(boxShadowCss([])).toBe('none')
    expect(withAlpha('#3b82f6', 0.5)).toBe('rgb(59 130 246 / 50%)')
  })
  it('builds smooth shadows that double each step', () => {
    const s = smoothShadow(4, 32, 20)
    expect(s.map((x) => x.y)).toEqual([4, 8, 16, 32])
    expect(s.map((x) => x.blur)).toEqual([8, 16, 32, 64])
  })
})

describe('radius and blobs', () => {
  it('shortens radius values', () => {
    expect(radiusCss({ tl: 8, tr: 8, br: 8, bl: 8 }, 'px')).toBe('8px')
    expect(radiusCss({ tl: 8, tr: 16, br: 8, bl: 16 }, 'px')).toBe('8px 16px')
    expect(radiusCss({ tl: 1, tr: 2, br: 3, bl: 4 }, '%')).toBe('1% 2% 3% 4%')
  })
  it('makes blobs whose opposite radii sum to 100', () => {
    const b = blobRadius(7)
    expect(blobRadius(7)).toBe(b)
    const [h, v] = b.split(' / ').map((s) => s.split(' ').map((x) => parseInt(x)))
    expect(h[0] + h[1]).toBe(100)
    expect(v[1] + v[2]).toBe(100)
  })
})

describe('surfaces, buttons, clamp', () => {
  it('writes surfaces', () => {
    expect(glassCss({ tint: '#fff', opacity: 20, blur: 12, saturation: 160, border: 30, radius: 16 })).toContain('backdrop-filter: blur(12px) saturate(160%);')
    const neu = neuCss({ base: '#e0e5ec', distance: 8, blur: 16, intensity: 30, shape: 'pressed', radius: 24 })
    expect(neu).toMatch(/inset 8px 8px 16px #[0-9a-f]{6},\n {4}inset -8px -8px 16px #[0-9a-f]{6}/)
    expect(brutalCss({ fill: '#ffde59', ink: '#000', border: 3, offset: 6, radius: 0 })).toContain('box-shadow: 6px 6px 0 0 #000;')
  })
  it('darkens the hover state', () => {
    const { hoverBg, activeBg } = buttonCss({ bg: '#3b82f6', fg: '#fff', radius: 8, padX: 16, padY: 10, fontSize: 14, weight: 600, border: 0, borderColor: '#000', shadow: 'soft', hover: 8 })
    expect(hoverBg).not.toBe('#3b82f6')
    expect(parseInt(activeBg.slice(1), 16)).toBeLessThan(parseInt(hoverBg.slice(1), 16))
  })
  it('computes clamp()', () => {
    const c = { minSize: 16, maxSize: 24, minViewport: 320, maxViewport: 1280, root: 16 }
    expect(clampCss(c)).toBe('clamp(1rem, 0.8333rem + 0.8333vw, 1.5rem)')
    expect(clampAt(c, 800)).toBe(20)
    expect(clampAt(c, 200)).toBe(16)
    expect(clampAt(c, 2000)).toBe(24)
  })
})
