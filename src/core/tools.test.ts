import { describe, expect, it } from 'vitest'
import { csvToJson, jsonToCsv } from './data/csv-json.ts'
import { parseCsv, toCsv } from './data/csv.ts'
import { DEFAULTS } from './defaults.ts'
import { parseTime, relative } from './dev/timestamp.ts'
import { hideSecretHeaders, hideSecretsInUrl } from './http/request.ts'
import { fitWidth, formatBytes } from './image.ts'
import { decodePermalink, encodePermalink } from './permalink.ts'
import { qrModules, qrSvg } from './qr.ts'
import { markdownPage, markdownToHtml } from './text/markdown.ts'

describe('timestamp', () => {
  it('tells the unit from the size', () => {
    const ms = Date.UTC(2026, 0, 1)
    expect(parseTime('1767225600')).toEqual({ ms, kind: 'seconds' })
    expect(parseTime('1767225600000')).toEqual({ ms, kind: 'milliseconds' })
    expect(parseTime('1767225600000000')).toEqual({ ms, kind: 'microseconds' })
    expect(parseTime('1767225600000000000')).toEqual({ ms, kind: 'nanoseconds' })
    expect(parseTime('2026-01-01T00:00:00Z')).toEqual({ ms, kind: 'date' })
    expect(parseTime('-1').ms).toBe(-1000)
    expect(parseTime('1767225600002999999').ms).toBe(1767225600002)
    expect(parseTime('-1767225600000000001').ms).toBe(-1767225600001)
  })
  it('refuses other text', () => {
    expect(() => parseTime('soon')).toThrow('Not a Unix time')
    expect(() => parseTime('')).toThrow('Not a Unix time')
  })
  it('says how far away a time is', () => {
    expect(relative(0, 3 * 86_400_000)).toBe('3 days ago')
    expect(relative(7_200_000, 0)).toBe('in 2 hours')
    expect(relative(0, 0)).toBe('now')
  })
})

describe('csv and json', () => {
  it('quotes only what needs it and reads it back', () => {
    const rows = [['a', 'b'], ['x,y', 'say "hi"'], ['line\nbreak', '1']]
    expect(parseCsv(toCsv(rows), ',')).toEqual(rows)
  })
  it('keys rows by the header', () => {
    expect(csvToJson('id,name\n1,Ada').records).toEqual([{ id: 1, name: 'Ada' }])
    expect(csvToJson('id;name\n1;Ada', ';', false).records).toEqual([{ id: '1', name: 'Ada' }])
  })
  it('preserves large integers and ignores inherited fields', () => {
    expect(csvToJson('id\n9007199254740993').records).toEqual([{ id: '9007199254740993' }])
    expect(jsonToCsv('[{"constructor":"a"},{}]').rows).toEqual([['a'], [null]])
  })
  it('refuses repeated columns', () => {
    expect(() => csvToJson('id,id\n1,2')).toThrow('Two columns are named "id"')
  })
})

describe('image', () => {
  it('fits a width and never enlarges', () => {
    expect(fitWidth({ width: 1000, height: 500 }, 300)).toEqual({ width: 300, height: 150 })
    expect(fitWidth({ width: 200, height: 100 }, 300)).toEqual({ width: 200, height: 100 })
    expect(fitWidth({ width: 200, height: 100 }, 0)).toEqual({ width: 200, height: 100 })
    expect(fitWidth({ width: 4000, height: 1 }, 10).height).toBe(1)
  })
  it('formats sizes', () => {
    expect([formatBytes(999), formatBytes(1500), formatBytes(45_000), formatBytes(2_500_000)]).toEqual(['999 B', '1.5 KB', '45 KB', '2.50 MB'])
  })
})

describe('qr', () => {
  it('makes a square code with finder patterns', () => {
    const m = qrModules('hi', 'L')
    expect(m.length).toBe(21)
    expect(m[0].slice(0, 7).every(Boolean)).toBe(true)
  })
  it('draws the margin into the view box', () => {
    expect(qrSvg({ text: 'hi', level: 'L', margin: 4, fg: '#000000', bg: '#ffffff', size: 200 })).toContain('viewBox="0 0 29 29"')
  })
  it('says when the text is too long', () => {
    expect(() => qrModules('x'.repeat(4000), 'H')).toThrow('too long')
  })
})

describe('markdown', () => {
  it('reads GitHub tables', () => {
    expect(markdownToHtml('|a|b|\n|-|-|\n|1|2|')).toContain('<td>1</td>')
  })
  it('blocks scripts in the preview page', () => {
    expect(markdownPage('<script>x</script>')).toContain("default-src 'none'")
  })
})

it('drops secret header values and keeps the rest', () => {
  expect(hideSecretHeaders('Authorization: Bearer x\nAccept: */*\nX-Api-Key: 1\nCookie: a=b')).toBe('Authorization:\nAccept: */*\nX-Api-Key:\nCookie:')
})

it('drops credentials from request URLs and keeps the rest', () => {
  expect(hideSecretsInUrl('https://ada:pw@api.dev/v1?access_token=x&author=ada&page=2#top')).toBe('https://api.dev/v1?access_token=&author=ada&page=2#top')
  expect(hideSecretsInUrl('api.dev/a@b?key=1')).toBe('api.dev/a@b?key=')
})

it.each(['image', 'qr', 'markdown', 'csv', 'timestamp'] as const)('%s links open with the same settings', (tool) => {
  const state = DEFAULTS[tool]
  expect(decodePermalink(encodePermalink({ tool, state } as Parameters<typeof encodePermalink>[0]))).toMatchObject({ tool, state })
})
