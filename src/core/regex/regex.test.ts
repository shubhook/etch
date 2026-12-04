import { describe, expect, it } from 'vitest'
import { REGEX_PATTERNS } from './patterns.ts'
import { compileRegex, escapeRegex, extractMatches, findMatches, segments, splitText } from './regex.ts'

describe('regex', () => {
  it('finds matches with named groups and positions', () => {
    const r = findMatches(String.raw`(?<y>\d{4})-(\d{2})`, 'g', 'on 2024-05 and 1999-12')
    expect(r.matches.map((m) => m.text)).toEqual(['2024-05', '1999-12'])
    expect(r.matches[0].groups).toEqual([
      { index: 1, name: 'y', value: '2024', start: 3, end: 7 },
      { index: 2, name: undefined, value: '05', start: 8, end: 10 },
    ])
    expect(findMatches('a', '', 'aaa').matches.length).toBe(1)
  })
  it('handles empty matches and limits', () => {
    expect(findMatches('x*', 'g', 'ab').matches.length).toBe(3)
    expect(findMatches('.', 'g', 'abcdef', 2)).toMatchObject({ truncated: true })
    expect(findMatches('^', 'gmu', 'a\nb').matches.map((m) => m.index)).toEqual([0, 2])
  })
  it('reports compile errors briefly', () => {
    const r = compileRegex('(a', '')
    expect('error' in r && r.error).toMatch(/Unterminated group/)
  })
  it('segments text for highlighting', () => {
    const { matches } = findMatches('b', 'g', 'abcb')
    expect(segments('abcb', matches)).toEqual([{ text: 'a' }, { text: 'b', match: 0 }, { text: 'c' }, { text: 'b', match: 1 }])
  })
  it('extracts groups', () => {
    const text = 'a=1, b=2, a=3'
    expect(extractMatches(String.raw`(\w)=(\d)`, '', text, { group: '2', unique: false })).toEqual(['1', '2', '3'])
    expect(extractMatches(String.raw`(?<k>\w)=\d`, 'g', text, { group: 'k', unique: true })).toEqual(['a', 'b'])
    expect(() => extractMatches(String.raw`\w`, 'g', text, { group: 'nope', unique: false })).toThrow()
  })
  it('splits by pattern or literal text', () => {
    expect(splitText('a, b;c', String.raw`[,;]\s*`, '', { literal: false, trim: false, removeEmpty: false })).toEqual(['a', 'b', 'c'])
    expect(splitText('a(1)b', String.raw`\((\d)\)`, '', { literal: false, trim: false, removeEmpty: false })).toEqual(['a', 'b'])
    expect(splitText('a.b..c', '.', '', { literal: true, trim: false, removeEmpty: true })).toEqual(['a', 'b', 'c'])
  })
  it('escapes for patterns, literals and strings', () => {
    expect(escapeRegex('1+1=2? (yes) $5 a/b')).toBe('1\\+1=2\\? \\(yes\\) \\$5 a/b')
    expect(escapeRegex('a/b.c', 'js')).toBe('/a\\/b\\.c/')
    expect(escapeRegex('a.b', 'string')).toBe('a\\\\.b')
    expect(new RegExp(escapeRegex('[x]*.y')).test('[x]*.y')).toBe(true)
  })
  it('every reference pattern compiles and matches its sample', () => {
    for (const p of REGEX_PATTERNS) {
      const r = compileRegex(p.pattern, p.flags)
      expect('re' in r, p.id).toBe(true)
      expect(findMatches(p.pattern, p.flags, p.sample).matches.length, p.id).toBeGreaterThan(0)
    }
  })
})
