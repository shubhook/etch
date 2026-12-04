import { describe, expect, it } from 'vitest'
import { bumps, checkRange, compareVersions, describeRange, parseVersion, sortVersions } from './semver.ts'

describe('semver', () => {
  it('parses, with a hint for near misses', () => {
    expect(parseVersion('v1.2.3-beta.1+build.5')).toEqual({ version: '1.2.3-beta.1', major: 1, minor: 2, patch: 3, prerelease: ['beta', 1], build: ['build', '5'] })
    expect(() => parseVersion('1.2')).toThrow(/Closest valid version: 1.2.0/)
  })
  it('bumps every release type', () => {
    expect(Object.fromEntries(bumps('1.2.3', 'rc').map((b) => [b.release, b.version]))).toEqual({
      major: '2.0.0',
      minor: '1.3.0',
      patch: '1.2.4',
      premajor: '2.0.0-rc.0',
      preminor: '1.3.0-rc.0',
      prepatch: '1.2.4-rc.0',
      prerelease: '1.2.4-rc.0',
    })
  })
  it('compares', () => {
    expect(compareVersions('1.2.3', '1.10.0')).toEqual({ order: -1, difference: 'minor' })
    expect(compareVersions('1.0.0+a', '1.0.0+b').order).toBe(0)
  })
  it('checks ranges', () => {
    const r = checkRange('^1.2.0 || 3.x', ['1.1.9', '1.2.0', '1.9.9', '2.0.0', '3.4.0', 'nope', '1.5.0-beta'], false)
    expect(r.normalized).toBe('>=1.2.0 <2.0.0-0||>=3.0.0 <4.0.0-0')
    expect(r.results.filter((x) => x.satisfies).map((x) => x.input)).toEqual(['1.2.0', '1.9.9', '3.4.0'])
    expect([r.min, r.max]).toEqual(['1.2.0', '3.4.0'])
    expect(checkRange('^1.2.0', ['1.5.0-beta'], true).results[0].satisfies).toBe(true)
    expect(describeRange(r.sets)).toEqual(['at least 1.2.0 and below 2.0.0', 'at least 3.0.0 and below 4.0.0'])
    expect(() => checkRange('>>1', [], false)).toThrow()
  })
  it('sorts by precedence', () => {
    expect(sortVersions(['1.10.0', '1.2.0', '1.2.0-rc.1', 'x', '0.9.0'], false)).toEqual({ sorted: ['0.9.0', '1.2.0-rc.1', '1.2.0', '1.10.0'], invalid: ['x'] })
  })
})
