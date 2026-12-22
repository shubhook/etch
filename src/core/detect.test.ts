import { expect, it } from 'vitest'
import { DEFAULTS } from './defaults.ts'
import { anyText, detect } from './detect.ts'

const first = (text: string) => detect(text)[0]?.tool

it('names the tool for each kind of text', () => {
  expect(first(DEFAULTS.curlconv.input)).toBe('curlconv')
  expect(first(DEFAULTS.jwt.token)).toBe('jwt')
  expect(first('Bearer ' + DEFAULTS.jwt.token)).toBe('jwt')
  expect(first(DEFAULTS.svgo.input)).toBe('svgo')
  expect(first(DEFAULTS.html.input)).toBe('html')
  expect(first(DEFAULTS.css.input)).toBe('css')
  expect(first(DEFAULTS.sql.input)).toBe('sql')
  expect(first(DEFAULTS.json.input)).toBe('json')
  expect(first('[1, 2]')).toBe('json')
  for (const c of ['#fff', '#3b82f6', 'rgb(59 130 246)', 'oklch(62% 0.19 260)']) expect(first(c)).toBe('color')
  for (const c of ['1767225600', '1767225600000', '2026-01-01', '2026-01-01T00:00:00Z']) expect(first(c)).toBe('timestamp')
  for (const c of ['*/15 9-17 * * 1-5', '0 0 1 */3 *', '0 9 * * MON-FRI']) expect(first(c)).toBe('cron')
  expect(first('https://example.com/a?b=1')).toBe('webshot')
})

it('leaves plain words to the search', () => {
  for (const w of ['json', 'qr code', 'hash', 'color picker', '#tag', 'image tools to use now', '12', 'a - b - c', 'select a color']) expect(detect(w)).toEqual([])
})

it('puts the text in a field each tool has', () => {
  const all = [...anyText('x'), ...[DEFAULTS.json.input, DEFAULTS.svgo.input, '#fff', 'https://a.b', '* * * * *', '1767225600', DEFAULTS.jwt.token].flatMap(detect)]
  for (const s of all) for (const key of Object.keys(s.preset)) expect(DEFAULTS[s.tool]).toHaveProperty(key)
})
