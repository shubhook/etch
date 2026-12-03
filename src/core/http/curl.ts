// Read a curl command into the request model, and write one back out.

import { hasHeader, type Header, type HttpRequest, type MultipartField } from './request.ts'
import { quoteShell, splitShell } from './shell.ts'

export class CurlParseError extends Error {}

export interface ParsedCurl {
  request: HttpRequest
  /** Options that were read but can't carry over (files, proxies, unknown flags). */
  warnings: string[]
}

/** Options that take a value. Long names map to the name we handle them by. */
const WITH_VALUE: Record<string, string> = {
  '-X': 'request', '--request': 'request',
  '-H': 'header', '--header': 'header',
  '-d': 'data', '--data': 'data', '--data-ascii': 'data', '--data-binary': 'data-binary', '--data-raw': 'data-raw',
  '--data-urlencode': 'data-urlencode', '--json': 'json',
  '-F': 'form', '--form': 'form', '--form-string': 'form-string',
  '-u': 'user', '--user': 'user',
  '-A': 'user-agent', '--user-agent': 'user-agent',
  '-e': 'referer', '--referer': 'referer',
  '-b': 'cookie', '--cookie': 'cookie',
  '-m': 'max-time', '--max-time': 'max-time',
  '--url': 'url',
  '-x': 'proxy', '--proxy': 'proxy',
  '-T': 'upload', '--upload-file': 'upload',
  '-o': 'skip', '--output': 'skip', '-w': 'skip', '--write-out': 'skip', '-c': 'skip', '--cookie-jar': 'skip',
  '--connect-timeout': 'skip', '--retry': 'skip', '--retry-delay': 'skip', '--retry-max-time': 'skip',
  '--cacert': 'skip', '--capath': 'skip', '-E': 'skip', '--cert': 'skip', '--key': 'skip', '--cert-type': 'skip',
  '--resolve': 'skip', '--connect-to': 'skip', '--limit-rate': 'skip', '-r': 'range', '--range': 'range',
  '--oauth2-bearer': 'bearer', '--max-redirs': 'skip', '-K': 'config', '--config': 'config', '-D': 'skip', '--dump-header': 'skip',
  '--interface': 'skip', '--local-port': 'skip', '--proxy-user': 'skip', '-U': 'skip', '--ciphers': 'skip', '--tls-max': 'skip',
  '--trace': 'skip', '--trace-ascii': 'skip', '--stderr': 'skip', '-y': 'skip', '--speed-time': 'skip', '-Y': 'skip', '--speed-limit': 'skip',
}

/** Options without a value. */
const FLAGS: Record<string, string> = {
  '-L': 'location', '--location': 'location', '--location-trusted': 'location',
  '-k': 'insecure', '--insecure': 'insecure',
  '--compressed': 'compressed',
  '-G': 'get', '--get': 'get',
  '-I': 'head', '--head': 'head',
}

/** Flags that change only curl's own output or transport, with no equivalent in code. */
const IGNORED_FLAGS = new Set([
  '-s', '--silent', '-S', '--show-error', '-v', '--verbose', '-i', '--include', '-f', '--fail', '--fail-with-body',
  '-O', '--remote-name', '-J', '--remote-header-name', '-#', '--progress-bar', '-N', '--no-buffer', '-g', '--globoff',
  '--http1.0', '--http1.1', '--http2', '--http2-prior-knowledge', '--http3', '-4', '--ipv4', '-6', '--ipv6',
  '-q', '--disable', '-n', '--netrc', '--tr-encoding', '--raw', '-l', '--list-only', '-Z', '--parallel',
  '--no-progress-meter', '--path-as-is', '--tcp-nodelay', '--no-keepalive', '--ssl', '--ssl-reqd', '--tlsv1.2', '--tlsv1.3',
  '-1', '--tlsv1', '-2', '--sslv2', '-3', '--sslv3', '--digest', '--basic', '--ntlm', '--negotiate', '--anyauth', '-j', '--junk-session-cookies',
])

