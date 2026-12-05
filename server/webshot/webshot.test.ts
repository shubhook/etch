import { describe, expect, it } from 'vitest'
import { frameHtml, frameSize } from './frame.ts'
import { checkPublicUrl, isPrivateAddress } from './guard.ts'
import { CaptureRequest, resolveStyle, STYLE_PRESETS } from './options.ts'

describe('isPrivateAddress', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', '::ffff:10.0.0.1'])(
    'refuses %s',
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  )
  it.each(['140.82.112.3', '8.8.8.8', '172.32.0.1', '2606:4700::1111'])('allows %s', (ip) => expect(isPrivateAddress(ip)).toBe(false))
})

describe('checkPublicUrl', () => {
  it('refuses other schemes, credentials and local hosts', async () => {
    await expect(checkPublicUrl('file:///etc/passwd')).rejects.toThrow(/http/)
    await expect(checkPublicUrl('https://u:p@example.com')).rejects.toThrow(/credentials/)
    await expect(checkPublicUrl('http://localhost:3000')).rejects.toThrow(/not a public host/)
    await expect(checkPublicUrl('http://127.0.0.1/')).rejects.toThrow(/private/)
    await expect(checkPublicUrl('nope')).rejects.toThrow(/Not a URL/)
  })
})

describe('options', () => {
  it('fills defaults', () => {
    const r = CaptureRequest.parse({ url: 'https://example.com' })
    expect(r).toMatchObject({ select: 'auto', width: 1280, theme: 'light', margin: 12, style: 'x-post', scale: 2 })
  })
  it('rejects unknown fields and bad values', () => {
    expect(() => CaptureRequest.parse({ url: 'https://example.com', zoom: 2 })).toThrow()
    expect(() => CaptureRequest.parse({ url: 'https://example.com', style: { chrome: 'tv' } })).toThrow()
  })
  it('resolves styles and fills the URL bar from the page', () => {
    const page = new URL('https://github.com/a/b/issues/1#x')
    expect(resolveStyle('none', page)).toBeNull()
    expect(resolveStyle('x-post', page)).toMatchObject({ aspect: '16:9', chrome: 'browser', url: 'github.com/a/b/issues/1' })
    expect(resolveStyle({ preset: 'clean', padding: 10 }, page)).toMatchObject({ ...STYLE_PRESETS.clean, padding: 10, url: 'github.com/a/b/issues/1' })
    expect(resolveStyle({ preset: 'none' }, page)).toMatchObject({ chrome: 'none' })
  })
})

describe('frame', () => {
  const style = { ...STYLE_PRESETS['x-post'], url: 'example.com' }
  it('pads the card and grows to the aspect ratio', () => {
    // 900 + 2 * 64 padding = 1028 wide; 16:9 of that is 578.25 tall, more than 200 + 48 bar + 128.
    expect(frameSize(style, { width: 900, height: 200 })).toEqual({ width: 1028, height: 579 })
    expect(frameSize({ ...style, aspect: 'auto', chrome: 'none' }, { width: 100, height: 50 })).toEqual({ width: 228, height: 178 })
  })
  it('escapes the URL bar text', () => {
    const html = frameHtml({ ...style, url: '<img src=x onerror=alert(1)>' }, { src: 'data:,', width: 10, height: 10 })
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&#60;img')
  })
})
