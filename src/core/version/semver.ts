// Semantic versions with the official `semver` package. Each function is
// imported on its own so the bundle only carries what the tool uses.

import SemVer from 'semver/classes/semver.js'
import Range from 'semver/classes/range.js'
import coerce from 'semver/functions/coerce.js'
import compare from 'semver/functions/compare.js'
import diff from 'semver/functions/diff.js'
import inc from 'semver/functions/inc.js'
import satisfies from 'semver/functions/satisfies.js'

export const RELEASES = ['major', 'minor', 'patch', 'premajor', 'preminor', 'prepatch', 'prerelease'] as const
export type Release = (typeof RELEASES)[number]

export interface ParsedVersion {
  version: string
  major: number
  minor: number
  patch: number
  prerelease: (string | number)[]
  build: string[]
}

/** Accepts a leading v or = ("v1.2.3"). Throws with a suggestion when it isn't valid. */
export function parseVersion(input: string): ParsedVersion {
  const raw = input.trim()
  if (!raw) throw new Error('Enter a version, e.g. 1.4.2')
  let v: SemVer
  try {
    v = new SemVer(raw, { loose: true })
  } catch {
    const near = coerce(raw)
    throw new Error(`"${raw}" is not a valid semantic version${near ? `. Closest valid version: ${near.version}` : ''}`)
  }
  return { version: v.version, major: v.major, minor: v.minor, patch: v.patch, prerelease: [...v.prerelease], build: [...v.build] }
}

/** The next version for every release type. `preid` names pre-releases ("beta" → 2.0.0-beta.0). */
export function bumps(version: string, preid: string): { release: Release; version: string }[] {
  const id = preid.trim() || undefined
  return RELEASES.map((release) => ({ release, version: inc(version, release, { loose: true }, id) ?? '' }))
}

export interface Comparison {
  /** -1 when a < b, 0 when equal (build metadata ignored), 1 when a > b. */
  order: -1 | 0 | 1
  /** The most significant part that differs, e.g. "minor" or "prerelease". */
  difference: string | null
}

export function compareVersions(a: string, b: string): Comparison {
  const x = parseVersion(a).version
  const y = parseVersion(b).version
  return { order: compare(x, y), difference: diff(x, y) }
}

export interface RangeCheck {
  /** The range as plain comparators, e.g. ">=1.2.3 <2.0.0-0". Sets are joined with "||". */
  normalized: string
  /** One entry per alternative (|| part), each a list of comparators. */
  sets: string[][]
  results: { input: string; version: string | null; satisfies: boolean }[]
  /** Highest and lowest listed versions in the range. */
  max: string | null
  min: string | null
}

export function checkRange(range: string, versions: string[], includePrerelease: boolean): RangeCheck {
  const opts = { loose: true, includePrerelease }
  let r: Range
  try {
    r = new Range(range.trim() || '*', opts)
  } catch {
    throw new Error(`"${range.trim()}" is not a valid range`)
  }
  const results = versions.map((input) => {
    let version: string | null = null
    try {
      version = new SemVer(input.trim(), { loose: true }).version
    } catch {
      /* listed as invalid */
    }
    return { input: input.trim(), version, satisfies: version !== null && satisfies(version, r, opts) }
  })
  const matching = results.filter((x) => x.satisfies).map((x) => x.version!).sort(compare)
  return {
    normalized: r.range || '*',
    sets: r.set.map((set) => set.map((c) => c.value || '*')),
    results,
    max: matching.at(-1) ?? null,
    min: matching[0] ?? null,
  }
}

/** Valid versions sorted by precedence (ascending), then the invalid lines unchanged. */
export function sortVersions(lines: string[], descending: boolean): { sorted: string[]; invalid: string[] } {
  const valid: { line: string; v: string }[] = []
  const invalid: string[] = []
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    try {
      valid.push({ line, v: new SemVer(line, { loose: true }).version })
    } catch {
      invalid.push(line)
    }
  }
  valid.sort((a, b) => compare(a.v, b.v) * (descending ? -1 : 1))
  return { sorted: valid.map((x) => x.line), invalid }
}

/** Plain-English reading of a range's comparator sets. */
export function describeRange(sets: string[][]): string[] {
  const word: Record<string, string> = { '>=': 'at least', '>': 'above', '<=': 'at most', '<': 'below', '=': 'exactly' }
  return sets.map((set) => {
    if (set.length === 1 && set[0] === '*') return 'any version'
    return set
      .map((c) => {
        const m = /^(>=|<=|>|<|=)?(.+)$/.exec(c)!
        // "<2.0.0-0" means below every 2.0.0 pre-release, i.e. below 2.0.0.
        const v = m[2].replace(/-0$/, '')
        return `${word[m[1] ?? '='] ?? m[1]} ${v}`
      })
      .join(' and ')
  })
}
