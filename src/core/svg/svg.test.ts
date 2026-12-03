import { describe, expect, it } from 'vitest'
import { DEFAULTS } from '../defaults.ts'
import { decodePermalink, encodePermalink } from '../permalink.ts'
import { crc32, zip } from '../zip.ts'
import * as svgo from 'svgo/browser'
import { encodeIco } from './ico.ts'
import { optimizeSvg } from './optimize.ts'
import { iconSvg, placeholderSvg } from './icon.ts'
import { androidColor, appIconFiles, faviconFiles, faviconHtml } from './iconsets.ts'
import { sheetCss, sheetLayout, symbolSprite, uniqueSlugs } from './sprite.ts'
import { forImage, inspectSvg, nestedSvg, parseLength, parseSvg, svgDataUri, svgSize, toSymbol, trySvg } from './svg.ts'
import { parseXml, XmlError } from './xml.ts'

describe('xml parser', () => {
  it('builds a tree with decoded attributes and text', () => {
    const [root] = parseXml('<?xml version="1.0"?><!DOCTYPE svg><a x="1 &amp; 2"><b/>hi &lt;3<![CDATA[<raw>]]><!-- c --></a>')
    expect(root.type).toBe('element')
    if (root.type !== 'element') return
    expect(root.attrs.x).toBe('1 & 2')
    expect(root.children.map((c) => c.type)).toEqual(['element', 'text', 'text', 'comment'])
    expect(root.children[1]).toEqual({ type: 'text', value: 'hi <3' })
    expect(root.children[2]).toEqual({ type: 'text', value: '<raw>' })
  })

  it('reports where the markup breaks', () => {
    const bad = (src: string) => {
      try {
        parseXml(src)
      } catch (e) {
        if (e instanceof XmlError) return `${e.line}:${e.column} ${e.message}`
        throw e
      }
      return 'ok'
    }
    expect(bad('<svg>\n  <g>\n</svg>')).toBe('3:1 Expected </g> but found </svg>')
    expect(bad('<svg><path d="M0 0"')).toMatch(/Unclosed tag <path>/)
    expect(bad('<svg a="1" a="2"/>')).toMatch(/Duplicate attribute "a"/)
    expect(bad('<svg>')).toBe('1:1 <svg> is never closed')
    expect(bad('hello <svg/>')).toMatch(/Text outside the root/)
  })
})

describe('svg helpers', () => {
  it('works out the rendered size', () => {
    expect(parseLength('24')).toBe(24)
    expect(parseLength('1in')).toBe(96)
    expect(parseLength('100%')).toBeNull()
    const size = (s: string) => svgSize(parseSvg(s).root)
    expect(size('<svg width="10" height="20"/>')).toMatchObject({ width: 10, height: 20, from: 'attributes' })
    expect(size('<svg viewBox="0 0 24 12"/>')).toMatchObject({ width: 24, height: 12, from: 'viewBox' })
    expect(size('<svg width="48" viewBox="0 0 24 12"/>')).toMatchObject({ width: 48, height: 24 })
    expect(size('<svg width="100%"/>')).toMatchObject({ width: 300, height: 150, from: 'default' })
  })

  it('adds namespaces and sizes for <img> use', () => {
    const svg = parseSvg('<svg width="10" height="10"><use xlink:href="#a"/></svg>')
    const out = forImage(svg, { width: 40, height: 40 })
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(out).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"')
    expect(out).toContain('width="40"')
    expect(out).toContain('viewBox="0 0 10 10"')
    expect(out.endsWith('<use xlink:href="#a"/></svg>')).toBe(true)
  })

  it('nests an SVG in a box', () => {
    const out = nestedSvg(parseSvg('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0"/></svg>'), { x: 4, y: 4, width: 16, height: 16 })
    expect(out).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" x="4" y="4" width="16" height="16"><path d="M0 0"/></svg>')
  })

  it('turns an SVG into a symbol with prefixed ids', () => {
    const svg = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="currentColor"><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use href="#g"/></svg>')
    expect(toSymbol(svg, 'icon-a')).toBe(
      '<symbol id="icon-a" viewBox="0 0 24 24" fill="none" stroke="currentColor"><defs><linearGradient id="icon-a-g"/></defs><rect fill="url(#icon-a-g)"/><use href="#icon-a-g"/></symbol>',
    )
  })

  it('inspects structure, colors and pitfalls', () => {
    const info = inspectSvg(parseSvg('<svg width="10" height="10"><title>Hi</title><g id="a"><rect fill="#F00" style="stroke: blue"/><text font-family="Inter">x</text></g><script/></svg>'))
    expect(info.elements).toBe(6)
    expect(info.depth).toBe(3)
    expect(info.title).toBe('Hi')
    expect(info.ids).toEqual(['a'])
    expect(info.colors).toEqual(['#f00', 'blue'])
    expect(info.fonts).toEqual(['Inter'])
    expect(info.warnings.join(' ')).toMatch(/scripts/)
    expect(info.warnings.join(' ')).toMatch(/viewBox/)
  })

  it('rejects markup that is not an SVG', () => {
    expect(trySvg('<div/>').error?.message).toMatch(/not <svg>/)
    expect(trySvg('').error?.message).toMatch(/No <svg>/)
  })

  it('makes compact data URIs', () => {
    expect(svgDataUri('<svg fill="#000">\n  é</svg>')).toBe('data:image/svg+xml,%3Csvg fill=%22%23000%22%3E %C3%A9%3C/svg%3E')
    expect(() => svgDataUri('<svg>😀</svg>')).not.toThrow()
  })
})

