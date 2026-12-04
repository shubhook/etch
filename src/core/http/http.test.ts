import { describe, expect, it } from 'vitest'
import { checkUrl, decodeText, droppedHeaders, preflightReasons } from './client.ts'
import { generateCode } from './codegen.ts'
import { buildCurl, CurlParseError, parseCurl } from './curl.ts'
import { fieldsToRequest, type RequestFields } from './request.ts'
import { quoteShell, splitShell } from './shell.ts'

describe('shell words', () => {
  it('reads quotes, escapes and continuations', () => {
    expect(splitShell(`curl 'a b' "c \\"d\\"" e\\ f \\\n  -H $'x\\ny'`)).toEqual(['curl', 'a b', 'c "d"', 'e f', '-H', 'x\ny'])
  })
  it('keeps $ and backslashes inside single quotes', () => {
    expect(splitShell(`echo '$HOME \\n'`)).toEqual(['echo', '$HOME \\n'])
  })
  it('throws on an unclosed quote', () => {
    expect(() => splitShell(`curl 'oops`)).toThrow()
  })
  it('reads Chrome cmd format', () => {
    const cmd = 'curl ^"https://example.com/api^" ^\n  -H ^"accept: */*^" ^\n  --data-raw ^"^{^\\^"a^\\^":1^}^"'
    expect(splitShell(cmd)).toEqual(['curl', 'https://example.com/api', '-H', 'accept: */*', '--data-raw', '{"a":1}'])
  })
  it('quotes only when needed and round-trips', () => {
    expect(quoteShell('https://x.dev/a')).toBe('https://x.dev/a')
    expect(quoteShell("it's")).toBe(`'it'\\''s'`)
    for (const w of ["it's", 'a b', '$x', '{"a":1}', '']) expect(splitShell(quoteShell(w))).toEqual([w])
  })
})

describe('parseCurl', () => {
  it('reads a typical POST', () => {
    const { request, warnings } = parseCurl(`curl -X POST 'https://api.example.com/v1/items?x=1' \\
      -H 'Content-Type: application/json' -H "Authorization: Bearer abc" \\
      -d '{"name":"Ada","tags":["a"]}' -sSL --compressed`)
    expect(warnings).toEqual([])
    expect(request.method).toBe('POST')
    expect(request.url).toBe('https://api.example.com/v1/items?x=1')
    expect(request.headers).toEqual([
      { name: 'Content-Type', value: 'application/json' },
      { name: 'Authorization', value: 'Bearer abc' },
    ])
    expect(request.body).toEqual({ kind: 'text', text: '{"name":"Ada","tags":["a"]}' })
    expect(request.followRedirects).toBe(true)
    expect(request.compressed).toBe(true)
  })
  it('implies POST for data and adds curl\'s default content type', () => {
    const { request } = parseCurl('curl example.com -d a=1 -d b=2')
    expect(request.method).toBe('POST')
    expect(request.url).toBe('http://example.com')
    expect(request.body).toEqual({ kind: 'text', text: 'a=1&b=2' })
    expect(request.headers).toContainEqual({ name: 'Content-Type', value: 'application/x-www-form-urlencoded' })
  })
  it('handles attached values, -G, -u, -I and --json', () => {
    expect(parseCurl('curl -XDELETE https://x.dev').request.method).toBe('DELETE')
    expect(parseCurl('curl -G https://x.dev/s -d q=1 --data-urlencode "t=a b"').request).toMatchObject({ method: 'GET', url: 'https://x.dev/s?q=1&t=a%20b', body: null })
    expect(parseCurl('curl -u ada:pw https://x.dev').request.basic).toEqual({ user: 'ada', password: 'pw' })
    expect(parseCurl('curl -I https://x.dev').request.method).toBe('HEAD')
    const j = parseCurl(`curl --json '{"a":1}' https://x.dev`).request
    expect(j.method).toBe('POST')
    expect(j.headers.map((h) => h.name)).toEqual(['Content-Type', 'Accept'])
  })
  it('reads multipart fields and files', () => {
    const { request } = parseCurl('curl https://x.dev/up -F name=ada -F "file=@/tmp/a.png;type=image/png"')
    expect(request.body).toEqual({ kind: 'multipart', fields: [{ name: 'name', value: 'ada' }, { name: 'file', value: '/tmp/a.png', file: true }] })
  })
  it('warns about what it skips', () => {
    const { warnings } = parseCurl('curl https://x.dev -x http://proxy:1 --frobnicate -d @body.json')
    expect(warnings.join(' ')).toMatch(/proxy/)
    expect(warnings.join(' ')).toMatch(/--frobnicate/)
    expect(warnings.join(' ')).toMatch(/body\.json/)
  })
  it('accepts a $ prompt and rejects non-curl input', () => {
    expect(parseCurl('$ curl https://x.dev').request.url).toBe('https://x.dev')
    expect(() => parseCurl('wget https://x.dev')).toThrow(CurlParseError)
    expect(() => parseCurl('curl -s')).toThrow(/no URL/)
  })
})

