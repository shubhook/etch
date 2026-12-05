import { describe, expect, it } from 'vitest'
import { cursorAt, duration, frameCount, frameLayout, phases } from './video.ts'

describe('video timeline', () => {
  it('adds up the phases', () => {
    expect(duration(2.5)).toBeCloseTo(6.3)
    expect(frameCount(2.5, 60)).toBe(378)
    expect(frameCount(2.5, 30)).toBe(189)
  })

  it('parks the cursor off the frame, rests it on the block, then leaves', () => {
    const block = { x: 0.2, y: 0.2, width: 0.6, height: 0.6 }
    const p = phases(2.5)
    expect(cursorAt(0, 2.5, block).x).toBeGreaterThan(1)
    const on = cursorAt(p.restIn + p.glideIn + 1, 2.5, block)
    expect(on.x).toBeCloseTo(0.2 + 0.6 * 0.62)
    expect(on.y).toBeCloseTo(0.2 + 0.6 * 0.58)
    expect(cursorAt(duration(2.5), 2.5, block).x).toBeGreaterThan(1)
  })
})

describe('frameLayout', () => {
  const view = { width: 1280, height: 900 }

  it('fits the block to the fill share and centers it', () => {
    const { zoom, region } = frameLayout({ x: 500, y: 300, width: 380, height: 246 }, { width: 1440, height: 1080 }, 0.6, view)
    expect(zoom).toBeCloseTo((0.6 * 1440) / 380)
    expect(region.x + region.width / 2).toBeCloseTo(690)
    expect(region.y + region.height / 2).toBeCloseTo(423)
  })

  it('never shows more of the page than the window holds', () => {
    const { region } = frameLayout({ x: 0, y: 0, width: 1200, height: 800 }, { width: 1440, height: 1080 }, 0.6, view)
    expect(region.width).toBeLessThanOrEqual(view.width)
    expect(region.height).toBeLessThanOrEqual(view.height)
  })
})
