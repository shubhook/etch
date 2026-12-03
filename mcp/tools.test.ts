// Each MCP tool is run on the inputs from src/core/text/text.test.ts and
// src/core/crypto/crypto.test.ts, and must return the core function's output
// wrapped as MCP text content.

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { describe, expect, it } from 'vitest'
import { toBase64, utf8 } from '../src/core/crypto/bytes.ts'
import { nanoid } from '../src/core/crypto/ids.ts'
import { convertCase } from '../src/core/text/case.ts'
import { formatCss, minifyCss } from '../src/core/text/css.ts'
import { decode, encode } from '../src/core/text/encode.ts'
import { formatHtml, minifyHtml } from '../src/core/text/html.ts'
import { formatJsonText, minifyJsonText } from '../src/core/text/json.ts'
import { lorem } from '../src/core/text/lorem.ts'
import { formatSql, minifySql } from '../src/core/text/sql.ts'
import { inspectUnicode, summarizeUnicode } from '../src/core/text/unicode.ts'
import { createServer } from './create-server.ts'
import { callTool, TOOLS, type ToolResult } from './tools.ts'

const text = (t: string): ToolResult => ({ content: [{ type: 'text', text: t }] })
const error = (t: string | RegExp) => ({ content: [{ type: 'text', text: expect.stringMatching(t) }], isError: true })
/** The single text block of a successful result. */
async function out(name: string, args: Record<string, unknown> = {}): Promise<string> {
  const r = await callTool(name, args)
  expect(r.isError).toBeUndefined()
  expect(r.content).toHaveLength(1)
  expect(r.content[0].type).toBe('text')
  return r.content[0].text
}

