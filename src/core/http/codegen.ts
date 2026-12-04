// Turn a request into code: JavaScript fetch, Axios, Python requests, Go
// net/http and PHP cURL. Pure text, no network.

import { encodeForm, headerValue, isJsonType, type Header, type HttpRequest, type MultipartField } from './request.ts'

export const CODE_TARGETS = ['fetch', 'axios', 'python', 'go', 'php'] as const
export type CodeTarget = (typeof CODE_TARGETS)[number]

export const TARGET_INFO: Record<CodeTarget, { name: string; glyph: string; extension: string; mime: string }> = {
  fetch: { name: 'JavaScript fetch', glyph: 'JS', extension: 'js', mime: 'text/javascript' },
  axios: { name: 'Axios', glyph: 'axios', extension: 'js', mime: 'text/javascript' },
  python: { name: 'Python requests', glyph: 'py', extension: 'py', mime: 'text/x-python' },
  go: { name: 'Go net/http', glyph: 'go', extension: 'go', mime: 'text/x-go' },
  php: { name: 'PHP cURL', glyph: 'php', extension: 'php', mime: 'application/x-httpd-php' },
}

export function generateCode(target: CodeTarget, req: HttpRequest): string {
  return GENERATORS[target](normalize(req))
}

const GENERATORS: Record<CodeTarget, (r: Prepared) => string> = { fetch, axios, python, go, php }

/** The request with form bodies turned into urlencoded text, and the body read as JSON where it is JSON. */
interface Prepared {
  method: string
  url: string
  headers: Header[]
  /** Raw text body, or null. */
  text: string | null
  /** The parsed body when Content-Type is JSON and the body parses. */
  json: unknown
  isJson: boolean
  multipart: MultipartField[] | null
  basic?: { user: string; password: string }
  followRedirects: boolean
  insecure: boolean
  compressed: boolean
  timeout: number
}

function normalize(req: HttpRequest): Prepared {
  const headers = [...req.headers]
  let text: string | null = null
  let multipart: MultipartField[] | null = null
  if (req.body?.kind === 'text') text = req.body.text
  else if (req.body?.kind === 'form') {
    text = encodeForm(req.body.fields)
    if (!headerValue(headers, 'Content-Type')) headers.push({ name: 'Content-Type', value: 'application/x-www-form-urlencoded' })
  } else if (req.body?.kind === 'multipart') multipart = req.body.fields

  let json: unknown
  let isJson = false
  if (text !== null && isJsonType(headerValue(headers, 'Content-Type'))) {
    try {
      json = JSON.parse(text)
      isJson = true
    } catch {
      // Not valid JSON: send it as the text it is.
    }
  }
  return {
    method: req.method.toUpperCase(),
    url: req.url,
    // The libraries set the multipart boundary themselves; a copied boundary would be wrong.
    headers: multipart ? headers.filter((h) => h.name.toLowerCase() !== 'content-type') : headers,
    text,
    json,
    isJson,
    multipart,
    basic: req.basic,
    followRedirects: !!req.followRedirects,
    insecure: !!req.insecure,
    compressed: !!req.compressed,
    timeout: req.timeout ?? 0,
  }
}

/** A short array of plain values on one line, e.g. ['admin', 'owner']; null when it should wrap. */
function inlineArray(v: unknown[], literal: (x: unknown) => string): string | null {
  if (v.some((x) => x !== null && typeof x === 'object')) return null
  const line = `[${v.map(literal).join(', ')}]`
  return line.length <= 60 ? line : null
}

// ---- JavaScript ----

/** A JS string literal with single quotes. */
function js(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)}'`
}

/** A JS key: bare when it's an identifier. */
function jsKey(s: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(s) ? s : js(s)
}

/** A JSON value as a JS literal, indented to sit at `pad`. */
function jsValue(v: unknown, pad: string): string {
  if (v === null) return 'null'
  if (typeof v === 'string') return js(v)
  if (typeof v !== 'object') return JSON.stringify(v)
  const inner = pad + '  '
  if (Array.isArray(v)) {
    if (!v.length) return '[]'
    const flat = inlineArray(v, (x) => jsValue(x, ''))
    if (flat) return flat
    return `[\n${v.map((x) => inner + jsValue(x, inner)).join(',\n')},\n${pad}]`
  }
  const entries = Object.entries(v as Record<string, unknown>)
  if (!entries.length) return '{}'
  return `{\n${entries.map(([k, x]) => `${inner}${jsKey(k)}: ${jsValue(x, inner)}`).join(',\n')},\n${pad}}`
}

