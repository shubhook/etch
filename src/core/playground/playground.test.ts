import LZString from 'lz-string'
import { describe, expect, it } from 'vitest'
import { DEFAULTS } from '../defaults.ts'
import { decodePermalink, encodePermalink, normalizeState } from '../permalink.ts'
import {
  buildPlaygroundDoc,
  escapeScript,
  escapeStyle,
  exportPlaygroundDoc,
  locateLine,
  MESSAGE_LIMIT,
  PLAYGROUND_CSP,
  runtimeSource,
  SANDBOX_NO_SCRIPTS,
  SANDBOX_SCRIPTS,
} from './sandbox.ts'
import { WEB_STARTERS } from './starters.ts'

const lineOf = (doc: string, needle: string) => doc.slice(0, doc.indexOf(needle)).split('\n').length

describe('sandbox policy', () => {
  it('blocks every way to load from the network', () => {
    expect(PLAYGROUND_CSP).toContain("default-src 'none'")
    expect(PLAYGROUND_CSP).toContain("connect-src 'none'")
    expect(PLAYGROUND_CSP).toContain("worker-src 'none'")
    expect(PLAYGROUND_CSP).toContain("frame-src 'none'")
    expect(PLAYGROUND_CSP).toContain("form-action 'none'")
    // No directive names a host, a scheme other than data:/blob:, or 'self'.
    expect(PLAYGROUND_CSP).not.toMatch(/https?:|\*|'self'|wss?:/)
  })

  it('never pairs allow-scripts with allow-same-origin', () => {
    expect(SANDBOX_SCRIPTS).toBe('allow-scripts')
    expect(SANDBOX_NO_SCRIPTS).toBe('')
  })

  it('puts the policy first, before the runtime and any page code', () => {
    for (const scripts of [true, false]) {
      const { doc } = buildPlaygroundDoc({ html: '<img src="https://x.test/a.png">', css: 'a{}', js: 'fetch("https://x.test")' }, { token: 'abc', scripts })
      const csp = doc.indexOf('Content-Security-Policy')
      expect(csp).toBeGreaterThan(0)
      expect(doc.indexOf('<script')).toSatisfy((i: number) => i === -1 || i > csp)
      expect(doc.indexOf('<style')).toBeGreaterThan(csp)
      expect(doc.indexOf('<img')).toBeGreaterThan(csp)
      expect(doc.slice(0, csp)).toBe('<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="')
    }
  })

  it('leaves scripts out of documents that never run them', () => {
    const { doc, lines } = buildPlaygroundDoc({ html: '<p>hi</p>', css: 'p{}', js: 'alert(1)' }, { token: 't', scripts: false })
    expect(doc).not.toContain('<script')
    expect(doc).not.toContain('alert(1)')
    expect(lines.js).toBeUndefined()
  })
})

describe('escaping', () => {
  it('keeps page code inside its element', () => {
    expect(escapeScript('const s = "</script><b>x"')).toBe('const s = "<\\/script><b>x"')
    expect(escapeScript('x = "</SCRIPT >"')).toBe('x = "<\\/SCRIPT >"')
    expect(escapeScript("'<!--'")).toBe("'<\\!--'")
    expect(escapeStyle('a::after{content:"</style>"}')).toBe('a::after{content:"<\\/style>"}')
    const { doc } = buildPlaygroundDoc({ js: 'console.log("</script><img src=x>")' }, { token: 't', scripts: true })
    // Only the runtime's and the page's own closing tags remain.
    expect(doc.match(/<\/script>/g)).toHaveLength(2)
  })

  it('keeps an odd token inert in the runtime', () => {
    expect(runtimeSource('"</script>')).toContain('var TOKEN = "\\"\\u003c/script>";')
  })
})

describe('line mapping', () => {
  it('maps document lines back to each section', () => {
    const source = { html: '<p>one</p>\n<p>two</p>', css: 'a {}\nb {}\nc {}', js: 'let a = 1\nthrow new Error("x")\n' }
    const { doc, lines } = buildPlaygroundDoc(source, { token: 't', scripts: true })
    expect(locateLine(lines, lineOf(doc, 'throw new Error'))).toEqual({ section: 'js', line: 2 })
    expect(locateLine(lines, lineOf(doc, '<p>two</p>'))).toEqual({ section: 'html', line: 2 })
    expect(locateLine(lines, lineOf(doc, 'c {}'))).toEqual({ section: 'css', line: 3 })
    expect(locateLine(lines, 1)).toBeNull()
  })
})

describe('export', () => {
  it('writes a plain standalone page without the sandbox runtime', () => {
    const out = exportPlaygroundDoc({ html: '<h1>Hi</h1>', css: 'h1 { color: red }', js: 'console.log(1)' }, 'A <b> page')
    expect(out).toContain('<title>A &lt;b&gt; page</title>')
    expect(out).toContain('    h1 { color: red }')
    expect(out).toContain('    <h1>Hi</h1>')
    expect(out).toContain('    console.log(1)')
    expect(out).not.toContain('Content-Security-Policy')
    expect(out).not.toContain('etch')
  })
})