const FIELDS: RequestFields = {
  method: 'POST',
  url: 'https://api.example.com/items',
  headers: 'Accept: application/json\nnot a header',
  bodyType: 'json',
  body: '{"a": 1}',
  auth: 'bearer',
  token: 't0k',
  username: '',
  password: '',
}

describe('fieldsToRequest and buildCurl', () => {
  it('builds headers, auth and body with warnings', () => {
    const { request, warnings } = fieldsToRequest(FIELDS)
    expect(warnings).toEqual(['Header line 2 isn\'t "Name: value".'])
    expect(request.headers).toEqual([
      { name: 'Accept', value: 'application/json' },
      { name: 'Authorization', value: 'Bearer t0k' },
      { name: 'Content-Type', value: 'application/json' },
    ])
  })
  it('round-trips through parseCurl', () => {
    const { request } = fieldsToRequest(FIELDS)
    for (const multiline of [false, true]) {
      for (const longFlags of [false, true]) {
        const back = parseCurl(buildCurl(request, { multiline, longFlags })).request
        expect(back.method).toBe('POST')
        expect(back.url).toBe(request.url)
        expect(back.headers).toEqual(request.headers)
        expect(back.body).toEqual({ kind: 'text', text: '{"a": 1}' })
      }
    }
  })
  it('omits -X when the method is implied, and writes form and multipart bodies', () => {
    const get = fieldsToRequest({ ...FIELDS, method: 'GET', bodyType: 'none', headers: '', auth: 'none' }).request
    expect(buildCurl(get)).toBe('curl https://api.example.com/items')
    const form = fieldsToRequest({ ...FIELDS, method: 'PUT', bodyType: 'form', body: 'a=1\nb=x y', headers: '', auth: 'basic', username: 'u', password: "p'w" }).request
    expect(buildCurl(form)).toBe(`curl https://api.example.com/items -X PUT -u 'u:p'\\''w' --data-urlencode a=1 --data-urlencode 'b=x y'`)
    const multi = fieldsToRequest({ ...FIELDS, bodyType: 'multipart', body: 'name=ada\nfile=@a.png', headers: '', auth: 'none' }).request
    expect(buildCurl(multi)).toBe('curl https://api.example.com/items -F name=ada -F file=@a.png')
  })
})