function jsHeaders(headers: Header[], basic: Prepared['basic'], pad: string): string | null {
  const lines = headers.map((h) => `${pad}  ${jsKey(h.name)}: ${js(h.value)},`)
  if (basic) lines.push(`${pad}  Authorization: 'Basic ' + btoa(${js(`${basic.user}:${basic.password}`)}),`)
  return lines.length ? `{\n${lines.join('\n')}\n${pad}}` : null
}

function jsFormData(fields: MultipartField[]): string {
  const lines = ['const form = new FormData();']
  for (const f of fields) {
    if (f.file) lines.push(`form.append(${js(f.name)}, fileInput.files[0]); // ${f.value}`)
    else lines.push(`form.append(${js(f.name)}, ${js(f.value)});`)
  }
  return lines.join('\n') + '\n\n'
}

function fetch(r: Prepared): string {
  const opts: string[] = []
  if (r.method !== 'GET') opts.push(`  method: ${js(r.method)},`)
  const headers = jsHeaders(r.headers, r.basic, '  ')
  if (headers) opts.push(`  headers: ${headers},`)
  if (r.multipart) opts.push('  body: form,')
  else if (r.isJson) opts.push(`  body: JSON.stringify(${jsValue(r.json, '  ')}),`)
  else if (r.text !== null) opts.push(`  body: ${js(r.text)},`)
  if (r.timeout) opts.push(`  signal: AbortSignal.timeout(${r.timeout * 1000}),`)

  const notes: string[] = []
  if (r.insecure) notes.push("// curl ran with -k. fetch can't skip TLS certificate checks.")
  const pre = (r.multipart ? jsFormData(r.multipart) : '') + (notes.length ? notes.join('\n') + '\n' : '')
  const call = opts.length ? `fetch(${js(r.url)}, {\n${opts.join('\n')}\n})` : `fetch(${js(r.url)})`
  const read = r.method === 'HEAD' ? 'response.headers' : isJsonType(headerValue(r.headers, 'Accept')) ? 'await response.json()' : 'await response.text()'
  return `${pre}const response = await ${call};\n\nconsole.log(response.status, ${read});\n`
}

function axios(r: Prepared): string {
  const opts: string[] = [`  method: ${js(r.method.toLowerCase())},`, `  url: ${js(r.url)},`]
  const headers = jsHeaders(r.headers, undefined, '  ')
  if (headers) opts.push(`  headers: ${headers},`)
  if (r.basic) opts.push(`  auth: {\n    username: ${js(r.basic.user)},\n    password: ${js(r.basic.password)},\n  },`)
  if (r.multipart) opts.push('  data: form,')
  else if (r.isJson) opts.push(`  data: ${jsValue(r.json, '  ')},`)
  else if (r.text !== null) opts.push(`  data: ${js(r.text)},`)
  if (r.timeout) opts.push(`  timeout: ${r.timeout * 1000},`)
  if (r.insecure) opts.push(`  // -k: in Node, pass httpsAgent: new https.Agent({ rejectUnauthorized: false })`)
  const pre = r.multipart ? jsFormData(r.multipart) : ''
  return `import axios from 'axios';\n\n${pre}const response = await axios({\n${opts.join('\n')}\n});\n\nconsole.log(response.status, response.data);\n`
}

// ---- Python ----

function py(s: string): string {
  const quote = s.includes("'") && !s.includes('"') ? '"' : "'"
  const body = s
    .replace(/\\/g, '\\\\')
    .replace(new RegExp(quote, 'g'), `\\${quote}`)
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
  return quote + body + quote
}

function pyValue(v: unknown, pad: string): string {
  if (v === null) return 'None'
  if (v === true) return 'True'
  if (v === false) return 'False'
  if (typeof v === 'string') return py(v)
  if (typeof v !== 'object') return JSON.stringify(v)
  const inner = pad + '    '
  if (Array.isArray(v)) {
    if (!v.length) return '[]'
    const flat = inlineArray(v, (x) => pyValue(x, ''))
    if (flat) return flat
    return `[\n${v.map((x) => inner + pyValue(x, inner)).join(',\n')},\n${pad}]`
  }
  const entries = Object.entries(v as Record<string, unknown>)
  if (!entries.length) return '{}'
  return `{\n${entries.map(([k, x]) => `${inner}${py(k)}: ${pyValue(x, inner)}`).join(',\n')},\n${pad}}`
}

