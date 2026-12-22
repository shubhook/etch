import { describe, expect, it } from 'vitest'
import { boxShadowCss, smoothShadow, textShadowCss, withAlpha } from './generators.ts'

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