describe('text tools', () => {
  it('json-format', async () => {
    expect(await callTool('json-format', { input: '{"b":1,"a":[1,2]}' })).toEqual(text(formatJsonText('{"b":1,"a":[1,2]}').output))
    expect(await callTool('json-format', { input: '{"a":1}', indent: '4' })).toEqual(text('{\n    "a": 1\n}'))
    expect(await callTool('json-format', { input: '{"a":1}', indent: 'tab' })).toEqual(text('{\n\t"a": 1\n}'))
    expect(await callTool('json-format', { input: '{"b":{"d":1,"c":2},"a":0}', sortKeys: true })).toEqual(
      text(formatJsonText('{"b":{"d":1,"c":2},"a":0}', '2', true).output),
    )
    expect(await callTool('json-format', { input: '{"a": 1,}' })).toEqual(error(/^Invalid JSON: /))
  })
  it('json-minify', async () => {
    expect(await callTool('json-minify', { input: '{ "a" : [ 1, 2 ] }' })).toEqual(text(minifyJsonText('{ "a" : [ 1, 2 ] }').output))
    expect(await out('json-minify', { input: '{"b":1,"a":2}', sortKeys: true })).toBe('{"a":2,"b":1}')
  })
  it('json-validate', async () => {
    expect(await callTool('json-validate', { input: '{"a":[1,{"b":2}],"c":null}' })).toEqual(
      text('Valid JSON: 2 objects, 1 arrays, 3 keys, depth 3'),
    )
    expect(await out('json-validate', { input: '{"a": 1,}' })).toMatch(/^Invalid JSON: /)
  })

  it('html-format and html-minify', async () => {
    const src = '<div><p>Hello <b>world</b></p><br><pre>  a\n    b</pre></div>'
    expect(await callTool('html-format', { input: src })).toEqual(text(formatHtml(src)))
    expect(await callTool('html-format', { input: src, indent: 'tab' })).toEqual(text(formatHtml(src, '\t')))
    const list = '<ul>\n  <li>a</li>\n  <!-- x -->\n  <li>b</li>\n</ul>'
    expect(await callTool('html-minify', { input: list })).toEqual(text(minifyHtml(list)))
    expect(await callTool('html-minify', { input: '<p>a <!--x--> b</p>', keepComments: true })).toEqual(text('<p>a <!--x--> b</p>'))
  })
  it('css-format and css-minify', async () => {
    const src = 'a,b{color:red;margin:0}@media (min-width:600px){a:hover{color:blue}}'
    expect(await callTool('css-format', { input: src })).toEqual(text(formatCss(src)))
    expect(await callTool('css-format', { input: src, indent: '4' })).toEqual(text(formatCss(src, '    ')))
    const min = 'a:not(.x) > b { width: calc(100% - 2px); }\n/* c */'
    expect(await callTool('css-minify', { input: min })).toEqual(text(minifyCss(min)))
    expect(await callTool('css-minify', { input: min, keepComments: true })).toEqual(text(minifyCss(min, true)))
  })
  it('sql-format and sql-minify', async () => {
    const src = 'select id, name from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 10 order by name'
    expect(await callTool('sql-format', { input: src })).toEqual(text(formatSql(src)))
    expect(await callTool('sql-format', { input: src, uppercase: false, indent: '4' })).toEqual(text(formatSql(src, { indent: '    ', uppercase: false })))
    const min = 'SELECT  a ,\n b  FROM t -- c\nWHERE x = 1 ;'
    expect(await callTool('sql-minify', { input: min })).toEqual(text(minifySql(min)))
  })

  it('base64, url and html encode/decode', async () => {
    expect(await callTool('base64-encode', { input: 'hi' })).toEqual(text('aGk='))
    expect(await callTool('base64-encode', { input: '??>', urlSafe: true })).toEqual(text('Pz8-'))
    expect(await callTool('base64-decode', { input: encode('base64', 'Hello, wörld! 👋') })).toEqual(text('Hello, wörld! 👋'))
    expect(await callTool('base64-decode', { input: 'Pz8-' })).toEqual(text('??>'))
    expect(await callTool('base64-decode', { input: '!!!' })).toEqual(error(/Base64/))

    expect(await callTool('url-encode', { input: 'a b/c?d' })).toEqual(text(encode('url', 'a b/c?d')))
    expect(await callTool('url-encode', { input: 'https://x.y/a b?q=1', full: true })).toEqual(text(encode('url-full', 'https://x.y/a b?q=1')))
    expect(await callTool('url-decode', { input: 'a%20b%2Fc' })).toEqual(text(decode('url', 'a%20b%2Fc')))
    expect(await callTool('url-decode', { input: 'a%20b%2Fc', full: true })).toEqual(text(decode('url-full', 'a%20b%2Fc')))
    expect(await callTool('url-decode', { input: '%E0%A4%A' })).toEqual(error(/percent/))

    expect(await callTool('html-encode', { input: 'a&b<c>"d"' })).toEqual(text(encode('html', 'a&b<c>"d"')))
    expect(await callTool('html-decode', { input: '&lt;b&gt; &amp; &#x1F600; &copy;' })).toEqual(text('<b> & 😀 ©'))
  })
  it('text-encode and text-decode for each converter format', async () => {
    for (const format of ['hex', 'binary', 'octal', 'decimal', 'unicode', 'base32'] as const) {
      for (const s of ['Hello, wörld! 👋', 'a&b<c>"d"', 'line1\nline2']) {
        const encoded = encode(format, s)
        expect(await callTool('text-encode', { input: s, format })).toEqual(text(encoded))
        expect(await callTool('text-decode', { input: encoded, format })).toEqual(text(s))
      }
    }
    expect(await out('text-encode', { input: 'Hi', format: 'hex' })).toBe('48 69')
    expect(await out('text-encode', { input: 'A', format: 'binary' })).toBe('01000001')
    expect(await out('text-encode', { input: 'foobar', format: 'base32' })).toBe('MZXW6YTBOI======')
    expect(await out('text-decode', { input: '48656c6c6f', format: 'hex' })).toBe('Hello')
    expect(await callTool('text-decode', { input: 'zz', format: 'hex' })).toEqual(error(/hex/))
    // Codecs that have their own tools are not accepted here.
    await expect(callTool('text-encode', { input: 'x', format: 'base64' })).rejects.toThrow()
  })
  it('rot13 and morse', async () => {
    expect(await callTool('rot13', { input: 'Hello' })).toEqual(text('Uryyb'))
    expect(await callTool('rot13', { input: 'Uryyb' })).toEqual(text('Hello'))
    expect(await callTool('morse-encode', { input: 'SOS help' })).toEqual(text('... --- ... / .... . .-.. .--.'))
    expect(await callTool('morse-decode', { input: '... --- ... / .... . .-.. .--.' })).toEqual(text('SOS HELP'))
  })
  it('case-convert', async () => {
    const src = 'user name\nHTTPServer'
    for (const target of ['camel', 'snake', 'constant', 'kebab', 'pascal', 'sentence'] as const) {
      expect(await callTool('case-convert', { input: src, target })).toEqual(text(convertCase(src, target)))
    }
    expect(await out('case-convert', { input: src, target: 'constant' })).toBe('USER_NAME\nHTTP_SERVER')
  })
  it('unicode-inspect', async () => {
    const json = JSON.parse(await out('unicode-inspect', { input: 'é👍🏽' }))
    expect(json).toEqual({ summary: summarizeUnicode('é👍🏽'), graphemes: inspectUnicode('é👍🏽') })
    expect(json.summary).toEqual({ graphemes: 2, codePoints: 3, utf16Units: 5, utf8Bytes: 10 })
    expect(json.graphemes[1].codePoints.map((c: { label: string }) => c.label)).toEqual(['U+1F44D', 'U+1F3FD'])
  })
  it('whitespace-visualize', async () => {
    const r = await out('whitespace-visualize', { input: 'a \tb​\r\nc  ' })
    expect(r).toBe(
      [
        'Visible:\na·→b¤␍¶\nc··',
        'Counts: Spaces: 3, Tabs: 1, Line feeds (LF): 1, Carriage returns (CR): 1, Zero-width characters: 1',
        'Lines with trailing whitespace: 2',
      ].join('\n\n'),
    )
    const cleaned = await out('whitespace-visualize', {
      input: 'a​  b \r\n\tc',
      removeInvisible: true,
      collapseSpaces: true,
      trimTrailing: true,
      normalizeEol: true,
      tabsToSpaces: true,
    })
    expect(cleaned.endsWith('Cleaned text:\na b\n  c')).toBe(true)
  })
  it('lorem-generate', async () => {
    const args = { count: 3, unit: 'paragraphs', classicStart: true, seed: 1 } as const
    expect(await callTool('lorem-generate', args)).toEqual(text(lorem(args)))
    expect((await out('lorem-generate', { count: 7, unit: 'words', classicStart: false, seed: 2 })).split(' ')).toHaveLength(7)
    expect(await out('lorem-generate')).toMatch(/^Lorem ipsum /)
  })
})