describe('icons', () => {
  it('draws text icons with escaped text', () => {
    const svg = iconSvg({ kind: 'text', text: '<&>', font: 'mono', weight: 700, color: '#fff', size: 50 }, { size: 32, shape: 'circle', bg: '#000', box: 1 })
    expect(svg).toContain('<circle cx="16" cy="16" r="16" fill="#000"/>')
    expect(svg).toContain('&lt;&amp;&gt;</text>')
    expect(svg).toContain('font-size="16"')
    expect(() => parseSvg(svg)).not.toThrow()
  })

  it('fits an SVG into the padded box', () => {
    const svg = iconSvg({ kind: 'svg', svg: parseSvg('<svg viewBox="0 0 10 10"/>') }, { size: 100, shape: 'none', bg: '#fff', box: 0.8, contentScale: 0.5 })
    expect(svg).toContain('x="30" y="30" width="40" height="40"')
  })

  it('draws placeholders', () => {
    const svg = placeholderSvg({ width: 300, height: 100, bg: '#eee', fg: '#999', text: '', font: 'sans', textSize: 100 })
    expect(svg).toContain('300 × 100</text>')
    expect(() => parseSvg(svg)).not.toThrow()
  })

  it('plans favicon and app icon files', () => {
    expect(faviconFiles({ shape: 'rounded', vector: false, appName: '', bg: '#000' }).map((f) => f.path)).not.toContain('icon.svg')
    expect(faviconHtml({ vector: true })).toContain('icon.svg')
    const all = appIconFiles({ ios: true, android: true, pwa: true, bg: '#123' }).map((f) => f.path)
    expect(all).toContain('ios/AppIcon.appiconset/AppIcon-1024.png')
    expect(all).toContain('android/res/mipmap-xxxhdpi/ic_launcher_foreground.png')
    expect(all).toContain('web/icon-maskable-512.png')
    expect(appIconFiles({ ios: false, android: false, pwa: true, bg: '#fff' })).toHaveLength(4)
    expect(androidColor('#11223380')).toBe('#80112233')
    expect(androidColor('#abc')).toBe('#AABBCC')
  })
})