/** Parse a curl command. Throws CurlParseError when there's no curl command or no URL. */
export function parseCurl(input: string): ParsedCurl {
  let words: string[]
  try {
    words = splitShell(input.trim().replace(/^\$\s+/, ''))
  } catch (err) {
    throw new CurlParseError(err instanceof Error ? err.message : String(err))
  }
  if (!words.length) throw new CurlParseError('Paste a curl command.')
  const start = words.findIndex((w) => /(^|[/\\])curl(\.exe)?$/i.test(w))
  if (start < 0) throw new CurlParseError('This doesn\'t look like a curl command: it has no "curl".')
  words = words.slice(start + 1)

  const warnings: string[] = []
  const headers: Header[] = []
  const data: string[] = []
  const multipart: MultipartField[] = []
  let method: string | undefined
  let url: string | undefined
  let basic: HttpRequest['basic']
  let followRedirects = false
  let insecure = false
  let compressed = false
  let get = false
  let head = false
  let timeout = 0
  let json = false

  const setFlag = (flag: string) => {
    if (flag === 'location') followRedirects = true
    else if (flag === 'insecure') insecure = true
    else if (flag === 'compressed') compressed = true
    else if (flag === 'get') get = true
    else if (flag === 'head') head = true
  }

  const take = (name: string, value: string) => {
    switch (name) {
      case 'request':
        method = value.toUpperCase()
        break
      case 'header': {
        const colon = value.indexOf(':')
        if (colon > 0) {
          const v = value.slice(colon + 1).trim()
          // "-H 'X:'" removes a header in curl; nothing to send.
          if (v) headers.push({ name: value.slice(0, colon).trim(), value: v })
        } else if (value.endsWith(';')) {
          // "-H 'X;'" sends X with an empty value.
          headers.push({ name: value.slice(0, -1).trim(), value: '' })
        } else warnings.push(`Skipped the header "${value}": it has no colon.`)
        break
      }
      case 'data':
      case 'data-binary':
        if (value.startsWith('@')) {
          warnings.push(`${value} reads the body from a file. etch can't read files from a command, so the body is the path as text.`)
          data.push(value)
        } else data.push(name === 'data' ? value.replace(/[\r\n]/g, '') : value)
        break
      case 'data-raw':
        data.push(value)
        break
      case 'json':
        json = true
        data.push(value)
        break
      case 'data-urlencode':
        data.push(urlencodeArg(value, warnings))
        break
      case 'form':
      case 'form-string': {
        const eq = value.indexOf('=')
        if (eq < 0) {
          warnings.push(`Skipped the form field "${value}": it has no "=".`)
          break
        }
        const fieldName = value.slice(0, eq)
        let v = value.slice(eq + 1)
        if (name === 'form' && (v.startsWith('@') || v.startsWith('<'))) {
          // Drop curl's ;type= and ;filename= suffixes from the path.
          v = v.slice(1).split(';')[0]
          multipart.push({ name: fieldName, value: v, file: true })
        } else multipart.push({ name: fieldName, value: name === 'form' ? v.split(';type=')[0] : v })
        break
      }
      case 'user': {
        const colon = value.indexOf(':')
        basic = colon < 0 ? { user: value, password: '' } : { user: value.slice(0, colon), password: value.slice(colon + 1) }
        if (colon < 0) warnings.push('-u has no password; curl would prompt for one. The password is empty here.')
        break
      }
      case 'user-agent':
        headers.push({ name: 'User-Agent', value })
        break
      case 'referer':
        headers.push({ name: 'Referer', value: value.replace(/;auto$/, '') })
        break
      case 'cookie':
        if (value.includes('=')) headers.push({ name: 'Cookie', value })
        else warnings.push(`-b ${value} reads cookies from a file, which etch can't read.`)
        break
      case 'range':
        headers.push({ name: 'Range', value: `bytes=${value}` })
        break
      case 'bearer':
        headers.push({ name: 'Authorization', value: `Bearer ${value}` })
        break
      case 'max-time': {
        const n = Number(value)
        if (Number.isFinite(n) && n > 0) timeout = n
        break
      }
      case 'url':
        if (url === undefined) url = value
        else warnings.push(`Only the first URL is used; ${value} is skipped.`)
        break
      case 'proxy':
        warnings.push(`The proxy (${value}) isn't carried over.`)
        break
      case 'upload':
        warnings.push(`-T uploads the file ${value}; the code sends no body for it.`)
        method ??= 'PUT'
        break
      case 'config':
        warnings.push(`-K reads options from ${value}, which etch can't read.`)
        break
    }
  }

  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    if (w === '--') {
      for (const rest of words.slice(i + 1)) take('url', rest)
      break
    }
    if (w.startsWith('--')) {
      const eq = w.indexOf('=')
      // curl itself doesn't take --opt=value, but people write it.
      const key = eq > 0 && WITH_VALUE[w.slice(0, eq)] ? w.slice(0, eq) : w
      if (WITH_VALUE[key]) {
        const value = key !== w ? w.slice(eq + 1) : words[++i]
        if (value === undefined) throw new CurlParseError(`${key} needs a value.`)
        if (WITH_VALUE[key] !== 'skip') take(WITH_VALUE[key], value)
      } else if (FLAGS[w]) {
        setFlag(FLAGS[w])
      } else if (!IGNORED_FLAGS.has(w) && !w.startsWith('--no-')) {
        warnings.push(`Ignored ${w}: etch doesn't know this option.`)
      }
      continue
    }
    if (w.startsWith('-') && w.length > 1) {
      // Short options can be bundled (-sSL) and the last one can take an attached value (-XPOST, -H'a: b').
      for (let j = 1; j < w.length; j++) {
        const opt = `-${w[j]}`
        if (WITH_VALUE[opt]) {
          const attached = w.slice(j + 1)
          const value = attached || words[++i]
          if (value === undefined) throw new CurlParseError(`${opt} needs a value.`)
          if (WITH_VALUE[opt] !== 'skip') take(WITH_VALUE[opt], value)
          break
        }
        if (FLAGS[opt]) setFlag(FLAGS[opt])
        else if (!IGNORED_FLAGS.has(opt)) warnings.push(`Ignored ${opt}: etch doesn't know this option.`)
      }
      continue
    }
    take('url', w)
  }

  if (!url) throw new CurlParseError('The command has no URL.')
  // curl assumes http:// when the scheme is missing.
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `http://${url}`

  let body: HttpRequest['body'] = null
  if (multipart.length) {
    body = { kind: 'multipart', fields: multipart }
    if (data.length) warnings.push('curl rejects -d together with -F; only the -F fields are used.')
  } else if (data.length) {
    const text = data.join('&')
    if (get) {
      // -G moves the data into the query string.
      url += (url.includes('?') ? '&' : '?') + text
    } else {
      body = { kind: 'text', text }
      if (json) {
        if (!hasHeader(headers, 'Content-Type')) headers.push({ name: 'Content-Type', value: 'application/json' })
        if (!hasHeader(headers, 'Accept')) headers.push({ name: 'Accept', value: 'application/json' })
      } else if (!hasHeader(headers, 'Content-Type')) {
        // curl's default for -d, which fetch and friends would not send on their own.
        headers.push({ name: 'Content-Type', value: 'application/x-www-form-urlencoded' })
      }
    }
  }

  const implied = head ? 'HEAD' : body ? 'POST' : 'GET'
  return {
    request: {
      method: method ?? implied,
      url,
      headers,
      body,
      basic,
      followRedirects,
      insecure,
      compressed,
      timeout,
    },
    warnings,
  }
}