describe('crypto tools', () => {
  it('hash-generate matches the standard vectors', async () => {
    const lines = (await out('hash-generate', { input: 'abc' })).split('\n')
    expect(lines).toHaveLength(4)
    expect(lines[0]).toBe('SHA-1  a9993e364706816aba3e25717850c26c9cd0d89d')
    expect(lines[1]).toBe('SHA-256  ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(await out('hash-generate', { input: 'abc', uppercase: true })).toContain('SHA-256  BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD')
    // RFC 4231 test case 2
    expect(await out('hash-generate', { input: 'what do ya want for nothing?', hmacKey: 'Jefe' })).toContain(
      'SHA-256  5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })
  it('file-checksum hashes base64 or utf8 data and compares checksums', async () => {
    const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    const b64 = await out('file-checksum', { data: toBase64(utf8('abc')), filename: 'abc.txt' })
    expect(b64.split('\n')[1]).toBe(`${sha256}  abc.txt  (SHA-256)`)
    expect(await out('file-checksum', { data: 'abc', dataEncoding: 'utf8', filename: 'abc.txt' })).toBe(b64)
    expect(await out('file-checksum', { data: 'YWJj', expected: `sha256:${sha256.toUpperCase()}` })).toContain('Expected checksum matches SHA-256')
    expect(await out('file-checksum', { data: 'YWJj', expected: 'deadbeef' })).toContain('does not match')
    expect(await callTool('file-checksum', { data: '!!!' })).toEqual(error(/Base64/))
  })
  it('uuid-generate', async () => {
    const v4 = (await out('uuid-generate', { count: 3 })).split('\n')
    expect(v4).toHaveLength(3)
    for (const id of v4) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(await out('uuid-generate', { version: 'v7' })).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(await out('uuid-generate', { uppercase: true, hyphens: false })).toMatch(/^[0-9A-F]{12}4[0-9A-F]{19}$/)
    await expect(callTool('uuid-generate', { count: 101 })).rejects.toThrow()
  })
  it('nanoid-generate', async () => {
    expect(await out('nanoid-generate')).toHaveLength(nanoid().length)
    expect(await out('nanoid-generate', { size: 10, alphabet: 'ab' })).toMatch(/^[ab]{10}$/)
    expect(await callTool('nanoid-generate', { alphabet: 'aaa' })).toEqual(error(/at least 2/))
  })
  it('random-string-generate', async () => {
    expect(await out('random-string-generate', { length: 40, lower: false, upper: false, digits: true })).toMatch(/^\d{40}$/)
    expect(await out('random-string-generate', { length: 120, lower: false, excludeAmbiguous: true })).not.toMatch(/[O0I1]/)
    expect(await callTool('random-string-generate', { lower: false, upper: false, digits: false })).toEqual(error(/at least one/))
  })
  it('secret-key-generate', async () => {
    expect(await out('secret-key-generate')).toMatch(/^[0-9a-f]{64}$/)
    expect(await out('secret-key-generate', { bits: 256, encoding: 'base64url' })).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
  it('ssh-key-generate', async () => {
    const r = await out('ssh-key-generate', { comment: 'me@etch' })
    expect(r).toMatch(/^Public key \(OpenSSH\):\nssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI[A-Za-z0-9+/=]+ me@etch\n/)
    expect(r).toContain('Private key:\n-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA')
    expect(r).toMatch(/Fingerprint: SHA256:[A-Za-z0-9+/]{43}$/)
    expect(await out('ssh-key-generate', { type: 'ecdsa-p256' })).toMatch(
      /^Public key \(OpenSSH\):\necdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABB/,
    )
  })
  it('rsa-key-generate', async () => {
    const r = await out('rsa-key-generate', { bits: 2048 })
    expect(r).toMatch(/^Public key \(SPKI PEM\):\n-----BEGIN PUBLIC KEY-----\n/)
    expect(r).toContain('Private key (PKCS#8 PEM):\n-----BEGIN PRIVATE KEY-----\n')
    expect(r).toContain('Public key (OpenSSH):\nssh-rsa AAAAB3NzaC1yc2EAAAADAQAB')
    await expect(callTool('rsa-key-generate', { bits: 1024 })).rejects.toThrow()
  })
  it('key-pair-generate', async () => {
    expect(await out('key-pair-generate', { type: 'ed25519' })).toContain('Public key (OpenSSH):\nssh-ed25519 ')
    expect(await out('key-pair-generate', { type: 'ecdsa-p384' })).toContain('Public key (OpenSSH):\necdsa-sha2-nistp384 ')
  })
  it('jwt-decode', async () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
    const d = JSON.parse(await out('jwt-decode', { token: 'Bearer ' + token }))
    expect(d.header).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(d.payload).toMatchObject({ sub: '1234567890', name: 'John Doe', iat: 1516239022 })
    expect(d.status).toBe('no-expiry')
    expect(d.signatureVerified).toBe(false)
    expect(await callTool('jwt-decode', { token: 'abc.def' })).toEqual(error(/3 parts/))
    expect(await callTool('jwt-decode', { token: 'a.b.c.d.e' })).toEqual(error(/JWE/))
  })
  it('totp-generate matches the RFC 6238 vectors', async () => {
    // Base32 of "12345678901234567890" and "12345678901234567890123456789012".
    const sha1 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
    const sha256 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA'
    expect(await callTool('totp-generate', { secret: sha1, digits: 8, time: 59_000 })).toEqual(text('94287082\nValid for 1 more seconds'))
    expect((await out('totp-generate', { secret: sha1, digits: 8, time: 1111111109_000 })).split('\n')[0]).toBe('07081804')
    expect((await out('totp-generate', { secret: sha256, digits: 8, algorithm: 'SHA256', time: 59_000 })).split('\n')[0]).toBe('46119246')
    expect(await out('totp-generate', { secret: 'JBSWY3DPEHPK3PXP' })).toMatch(/^\d{6}\nValid for \d+ more seconds$/)
    expect(await callTool('totp-generate', { secret: 'JBSW' })).toEqual(error(/too short/))
  })
})

describe('server', () => {
  it('lists every tool over MCP and returns the same result as the handler', async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await createServer().connect(serverTransport)
    const client = new Client({ name: 'test', version: '0' })
    await client.connect(clientTransport)

    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name))
    for (const t of tools) expect(t.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(tools.find((t) => t.name === 'case-convert')!.inputSchema.required).toEqual(['input', 'target'])

    const viaMcp = await client.callTool({ name: 'json-format', arguments: { input: '{"a":1}', indent: '4' } })
    expect(viaMcp).toEqual(await callTool('json-format', { input: '{"a":1}', indent: '4' }))
    const bad = await client.callTool({ name: 'case-convert', arguments: { input: 'x', target: 'nope' } })
    expect(bad.isError).toBe(true)
    await client.close()
  })
})
