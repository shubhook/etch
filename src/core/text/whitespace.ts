// Make whitespace and invisible characters visible, and count them.

export interface WhitespaceKind {
  id: string
  name: string
  /** Glyph shown in place of the character. */
  glyph: string
  test: (c: string) => boolean
}

export const WHITESPACE_KINDS: WhitespaceKind[] = [
  { id: 'space', name: 'Spaces', glyph: '·', test: (c) => c === ' ' },
  { id: 'tab', name: 'Tabs', glyph: '→', test: (c) => c === '\t' },
  { id: 'lf', name: 'Line feeds (LF)', glyph: '¶', test: (c) => c === '\n' },
  { id: 'cr', name: 'Carriage returns (CR)', glyph: '␍', test: (c) => c === '\r' },
  { id: 'nbsp', name: 'Non-breaking spaces', glyph: '⍽', test: (c) => c === ' ' || c === ' ' },
  { id: 'zero', name: 'Zero-width characters', glyph: '¤', test: (c) => /[​-‍⁠﻿]/.test(c) },
  { id: 'other', name: 'Other spaces', glyph: '␣', test: (c) => /[ - 　  ]/.test(c) },
]

export interface Segment {
  text: string
  /** Kind id for whitespace segments, undefined for normal text. */
  kind?: string
}

/** Split text into normal runs and single whitespace characters, for rendering. */
export function visualizeWhitespace(input: string): Segment[] {
  const out: Segment[] = []
  let run = ''
  for (const c of input) {
    const kind = WHITESPACE_KINDS.find((k) => k.test(c))
    if (kind) {
      if (run) out.push({ text: run })
      run = ''
      out.push({ text: c, kind: kind.id })
    } else run += c
  }
  if (run) out.push({ text: run })
  return out
}

export function countWhitespace(input: string): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(WHITESPACE_KINDS.map((k) => [k.id, 0]))
  for (const c of input) {
    const kind = WHITESPACE_KINDS.find((k) => k.test(c))
    if (kind) counts[kind.id]++
  }
  return counts
}

/** Lines that end in spaces or tabs, 1-based. */
export function trailingWhitespaceLines(input: string): number[] {
  return input
    .split('\n')
    .map((l, i) => (/[ \t]+\r?$/.test(l) ? i + 1 : 0))
    .filter(Boolean)
}

export type CleanupOp = 'trim-trailing' | 'tabs-to-spaces' | 'remove-invisible' | 'normalize-eol' | 'collapse-spaces'

export function cleanWhitespace(input: string, ops: CleanupOp[], tabWidth = 2): string {
  let s = input
  if (ops.includes('normalize-eol')) s = s.replace(/\r\n?/g, '\n')
  if (ops.includes('remove-invisible')) s = s.replace(/[​-‍⁠﻿]/g, '').replace(/[  ]/g, ' ')
  if (ops.includes('tabs-to-spaces')) s = s.replace(/\t/g, ' '.repeat(tabWidth))
  if (ops.includes('collapse-spaces')) s = s.replace(/(\S) {2,}/g, '$1 ')
  if (ops.includes('trim-trailing')) s = s.replace(/[ \t]+$/gm, '')
  return s
}