/** Runs the runtime against a stub window and returns what it posts. */
function runRuntime(body: (env: { console: Record<string, (...a: unknown[]) => void>; listeners: Record<string, (e: unknown) => void> }) => void) {
  const posted: Record<string, unknown>[] = []
  const listeners: Record<string, (e: unknown) => void> = {}
  const win: Record<string, unknown> = { addEventListener: (t: string, f: (e: unknown) => void) => (listeners[t] = f) }
  const doc = { addEventListener: (t: string, f: (e: unknown) => void) => (listeners[`doc:${t}`] = f) }
  const fakeConsole: Record<string, (...a: unknown[]) => void> = Object.fromEntries(['log', 'info', 'warn', 'error', 'debug'].map((k) => [k, () => {}]))
  const parent = { postMessage: (m: Record<string, unknown>) => posted.push(m) }
  class FakeErrorEvent {
    message: string
    error: unknown
    lineno: number
    colno: number
    constructor(message: string, error: unknown, lineno: number, colno: number) {
      this.message = message
      this.error = error
      this.lineno = lineno
      this.colno = colno
    }
  }
  new Function('window', 'document', 'console', 'parent', 'performance', 'ErrorEvent', runtimeSource('tok'))(
    win,
    doc,
    fakeConsole,
    parent,
    { now: () => 0 },
    FakeErrorEvent,
  )
  listeners.FakeErrorEvent = FakeErrorEvent as unknown as (e: unknown) => void
  body({ console: fakeConsole, listeners })
  return { posted, win, FakeErrorEvent }
}

describe('runtime', () => {
  it('forwards console output, formatted', () => {
    const { posted } = runRuntime(({ console }) => {
      const cyclic: Record<string, unknown> = { a: 1 }
      cyclic.self = cyclic
      console.log('hi', 2, { b: [1, 'x', null] }, cyclic)
      console.warn(new Map([['k', 1]]), new Set([1]), undefined, 10n)
      console.info(function named() {}, [1, [2, [3, [4]]]])
    })
    expect(posted[0]).toEqual({ type: 'ready', etch: 'tok' })
    expect(posted[1]).toEqual({ type: 'log', level: 'log', text: 'hi 2 { b: [1, "x", null] } { a: 1, self: [Circular] }', etch: 'tok' })
    expect(posted[2]).toMatchObject({ level: 'warn', text: 'Map(1) {"k" => 1} Set(1) {1} undefined 10n' })
    expect(posted[3]).toMatchObject({ level: 'info', text: 'ƒ named() [1, [2, [3, [Array(1)]]]]' })
  })

  it('reports uncaught errors with their line', () => {
    const { posted } = runRuntime(({ listeners }) => {
      const E = listeners.FakeErrorEvent as unknown as new (...a: unknown[]) => unknown
      listeners.error(new E('boom', new TypeError('x is not a function'), 12, 5))
    })
    expect(posted.at(-1)).toEqual({ type: 'error', text: 'TypeError: x is not a function', line: 12, col: 5, etch: 'tok' })
  })

  it('reports blocked requests and turns alert into a log line', () => {
    const { posted, win } = runRuntime(({ listeners }) => {
      listeners['doc:securitypolicyviolation']({ blockedURI: 'https://x.test/api', effectiveDirective: 'connect-src' })
    })
    ;(win.alert as (m: string) => void)('hello')
    expect(posted).toContainEqual({ type: 'blocked', url: 'https://x.test/api', directive: 'connect-src', etch: 'tok' })
    expect(posted.at(-1)).toMatchObject({ type: 'log', level: 'info', text: 'alert: hello' })
    expect(win.RTCPeerConnection).toBeUndefined()
    expect(() => {
      'use strict'
      ;(win as { RTCPeerConnection: unknown }).RTCPeerConnection = class {}
    }).toThrow()
  })

  it('stops forwarding after the message limit', () => {
    const { posted } = runRuntime(({ console }) => {
      for (let i = 0; i < MESSAGE_LIMIT + 50; i++) console.log(i)
    })
    expect(posted).toHaveLength(MESSAGE_LIMIT + 1)
    expect(posted.at(-1)).toEqual({ etch: 'tok', type: 'limit' })
  })
})

describe('playground state', () => {
  it('defaults to the first starter of each tool', () => {
    expect(DEFAULTS.playground).toMatchObject({ html: WEB_STARTERS[0].html, css: WEB_STARTERS[0].css, js: WEB_STARTERS[0].js })
  })

  it('round-trips through a link and rejects bad fields', () => {
    const state = { ...DEFAULTS.playground, js: 'console.log("</script>")', tab: 'js' as const }
    expect(decodePermalink(encodePermalink({ tool: 'playground', state }))).toEqual({ tool: 'playground', state })
    expect(normalizeState('playground', { ...state, tab: 'python', autoRun: 'yes' })).toMatchObject({ tab: 'html', autoRun: true })
    // Links from the two single-language playgrounds open here now.
    const old = LZString.compressToEncodedURIComponent(JSON.stringify({ tool: 'jsplayground', state: { schemaVersion: 1, name: 'x', js: 'let a' } }))
    expect(decodePermalink(old)).toMatchObject({ tool: 'playground', state: { name: 'x', js: 'let a', tab: 'js', html: '', css: '' } })
  })
})
