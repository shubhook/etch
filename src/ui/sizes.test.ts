// Guard for the control size scale (see --spacing-* and --radius-* in index.css).
// Everything is on a 2px grid; controls cap at 32px (h-control), main inputs,
// floating bars and pane headers are 36px (h-bar), pane headers 40px (h-pane).
// This scans the UI source for the off-scale values the consistency pass removed.

import { describe, expect, it } from 'vitest'

// Vite reads the files as text, so the test needs no Node types.
const sources = import.meta.glob<string>('./**/*.tsx', { query: '?raw', import: 'default', eager: true })

/** Old ad hoc control heights and type sizes. Use h-control / h-bar / h-pane / h-header and 12-14px text. */
const BANNED = /(?<![\w-])(?:min-)?h-(?:9|10|11|12)(?![\w.-])|text-\[15px\]|(?<![\w-])text-xs(?![\w-])/g

/** Arbitrary radii must be on the scale. */
const RADIUS = /rounded(?:-[a-z]+)?-\[(\d+)px\]/g
const RADII = new Set([4, 6, 8, 10, 12, 16, 20])

/** Arbitrary sizes and spacing must be even (1px hairlines excepted). */
const ARBITRARY = /(?<![\w-])-?(?:p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|size|[hw]|(?:min|max)-[hw])-\[(\d+)px\]/g

/**
 * Legit exceptions, by file and the exact class. These draw the exported image
 * (or a picture of something outside the app), not app controls.
 */
const ALLOW: Record<string, string[]> = {
  // Window chrome baked into the exported code card.
  './tools/CodeToImage.tsx': ['h-10'],
  // Mock browser/window title bar baked into the exported screenshot.
  './tools/Screenshot.tsx': ['h-12', 'h-10'],
  // A browser tab mock-up that shows how the favicon will look.
  './tools/svg/FaviconTool.tsx': ['h-10'],
}

function offences(file: string, text: string): string[] {
  const allowed = new Set(ALLOW[file] ?? [])
  const found: string[] = []
  for (const m of text.matchAll(BANNED)) if (!allowed.has(m[0])) found.push(m[0])
  for (const m of text.matchAll(RADIUS)) if (!RADII.has(Number(m[1])) && !allowed.has(m[0])) found.push(m[0])
  for (const m of text.matchAll(ARBITRARY)) {
    const px = Number(m[1])
    if (px !== 1 && px % 2 === 1 && !allowed.has(m[0])) found.push(m[0])
  }
  return found
}

describe('UI size scale', () => {
  it('finds the UI sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
  })

  it.each(Object.keys(sources))('%s stays on the scale', (file) => {
    expect(offences(file, sources[file])).toEqual([])
  })

  it('catches what it should', () => {
    expect(offences('x', 'h-10 min-h-11 text-xs text-[15px] rounded-[3px] p-[3px] size-[7px]')).toHaveLength(7)
    expect(offences('x', 'h-control max-h-96 h-px rounded-[4px] w-[1px] h-[18px] rounded-t-[12px]')).toEqual([])
  })
})