function python(r: Prepared): string {
  const lines = ['import requests', '']
  const args = [py(r.url)]
  // requests sets Content-Type itself for json= and files=.
  const headers = r.headers.filter((h) => !(h.name.toLowerCase() === 'content-type' && (r.isJson ? isJsonType(h.value) : !!r.multipart)))
  if (headers.length) {
    lines.push(`headers = {\n${headers.map((h) => `    ${py(h.name)}: ${py(h.value)},`).join('\n')}\n}`, '')
    args.push('headers=headers')
  }
  if (r.multipart) {
    // Text fields go in files= as (None, value) so requests sends them as multipart parts too.
    const parts = r.multipart.map((f) => `    ${py(f.name)}: ${f.file ? `open(${py(f.value)}, 'rb')` : `(None, ${py(f.value)})`},`)
    lines.push(`files = {\n${parts.join('\n')}\n}`, '')
    args.push('files=files')
  } else if (r.isJson) {
    lines.push(`json_data = ${pyValue(r.json, '')}`, '')
    args.push('json=json_data')
  } else if (r.text !== null) {
    lines.push(`data = ${py(r.text)}`, '')
    args.push('data=data')
  }
  if (r.basic) args.push(`auth=(${py(r.basic.user)}, ${py(r.basic.password)})`)
  if (r.insecure) args.push('verify=False')
  // requests follows redirects for every method but HEAD.
  if (r.followRedirects && r.method === 'HEAD') args.push('allow_redirects=True')
  if (r.timeout) args.push(`timeout=${r.timeout}`)

  const simple = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(r.method)
  const call = simple ? `requests.${r.method.toLowerCase()}(` : `requests.request(${py(r.method)}, `
  const oneLine = call + args.join(', ') + ')'
  lines.push(oneLine.length <= 88 ? `response = ${oneLine}` : `response = ${call.replace(/, $/, ',')}\n    ${args.join(',\n    ')},\n)`)
  lines.push('', r.method === 'HEAD' ? 'print(response.status_code, response.headers)' : 'print(response.status_code, response.text)')
  return lines.join('\n') + '\n'
}

// ---- Go ----

function goStr(s: string): string {
  // JSON string escapes are valid Go interpreted-string escapes.
  return JSON.stringify(s)
}

function goRaw(s: string): string {
  return s.includes('`') ? goStr(s) : '`' + s + '`'
}

function go(r: Prepared): string {
  const imports = new Set(['fmt', 'io', 'log', 'net/http'])
  const body: string[] = []
  let bodyVar = 'nil'

  if (r.multipart) {
    imports.add('bytes').add('mime/multipart')
    body.push('\tvar buf bytes.Buffer', '\tw := multipart.NewWriter(&buf)')
    for (const f of r.multipart) {
      if (f.file) {
        imports.add('os').add('path/filepath')
        body.push(
          `\tfile, err := os.Open(${goStr(f.value)})`,
          '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
          `\tpart, err := w.CreateFormFile(${goStr(f.name)}, filepath.Base(file.Name()))`,
          '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
          '\tif _, err := io.Copy(part, file); err != nil {\n\t\tlog.Fatal(err)\n\t}',
          '\tfile.Close()',
        )
      } else body.push(`\tw.WriteField(${goStr(f.name)}, ${goStr(f.value)})`)
    }
    body.push('\tw.Close()', '')
    bodyVar = '&buf'
  } else if (r.text !== null) {
    imports.add('strings')
    const text = r.isJson ? JSON.stringify(r.json, null, 2) : r.text
    body.push(`\tbody := strings.NewReader(${goRaw(text)})`, '')
    bodyVar = 'body'
  }

  // Several file fields would redeclare the same variables.
  body.splice(0, body.length, ...fixRedeclared(body))
  body.push(
    `\treq, err := http.NewRequest(${goStr(r.method)}, ${goStr(r.url)}, ${bodyVar})`,
    '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
  )
  for (const h of r.headers) body.push(`\treq.Header.${r.headers.filter((x) => x.name.toLowerCase() === h.name.toLowerCase()).length > 1 ? 'Add' : 'Set'}(${goStr(h.name)}, ${goStr(h.value)})`)
  if (r.multipart) body.push('\treq.Header.Set("Content-Type", w.FormDataContentType())')
  if (r.basic) body.push(`\treq.SetBasicAuth(${goStr(r.basic.user)}, ${goStr(r.basic.password)})`)
  body.push('')

  const client: string[] = []
  if (r.timeout) {
    imports.add('time')
    client.push(`\t\tTimeout: ${r.timeout} * time.Second,`)
  }
  if (r.insecure) {
    imports.add('crypto/tls')
    client.push('\t\tTransport: &http.Transport{\n\t\t\tTLSClientConfig: &tls.Config{InsecureSkipVerify: true},\n\t\t},')
  }
  if (client.length) body.push(`\tclient := &http.Client{\n${client.join('\n')}\n\t}`)
  else body.push('\tclient := http.DefaultClient')
  body.push(
    '\tresp, err := client.Do(req)',
    '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
    '\tdefer resp.Body.Close()',
    '',
    '\tdata, err := io.ReadAll(resp.Body)',
    '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
    '\tfmt.Println(resp.Status)',
    '\tfmt.Printf("%s\\n", data)',
  )

  const sorted = [...imports].sort()
  return `package main\n\nimport (\n${sorted.map((i) => `\t"${i}"`).join('\n')}\n)\n\nfunc main() {\n${body.join('\n')}\n}\n`
}