describe('code generation', () => {
  const req = parseCurl(`curl https://api.example.com/items -H 'Content-Type: application/json' -H 'X-Key: k' -d '{"name":"Ada","ok":true,"n":null}' -u u:p -k -m 5`).request

  it('fetch', () => {
    const code = generateCode('fetch', req)
    expect(code).toContain("await fetch('https://api.example.com/items', {")
    expect(code).toContain("method: 'POST'")
    expect(code).toContain("'X-Key': 'k'")
    expect(code).toContain("Authorization: 'Basic ' + btoa('u:p')")
    expect(code).toContain("body: JSON.stringify({\n    name: 'Ada',\n    ok: true,\n    n: null,\n  })")
    expect(code).toContain('AbortSignal.timeout(5000)')
    expect(code).toMatch(/-k/)
  })
  it('axios', () => {
    const code = generateCode('axios', req)
    expect(code).toContain("import axios from 'axios';")
    expect(code).toContain("auth: {\n    username: 'u',\n    password: 'p',\n  }")
    expect(code).toContain('timeout: 5000')
  })
  it('python', () => {
    const code = generateCode('python', req)
    expect(code).toContain("json_data = {\n    'name': 'Ada',\n    'ok': True,\n    'n': None,\n}")
    expect(code).not.toContain("'Content-Type'")
    expect(code).toMatch(/requests\.post\(\n?\s*'https:\/\/api\.example\.com\/items'/)
    expect(code).toContain("auth=('u', 'p')")
    expect(code).toContain('verify=False')
    expect(code).toContain('timeout=5')
  })
  it('go', () => {
    const code = generateCode('go', req)
    expect(code).toContain('http.NewRequest("POST", "https://api.example.com/items", body)')
    expect(code).toContain('req.SetBasicAuth("u", "p")')
    expect(code).toContain('InsecureSkipVerify: true')
    expect(code).toContain('"crypto/tls"')
    expect(code).toContain('"time"')
    // imports are sorted
    const imports = /import \(\n([\s\S]*?)\n\)/.exec(code)![1].split('\n').map((l) => l.trim())
    expect(imports).toEqual([...imports].sort())
  })
  it('php', () => {
    const code = generateCode('php', req)
    expect(code).toContain("CURLOPT_URL => 'https://api.example.com/items'")
    expect(code).toContain('CURLOPT_POST => true')
    expect(code).toContain(`CURLOPT_POSTFIELDS => '{"name":"Ada","ok":true,"n":null}'`)
    expect(code).toContain("CURLOPT_USERPWD => 'u:p'")
    expect(code).not.toContain('CURLOPT_CUSTOMREQUEST')
  })
  it('multipart drops a copied boundary and handles several files in Go', () => {
    const m = parseCurl(`curl https://x.dev -H 'Content-Type: multipart/form-data; boundary=x' -F a=@1.png -F b=@2.png -F c=hi`).request
    const goCode = generateCode('go', m)
    expect(goCode.match(/file, err := /g)).toHaveLength(1)
    expect(goCode).toContain('file, err = os.Open("2.png")')
    expect(generateCode('fetch', m)).not.toContain('boundary=x')
    expect(generateCode('python', m)).toContain("'c': (None, 'hi')")
  })
  it('escapes quotes in every language', () => {
    const q = parseCurl(`curl "https://x.dev" -H "X-Q: it's \\"q\\"" -d 'a\\b'`).request
    expect(generateCode('fetch', q)).toContain(`'X-Q': 'it\\'s "q"'`)
    expect(generateCode('python', q)).toContain(`'X-Q': 'it\\'s "q"'`)
    expect(generateCode('php', q)).toContain(`'X-Q: it\\'s "q"'`)
    expect(generateCode('go', q)).toContain(`"X-Q", "it's \\"q\\""`)
    expect(generateCode('php', q)).toContain(`'a\\\\b'`)
  })
})

describe('browser client helpers', () => {
  it('flags requests that need a preflight', () => {
    expect(preflightReasons({ method: 'GET', url: '', headers: [{ name: 'Accept', value: '*/*' }], body: null })).toEqual([])
    expect(preflightReasons({ method: 'POST', url: '', headers: [{ name: 'Content-Type', value: 'text/plain' }], body: null })).toEqual([])
    const r = preflightReasons({ method: 'PUT', url: '', headers: [{ name: 'Content-Type', value: 'application/json' }, { name: 'X-Api-Key', value: 'k' }], body: null })
    expect(r).toEqual(['the PUT method', 'the X-Api-Key header', 'Content-Type: application/json'])
  })
  it('lists headers the browser drops', () => {
    expect(droppedHeaders([{ name: 'Host', value: 'x' }, { name: 'Accept', value: 'y' }, { name: 'Sec-Fetch-Mode', value: 'z' }])).toEqual(['Host', 'Sec-Fetch-Mode'])
  })
  it('checks URLs before sending', () => {
    expect('url' in checkUrl('/api/x', 'http://localhost:5173/')).toBe(true)
    expect(checkUrl('http://api.example.com', 'https://etch.dev/')).toMatchObject({ failure: { kind: 'mixed-content' } })
    expect('url' in checkUrl('http://localhost:3000', 'https://etch.dev/')).toBe(true)
    expect(checkUrl('ftp://x', 'https://etch.dev/')).toMatchObject({ failure: { kind: 'invalid-url' } })
    expect(checkUrl('', 'https://etch.dev/')).toMatchObject({ failure: { kind: 'invalid-url' } })
  })
  it('decodes text and spots binary', () => {
    const enc = new TextEncoder()
    expect(decodeText(enc.encode('{"a":1}').buffer as ArrayBuffer, 'application/json')).toBe('{"a":1}')
    expect(decodeText(enc.encode('hello').buffer as ArrayBuffer, '')).toBe('hello')
    expect(decodeText(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]).buffer, 'image/png')).toBeNull()
  })
})
