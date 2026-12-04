import { describe, expect, it } from 'vitest'
import { parseGithubUrl } from './github.ts'
import { buildQuery, buildUtmUrl, cleanUrl, parseUrl, queryEntries, queryToObject, readUtm } from './url.ts'

describe('url parser', () => {
  it('splits a URL into parts', () => {
    const p = parseUrl('https://user:p%40ss@xn--mnchen-3ya.de:8443/a/b%20c?q=1&q=2&x=#top')
    expect(p).toMatchObject({
      protocol: 'https:',
      username: 'user',
      password: 'p@ss',
      hostname: 'xn--mnchen-3ya.de',
      unicodeHost: 'münchen.de',
      port: '8443',
      effectivePort: '8443',
      segments: ['a', 'b c'],
      hash: '#top',
      tld: 'de',
    })
    expect(p.params).toEqual([
      { key: 'q', value: '1' },
      { key: 'q', value: '2' },
      { key: 'x', value: '' },
    ])
    expect(parseUrl('example.com/x').effectivePort).toBe('443')
    expect(() => parseUrl('http://')).toThrow()
  })
})

describe('url cleaner', () => {
  const o = { mode: 'tracking', removeHash: false, extra: '' } as const
  it('drops tracking parameters and keeps the rest', () => {
    const r = cleanUrl('https://shop.example/item?id=7&utm_source=x&fbclid=abc&color=red#reviews', o)
    expect(r.output).toBe('https://shop.example/item?id=7&color=red#reviews')
    expect(r.removed).toEqual(['utm_source', 'fbclid'])
  })
  it('leaves clean URLs untouched and supports other modes', () => {
    const clean = 'https://example.com/a?b=c%20d'
    expect(cleanUrl(clean, o).output).toBe(clean)
    expect(cleanUrl('https://e.com/?utm_medium=x&gclid=1', { ...o, mode: 'utm' }).output).toBe('https://e.com/?gclid=1')
    expect(cleanUrl('https://e.com/p?a=1&b=2#h', { ...o, mode: 'all', removeHash: true }).output).toBe('https://e.com/p')
    expect(cleanUrl('https://e.com/?ref=hn&a=1', { ...o, extra: 'ref' }).output).toBe('https://e.com/?a=1')
    expect(cleanUrl('nope', o).error).toBeTruthy()
  })
})

describe('utm builder', () => {
  it('adds utm parameters, replacing old ones', () => {
    const r = buildUtmUrl('https://etch.dev/?ref=a&utm_source=old', { source: 'Newsletter', medium: 'email', campaign: 'spring sale', term: '', content: '', id: '' }, true)
    expect(r.url).toBe('https://etch.dev/?ref=a&utm_source=newsletter&utm_medium=email&utm_campaign=spring+sale')
    expect(r.warnings).toEqual(['utm_campaign has spaces; consider - or _ instead'])
    expect(readUtm(r.url)).toEqual({ source: 'newsletter', medium: 'email', campaign: 'spring sale' })
  })
})

describe('query strings', () => {
  it('parses into entries and nested objects', () => {
    const e = queryEntries('https://x.dev/s?q=a+b&tag=1&tag=2&user[name]=ada&user[langs][]=en&n=3&ok=true#h')
    expect(e[0]).toEqual({ key: 'q', value: 'a b' })
    expect(queryToObject(e, true)).toEqual({ q: 'a b', tag: [1, 2], user: { name: 'ada', langs: ['en'] }, n: 3, ok: true })
    expect(queryToObject(queryEntries('n=007'), true)).toEqual({ n: '007' })
    expect(queryToObject(queryEntries('__proto__[x]=1'), false)).toEqual({})
  })
  it('builds with array formats and space encoding', () => {
    const v = { q: 'a b', tags: ['x', 'y'], f: { min: 1 }, e: '' }
    const o = { arrayFormat: 'repeat', plusSpaces: false, sort: false, skipEmpty: false } as const
    expect(buildQuery(v, o)).toBe('q=a%20b&tags=x&tags=y&f[min]=1&e=')
    expect(buildQuery(v, { ...o, arrayFormat: 'brackets', plusSpaces: true, skipEmpty: true })).toBe('q=a+b&tags[]=x&tags[]=y&f[min]=1')
    expect(buildQuery(v, { ...o, arrayFormat: 'comma', sort: true })).toBe('e=&f[min]=1&q=a%20b&tags=x%2Cy')
    expect(() => buildQuery([1], o)).toThrow()
  })
})

describe('github urls', () => {
  it('reads blob links with lines', () => {
    const g = parseGithubUrl('https://github.com/vitejs/vite/blob/main/packages/vite/package.json#L10-L20')
    expect(g).toMatchObject({ kind: 'blob', owner: 'vitejs', repo: 'vite', ref: 'main', path: 'packages/vite/package.json', lines: '10–20' })
    expect(g.links.find((l) => l.label === 'Raw')?.url).toBe('https://raw.githubusercontent.com/vitejs/vite/main/packages/vite/package.json')
  })
  it('reads clone URLs, shorthand, raw and PR links', () => {
    expect(parseGithubUrl('git@github.com:owner/repo.git')).toMatchObject({ kind: 'repo', owner: 'owner', repo: 'repo' })
    expect(parseGithubUrl('owner/repo')).toMatchObject({ kind: 'repo', owner: 'owner', repo: 'repo' })
    expect(parseGithubUrl('https://raw.githubusercontent.com/o/r/refs/heads/dev/src/a.ts')).toMatchObject({ kind: 'raw', ref: 'dev', path: 'src/a.ts' })
    expect(parseGithubUrl('https://github.com/o/r/pull/42/files')).toMatchObject({ kind: 'pull', number: 42, rest: 'files' })
    expect(parseGithubUrl('https://github.com/o/r/commit/abc1234')).toMatchObject({ kind: 'commit', sha: 'abc1234' })
    expect(parseGithubUrl('https://github.com/o/r/releases/tag/v1.2.0')).toMatchObject({ kind: 'release', ref: 'v1.2.0' })
    expect(parseGithubUrl('https://api.github.com/repos/o/r/issues/5')).toMatchObject({ kind: 'issue', number: 5 })
    expect(parseGithubUrl('github.com/octocat')).toMatchObject({ kind: 'user', owner: 'octocat', repo: null })
  })
})
