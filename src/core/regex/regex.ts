// Regex testing, extraction, splitting and escaping with the native RegExp.
// Pure functions; the web UI runs them in a worker so a runaway pattern
// can be stopped.

import type { EscapeTarget } from '../types.ts'

export const REGEX_FLAGS = ['g', 'i', 'm', 's', 'u', 'y'] as const
export type RegexFlag = (typeof REGEX_FLAGS)[number]

export const FLAG_INFO: Record<RegexFlag, string> = {
  g: 'Global: find every match',
  i: 'Ignore case',
  m: 'Multiline: ^ and $ match at line breaks',
  s: 'Dot all: . matches newlines',
  u: 'Unicode: code points and \\p{…}',
  y: 'Sticky: match only at lastIndex',
}

export interface RegexGroup {
  /** 1-based group number. */
  index: number
  name?: string
  value: string | undefined
  start?: number
  end?: number
}

export interface RegexMatch {
  index: number
  end: number
  text: string
  groups: RegexGroup[]
}

export interface MatchResult {
  matches: RegexMatch[]
  /** More matches exist than were collected. */
  truncated: boolean
}

/** Keep only known flags, once each, in canonical order. */
export function cleanFlags(flags: string): string {
  return REGEX_FLAGS.filter((f) => flags.includes(f)).join('')
}

/** Compile, or return the engine's message ("Invalid regular expression: …: Unterminated group"). */
export function compileRegex(pattern: string, flags: string): { re: RegExp } | { error: string } {
  try {
    return { re: new RegExp(pattern, cleanFlags(flags)) }
  } catch (err) {
    return { error: err instanceof Error ? err.message.replace(/^Invalid regular expression: \/.*\/[a-z]*: /s, '') : String(err) }
  }
}

/** Names of capture groups in source order, so group 1, 2, … can show their names. */
function groupNames(re: RegExp): (string | undefined)[] {
  const names: (string | undefined)[] = []
  const src = re.source
  let inClass = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '\\') {
      i++
      continue
    }
    if (inClass) {
      if (c === ']') inClass = false
      continue
    }
    if (c === '[') inClass = true
    else if (c === '(') {
      if (src[i + 1] !== '?') names.push(undefined)
      else {
        const named = /^\?<([A-Za-z_$][\w$]*)>/.exec(src.slice(i + 1))
        if (named) names.push(named[1])
      }
    }
  }
  return names
}

/**
 * All matches (or the first, without the g flag), with capture groups and
 * their positions. Zero-length matches advance by one so the loop ends.
 */
export function findMatches(pattern: string, flags: string, text: string, limit = 1000): MatchResult {
  const compiled = compileRegex(pattern, flags)
  if ('error' in compiled) throw new SyntaxError(compiled.error)
  const global = compiled.re.global
  // The d flag gives group positions; add it and g for the scan, keep the user's other flags.
  const re = new RegExp(compiled.re.source, cleanFlags(flags).replace('g', '') + 'gd')
  const sticky = compiled.re.sticky
  const names = groupNames(re)
  const matches: RegexMatch[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (matches.length >= limit) return { matches, truncated: true }
    const indices = (m as RegExpExecArray & { indices?: [number, number][] }).indices
    matches.push({
      index: m.index,
      end: m.index + m[0].length,
      text: m[0],
      groups: m.slice(1).map((value, i) => ({ index: i + 1, name: names[i], value, start: indices?.[i + 1]?.[0], end: indices?.[i + 1]?.[1] })),
    })
    if (!global) break
    if (m[0] === '') re.lastIndex += sticky ? 0 : 1
    if (sticky && m[0] === '') break
  }
  return { matches, truncated: false }
}

/** Text split into plain and matched runs, for highlighting. */
export function segments(text: string, matches: RegexMatch[]): { text: string; match?: number }[] {
  const out: { text: string; match?: number }[] = []
  let at = 0
  matches.forEach((m, i) => {
    if (m.index > at) out.push({ text: text.slice(at, m.index) })
    out.push({ text: text.slice(m.index, m.end), match: i })
    at = m.end
  })
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

export interface ExtractOptions {
  /** 0 = the whole match, n = capture group n, or a group name. */
  group: string
  unique: boolean
}

/** One line per match: the whole match or one group. Undefined groups are skipped. */
export function extractMatches(pattern: string, flags: string, text: string, o: ExtractOptions): string[] {
  const { matches } = findMatches(pattern, flags.includes('g') ? flags : flags + 'g', text, 100_000)
  const g = o.group.trim()
  const pick = (m: RegexMatch) => {
    if (!g || g === '0') return m.text
    const byName = m.groups.find((x) => x.name === g)
    if (byName) return byName.value
    const n = Number(g)
    if (Number.isInteger(n) && n > 0) return m.groups[n - 1]?.value
    throw new Error(`No group "${g}" in the pattern`)
  }
  const values = matches.map(pick).filter((v): v is string => v !== undefined)
  return o.unique ? [...new Set(values)] : values
}

export interface SplitOptions {
  /** Treat the separator as plain text, not a pattern. */
  literal: boolean
  trim: boolean
  removeEmpty: boolean
}

export function splitText(text: string, separator: string, flags: string, o: SplitOptions): string[] {
  if (!separator) return [text]
  let parts: string[]
  if (o.literal) parts = text.split(separator)
  else {
    // String.split would splice capture groups into the result; cut at match positions instead.
    const { matches } = findMatches(separator, flags.replace('y', '') + 'g', text, 100_000)
    parts = []
    let at = 0
    for (const m of matches) {
      // An empty match at either end would add an empty first or last part.
      if (m.end === m.index && (m.index === 0 || m.index === text.length)) continue
      parts.push(text.slice(at, m.index))
      at = m.end
    }
    parts.push(text.slice(at))
  }
  if (o.trim) parts = parts.map((p) => p.trim())
  if (o.removeEmpty) parts = parts.filter((p) => p !== '')
  return parts
}

/**
 * Escape text so it matches literally. `pattern` is for a regex field,
 * `js` wraps it as a /literal/, and `string` doubles the backslashes for a
 * quoted string passed to new RegExp() (or Java, C#, Python without r"").
 */
export function escapeRegex(text: string, target: EscapeTarget = 'pattern'): string {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (target === 'js') return `/${escaped.replace(/\//g, '\\/')}/`
  if (target === 'string') return escaped.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return escaped
}