/** `file, err :=` twice in one scope doesn't compile; the second and later use `=`. */
function fixRedeclared(lines: string[]): string[] {
  let seenFile = false
  let seenPart = false
  return lines.map((l) => {
    if (l.startsWith('\tfile, err := ')) {
      if (seenFile) return l.replace('file, err := ', 'file, err = ')
      seenFile = true
    }
    if (l.startsWith('\tpart, err := ')) {
      if (seenPart) return l.replace('part, err := ', 'part, err = ')
      seenPart = true
    }
    return l
  })
}

// ---- PHP ----

function phpStr(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

function php(r: Prepared): string {
  const opts: string[] = [`    CURLOPT_URL => ${phpStr(r.url)},`, '    CURLOPT_RETURNTRANSFER => true,']
  if (r.method === 'HEAD') opts.push('    CURLOPT_NOBODY => true,')
  else if (r.method !== 'GET' && !(r.method === 'POST' && (r.text !== null || r.multipart))) opts.push(`    CURLOPT_CUSTOMREQUEST => ${phpStr(r.method)},`)
  if (r.headers.length) opts.push(`    CURLOPT_HTTPHEADER => [\n${r.headers.map((h) => `        ${phpStr(`${h.name}: ${h.value}`)},`).join('\n')}\n    ],`)
  if (r.basic) opts.push(`    CURLOPT_USERPWD => ${phpStr(`${r.basic.user}:${r.basic.password}`)},`)
  if (r.multipart) {
    const fields = r.multipart.map((f) => `        ${phpStr(f.name)} => ${f.file ? `new CURLFile(${phpStr(f.value)})` : phpStr(f.value)},`)
    opts.push(`    CURLOPT_POSTFIELDS => [\n${fields.join('\n')}\n    ],`)
  } else if (r.text !== null) {
    if (r.method === 'POST') opts.push('    CURLOPT_POST => true,')
    opts.push(`    CURLOPT_POSTFIELDS => ${phpStr(r.isJson ? JSON.stringify(r.json) : r.text)},`)
  }
  if (r.followRedirects) opts.push('    CURLOPT_FOLLOWLOCATION => true,')
  if (r.insecure) opts.push('    CURLOPT_SSL_VERIFYPEER => false,', '    CURLOPT_SSL_VERIFYHOST => 0,')
  if (r.compressed) opts.push("    CURLOPT_ENCODING => '',")
  if (r.timeout) opts.push(`    CURLOPT_TIMEOUT => ${r.timeout},`)
  return [
    '<?php',
    '',
    '$ch = curl_init();',
    `curl_setopt_array($ch, [\n${opts.join('\n')}\n]);`,
    '',
    '$response = curl_exec($ch);',
    'if ($response === false) {',
    '    throw new RuntimeException(curl_error($ch));',
    '}',
    '$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);',
    'curl_close($ch);',
    '',
    'echo $status, "\\n", $response;',
    '',
  ].join('\n')
}
