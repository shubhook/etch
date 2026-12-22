import { describe, expect, it } from 'vitest'
import { areaBlock, findBlock } from './pageArea.ts'
import type { LoadedPage } from './WebShot.tsx'

const page: LoadedPage = {
  url: 'https://example.com/',
  title: 'Example',
  image: '',
  page: { width: 1280, height: 2000 },
  blocks: [{ n: 1, x: 10, y: 20, width: 300, height: 200, select: '#hero', label: 'Hero' }],
  auto: { select: '#hero', label: 'Hero' },
  options: { url: 'https://example.com/', width: 1280, theme: 'light', hideSticky: true, hideBanners: true },
}

describe('areaBlock', () => {
  it('reads a box: rule', () => {
    expect(areaBlock('box:4,8,320,240')).toMatchObject({ x: 4, y: 8, width: 320, height: 240, select: 'box:4,8,320,240' })
  })
  it('ignores other rules', () => {
    expect(areaBlock('#hero')).toBeUndefined()
    expect(areaBlock('box:1,2,3')).toBeUndefined()
  })
})

describe('findBlock', () => {
  it('finds a listed block, the auto block, or a drawn area', () => {
    expect(findBlock(page, '#hero')?.label).toBe('Hero')
    expect(findBlock(page, 'auto')?.select).toBe('#hero')
    expect(findBlock(page, 'box:0,0,100,50')?.width).toBe(100)
    expect(findBlock(page, '#missing')).toBeUndefined()
    expect(findBlock({ ...page, auto: { select: 'box:0,0,1280,900', label: 'Visible area' } }, 'auto')?.height).toBe(900)
    expect(findBlock(null, 'auto')).toBeUndefined()
  })
})