describe('sprites', () => {
  it('slugs names without collisions', () => {
    expect(uniqueSlugs(['Arrow Left.svg', 'arrow-left.png', '1.svg'])).toEqual(['arrow-left', 'arrow-left-2', 'i-1'])
  })

  it('builds a symbol sprite', () => {
    const out = symbolSprite([{ id: 'icon-a', svg: parseSvg('<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>') }])
    expect(out).toContain('<symbol id="icon-a" viewBox="0 0 24 24"><path d="M0 0"/></symbol>')
  })

  it('lays out a sheet and its CSS', () => {
    const layout = sheetLayout(['a', 'b', 'c', 'd', 'e'], { cell: 16, gap: 2, columns: 0 })
    expect(layout).toMatchObject({ columns: 3, rows: 2, width: 52, height: 34 })
    expect(layout.tiles[4]).toEqual({ id: 'e', x: 18, y: 18 })
    const css = sheetCss(layout, { prefix: 'ic', cell: 16, file: 'sprite.png', retina: true })
    expect(css).toContain('background-size: 52px 34px;')
    expect(css).toContain('.ic-e { background-position: -18px -18px; }')
    expect(css).toContain('.ic-a { background-position: 0 0; }')
  })
})

describe('ico and zip', () => {
  it('writes an ico directory', () => {
    const ico = encodeIco([
      { size: 16, png: new Uint8Array([1, 2, 3]) },
      { size: 256, png: new Uint8Array([4]) },
    ])
    const v = new DataView(ico.buffer)
    expect(v.getUint16(2, true)).toBe(1)
    expect(v.getUint16(4, true)).toBe(2)
    expect(ico[6]).toBe(16)
    expect(ico[22]).toBe(0) // 256 is stored as 0
    expect(v.getUint32(6 + 12, true)).toBe(38)
    expect([...ico.slice(38)]).toEqual([1, 2, 3, 4])
  })

  it('writes a stored zip', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    const out = zip([{ name: 'a/b.txt', data: 'hello' }], new Date(2026, 0, 2, 3, 4, 6))
    const v = new DataView(out.buffer)
    expect(v.getUint32(0, true)).toBe(0x04034b50)
    expect(new TextDecoder().decode(out.slice(30, 37))).toBe('a/b.txt')
    expect(new TextDecoder().decode(out.slice(37, 42))).toBe('hello')
    const end = out.length - 22
    expect(v.getUint32(end, true)).toBe(0x06054b50)
    expect(v.getUint16(end + 10, true)).toBe(1)
  })
})

describe('links', () => {
  it('round-trips and sanitizes group J state', () => {
    const link = decodePermalink(encodePermalink({ tool: 'favicon', state: { ...DEFAULTS.favicon, bg: 'url(evil)', shape: 'blob' as never, padding: 999 } }))
    expect(link?.tool).toBe('favicon')
    if (link?.tool !== 'favicon') return
    expect(link.state.bg).toBe(DEFAULTS.favicon.bg)
    expect(link.state.shape).toBe(DEFAULTS.favicon.shape)
    expect(link.state.padding).toBe(40)
  })
})

describe('optimizer', () => {
  const opts = { precision: 3, multipass: true, pretty: false, removeDimensions: false, keepIds: false }

  it('shrinks the sample and keeps it a valid SVG', () => {
    const input = DEFAULTS.svgo.input
    const out = optimizeSvg(svgo, input, opts)
    expect(out.error).toBeNull()
    expect(out.text.length).toBeLessThan(input.length * 0.75)
    expect(out.text).not.toContain('<!--')
    expect(out.text).toContain('viewBox="0 0 96 96"')
    expect(() => parseSvg(out.text)).not.toThrow()
  })

  it('applies the switches', () => {
    const input = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><defs><linearGradient id="longName"/></defs><rect width="24" height="24" fill="url(#longName)"/></svg>'
    expect(optimizeSvg(svgo, input, opts).text).not.toContain('longName')
    expect(optimizeSvg(svgo, input, { ...opts, keepIds: true }).text).toContain('longName')
    expect(optimizeSvg(svgo, input, { ...opts, removeDimensions: true }).text).not.toContain('width="24"')
    expect(optimizeSvg(svgo, input, { ...opts, pretty: true }).text).toContain('\n')
  })

  it('reports parse errors with a position', () => {
    const out = optimizeSvg(svgo, '<svg>\n<g></svg>', opts)
    expect(out.text).toBe('')
    expect(out.error?.line).toBe(2)
  })
})
