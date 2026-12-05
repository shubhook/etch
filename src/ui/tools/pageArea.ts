// Blocks of a page loaded in the Webpage shot picker (also used by Video
// studio): the detected blocks, plus areas drawn by dragging (box: rules).

import type { LoadedPage, PageBlock } from './WebShot.tsx'

/** Smallest area a drag may pick, in page px. */
export const MIN_AREA = 16

/** The block a select rule names: one of the page's blocks, or a dragged box:x,y,width,height area. */
export function findBlock(page: LoadedPage | null, select: string): PageBlock | undefined {
  if (!page) return undefined
  if (select === 'auto') return page.blocks.find((b) => b.select === page.auto?.select) ?? areaBlock(page.auto?.select ?? '')
  return page.blocks.find((b) => b.select === select) ?? areaBlock(select)
}

/** A box:x,y,width,height rule as a block, or undefined for any other rule. */
export function areaBlock(select: string): PageBlock | undefined {
  const m = /^box:(-?[\d.]+),(-?[\d.]+),([\d.]+),([\d.]+)$/.exec(select)
  if (!m) return undefined
  const [x, y, width, height] = m.slice(1).map(Number)
  return { n: 0, x, y, width, height, select, label: 'Selected area' }
}