/** --data-urlencode: "content", "=content", "name=content", "@file", "name@file". */
function urlencodeArg(value: string, warnings: string[]): string {
  const at = value.indexOf('@')
  const eq = value.indexOf('=')
  if (at >= 0 && (eq < 0 || at < eq)) {
    warnings.push(`--data-urlencode ${value} reads a file, which etch can't read.`)
    return value
  }
  if (eq < 0) return encodeURIComponent(value)
  const name = value.slice(0, eq)
  const content = encodeURIComponent(value.slice(eq + 1))
  return name ? `${name}=${content}` : content
}

export interface CurlOptions {
  /** One option per line, joined with backslash continuations. */
  multiline?: boolean
  /** --header instead of -H, and so on. */
  longFlags?: boolean
  /** -i: print response headers. */
  include?: boolean
  /** -s: no progress meter. */
  silent?: boolean
  /** -f: exit non-zero on HTTP errors. */
  fail?: boolean
  verbose?: boolean
}

/** Write a request as a curl command. */
export function buildCurl(req: HttpRequest, opts: CurlOptions = {}): string {
  const f = (short: string, long: string) => (opts.longFlags ? long : short)
  const parts: string[][] = []
  const method = req.method.toUpperCase()
  const hasBody = !!req.body

  if (method === 'HEAD' && !hasBody) parts.push([f('-I', '--head')])
  else if (!(method === 'GET' && !hasBody) && !(method === 'POST' && hasBody)) parts.push([f('-X', '--request'), method])

  for (const h of req.headers) parts.push([f('-H', '--header'), quoteShell(h.value ? `${h.name}: ${h.value}` : `${h.name};`)])
  if (req.basic) parts.push([f('-u', '--user'), quoteShell(`${req.basic.user}:${req.basic.password}`)])

  if (req.body?.kind === 'text') {
    if (req.body.text) parts.push(['--data-raw', quoteShell(req.body.text)])
    else parts.push([f('-d', '--data'), "''"])
  } else if (req.body?.kind === 'form') {
    for (const [k, v] of req.body.fields) parts.push(['--data-urlencode', quoteShell(`${k}=${v}`)])
    if (!req.body.fields.length) parts.push([f('-d', '--data'), "''"])
  } else if (req.body?.kind === 'multipart') {
    for (const field of req.body.fields) {
      if (field.file) parts.push([f('-F', '--form'), quoteShell(`${field.name}=@${field.value}`)])
      // A value starting with @ or < would be read as a file by -F.
      else if (/^[@<]/.test(field.value)) parts.push(['--form-string', quoteShell(`${field.name}=${field.value}`)])
      else parts.push([f('-F', '--form'), quoteShell(`${field.name}=${field.value}`)])
    }
  }

  if (req.followRedirects) parts.push([f('-L', '--location')])
  if (req.insecure) parts.push([f('-k', '--insecure')])
  if (req.compressed) parts.push(['--compressed'])
  if (req.timeout && req.timeout > 0) parts.push([f('-m', '--max-time'), String(req.timeout)])
  if (opts.include) parts.push([f('-i', '--include')])
  if (opts.silent) parts.push([f('-s', '--silent')])
  if (opts.fail) parts.push([f('-f', '--fail')])
  if (opts.verbose) parts.push([f('-v', '--verbose')])

  const url = quoteShell(req.url || 'https://example.com')
  const opts_ = parts.map((p) => p.join(' '))
  if (!opts.multiline) return ['curl', url, ...opts_].join(' ')
  return [`curl ${url}`, ...opts_.map((o) => `  ${o}`)].join(' \\\n')
}
