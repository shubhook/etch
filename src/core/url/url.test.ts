import { describe, expect, it } from 'vitest'
import { parseUrl } from './url.ts'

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
