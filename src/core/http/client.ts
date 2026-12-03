// Sending a request from the browser with fetch, and explaining what went
// wrong when it fails. There's no proxy: what the browser allows is what
// works. The browser hides the reason a request failed from page scripts, so
// a cross-origin failure is checked with one opaque follow-up request to tell
// a CORS block apart from a server that can't be reached.

import { base64Utf8, encodeForm, type Header, type HttpRequest } from './request.ts'

export const CREDENTIALS = ['omit', 'same-origin', 'include'] as const
export type Credentials = (typeof CREDENTIALS)[number]

/**
 * Request headers the browser won't let a page set. fetch drops them without
 * an error, so the user should hear about it before sending.
 */
const FORBIDDEN = new Set([
  'accept-charset', 'accept-encoding', 'access-control-request-headers', 'access-control-request-method', 'connection',
  'content-length', 'cookie', 'cookie2', 'date', 'dnt', 'expect', 'host', 'keep-alive', 'origin', 'referer',
  'set-cookie', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'via',
])

export function isForbiddenHeader(name: string): boolean {
  const n = name.toLowerCase()
  return FORBIDDEN.has(n) || n.startsWith('proxy-') || n.startsWith('sec-')
}

const SIMPLE_METHODS = new Set(['GET', 'HEAD', 'POST'])
const SIMPLE_HEADERS = new Set(['accept', 'accept-language', 'content-language', 'content-type', 'range'])
const SIMPLE_TYPES = new Set(['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'])

/**
 * Why a cross-origin request needs a preflight (an OPTIONS request the server
 * must approve first). Empty when it's a "simple" request.
 */
export function preflightReasons(req: HttpRequest): string[] {
  const reasons: string[] = []
  const method = req.method.toUpperCase()
  if (!SIMPLE_METHODS.has(method)) reasons.push(`the ${method} method`)
  const custom = req.headers.filter((h) => !SIMPLE_HEADERS.has(h.name.toLowerCase()) && !isForbiddenHeader(h.name))
  if (req.basic && !custom.some((h) => h.name.toLowerCase() === 'authorization')) custom.push({ name: 'Authorization', value: '' })
  if (custom.length) reasons.push(`the ${custom.map((h) => h.name).join(', ')} header${custom.length === 1 ? '' : 's'}`)
  const type = req.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value
  if (type && !SIMPLE_TYPES.has(type.split(';')[0].trim().toLowerCase())) reasons.push(`Content-Type: ${type.split(';')[0].trim()}`)
  return reasons
}

export interface HttpResponse {
  status: number
  statusText: string
  /** The final URL after redirects. */
  url: string
  redirected: boolean
  headers: [string, string][]
  /** True when the response came from another origin, so the browser hides headers the server didn't expose. */
  crossOrigin: boolean
  timeMs: number
  size: number
  contentType: string
  /** Decoded text, or null for binary bodies. */
  text: string | null
  blob: Blob
}

export type FailureKind = 'invalid-url' | 'mixed-content' | 'cors' | 'network' | 'timeout' | 'cancelled' | 'invalid-request'

export interface SendFailure {
  kind: FailureKind
  title: string
  /** What happened, in a sentence or two. */
  detail: string
  /** What the user can do about it. */
  hints: string[]
}

export type SendResult = { ok: true; response: HttpResponse } | { ok: false; failure: SendFailure }

export interface SendOptions {
  credentials: Credentials
  /** Seconds; 0 means no timeout. */
  timeout: number
  /** Aborts the request when the user cancels. */
  signal?: AbortSignal
  /** The page's own URL; defaults to location.href. */
  base?: string
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** Resolve the request URL against the page and reject what fetch can't send. */
export function checkUrl(url: string, base: string): { url: URL } | { failure: SendFailure } {
  if (!url.trim()) return { failure: { kind: 'invalid-url', title: 'No URL', detail: 'Enter the URL to send the request to.', hints: [] } }
  let parsed: URL
  try {
    parsed = new URL(url.trim(), base)
  } catch {
    return { failure: { kind: 'invalid-url', title: 'Invalid URL', detail: `"${url}" isn't a URL the browser can read.`, hints: ['Start it with https:// or a path on this site, like /api/items.'] } }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { failure: { kind: 'invalid-url', title: 'Unsupported scheme', detail: `fetch only sends http and https requests, not ${parsed.protocol}.`, hints: [] } }
  }
  const page = new URL(base)
  if (page.protocol === 'https:' && parsed.protocol === 'http:' && !LOCAL_HOSTS.has(parsed.hostname) && !parsed.hostname.endsWith('.localhost')) {
    return {
      failure: {
        kind: 'mixed-content',
        title: 'Blocked as mixed content',
        detail: 'This page is served over https, and browsers block its requests to plain http URLs. The request was not sent.',
        hints: [`Try ${parsed.href.replace(/^http:/, 'https:')} if the server supports https.`, 'http://localhost is allowed.'],
      },
    }
  }
  return { url: parsed }
}

function bodyInit(req: HttpRequest): BodyInit | undefined {
  if (!req.body) return undefined
  if (req.body.kind === 'text') return req.body.text
  if (req.body.kind === 'form') return encodeForm(req.body.fields)
  const form = new FormData()
  // A page can't read a file by its path, so @path fields are left out (the tool warns about them).
  for (const f of req.body.fields) if (!f.file) form.append(f.name, f.value)
  return form
}

/** Send a request with fetch and describe any failure in specific terms. */
export async function sendRequest(req: HttpRequest, opts: SendOptions): Promise<SendResult> {
  const base = opts.base ?? location.href
  const checked = checkUrl(req.url, base)
  if ('failure' in checked) return { ok: false, failure: checked.failure }
  const target = checked.url
  const pageOrigin = new URL(base).origin
  const crossOrigin = target.origin !== pageOrigin

  const method = req.method.toUpperCase()
  const headers = new Headers()
  try {
    for (const h of req.headers) if (!isForbiddenHeader(h.name)) headers.append(h.name, h.value)
    if (req.basic) headers.set('Authorization', `Basic ${base64Utf8(`${req.basic.user}:${req.basic.password}`)}`)
  } catch (err) {
    return { ok: false, failure: { kind: 'invalid-request', title: 'Invalid header', detail: err instanceof Error ? err.message : String(err), hints: ['Header values must be plain text on one line.'] } }
  }
  // With a FormData body the browser writes the multipart boundary; a typed-in Content-Type would break it.
  if (req.body?.kind === 'multipart') headers.delete('Content-Type')

  const timeout = new AbortController()
  const timer = opts.timeout > 0 ? setTimeout(() => timeout.abort(), opts.timeout * 1000) : undefined
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout.signal]) : timeout.signal

  const started = performance.now()
  try {
    const res = await fetch(target, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : bodyInit(req),
      credentials: opts.credentials,
      redirect: 'follow',
      cache: 'no-store',
      signal,
    })
    const buffer = await res.arrayBuffer()
    const timeMs = performance.now() - started
    const contentType = res.headers.get('content-type') ?? ''
    return {
      ok: true,
      response: {
        status: res.status,
        statusText: res.statusText,
        url: res.url,
        redirected: res.redirected,
        headers: [...res.headers.entries()],
        crossOrigin,
        timeMs,
        size: buffer.byteLength,
        contentType,
        text: decodeText(buffer, contentType),
        blob: new Blob([buffer], { type: contentType }),
      },
    }
  } catch (err) {
    if (opts.signal?.aborted) return { ok: false, failure: { kind: 'cancelled', title: 'Cancelled', detail: 'You stopped the request before a response came back.', hints: [] } }
    if (timeout.signal.aborted) {
      return {
        ok: false,
        failure: { kind: 'timeout', title: 'Timed out', detail: `No response within ${opts.timeout} s.`, hints: ['Raise the timeout under Request, or set it to 0 for none.'] },
      }
    }
    if (!(err instanceof TypeError)) {
      return { ok: false, failure: { kind: 'invalid-request', title: 'Request failed', detail: err instanceof Error ? err.message : String(err), hints: [] } }
    }
    // fetch rejects with a bare TypeError for both a CORS block and an unreachable server.
    if (!crossOrigin) return { ok: false, failure: networkFailure(target, false) }
    const reachable = await probe(target)
    return { ok: false, failure: reachable ? corsFailure(req, target, pageOrigin, opts.credentials) : networkFailure(target, true) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * An opaque HEAD request (mode: no-cors) succeeds whenever the server answers
 * at all, because the browser never shows its response to the page. If it
 * succeeds where the real request failed, CORS blocked the real one.
 */
async function probe(url: URL): Promise<boolean> {
  try {
    await fetch(url, { method: 'HEAD', mode: 'no-cors', credentials: 'omit', cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(8000) })
    return true
  } catch {
    return false
  }
}

function corsFailure(req: HttpRequest, url: URL, origin: string, credentials: Credentials): SendFailure {
  const reasons = preflightReasons(req)
  const hints: string[] = []
  if (reasons.length) {
    hints.push(
      `This request needs a preflight because of ${listJoin(reasons)}. The server has to answer an OPTIONS request for ${url.pathname} with Access-Control-Allow-Origin, Access-Control-Allow-Methods and Access-Control-Allow-Headers that cover it.`,
    )
  } else {
    hints.push(`The server's response needs an Access-Control-Allow-Origin header that matches ${origin}, or *.`)
  }
  if (credentials === 'include') {
    hints.push('Credentials are set to include, so a * wildcard is not enough: the server must name this origin exactly and send Access-Control-Allow-Credentials: true.')
  }
  hints.push(
    'If you own the API, add those headers on the server. If you don\'t, call it from your own backend or a terminal instead: the cURL generator writes the same request as a command.',
  )
  return {
    kind: 'cors',
    title: 'Blocked by CORS',
    detail: `${url.host} answered, but it doesn't allow pages on ${origin} to read its responses, so the browser blocked this request. This is the browser's cross-origin security rule, not a fault in the request.`,
    hints,
  }
}

function networkFailure(url: URL, probed: boolean): SendFailure {
  return {
    kind: 'network',
    title: "Couldn't reach the server",
    detail: probed
      ? `${url.host} didn't answer at all, even a plain follow-up request, so this isn't CORS. The browser doesn't say why.`
      : `${url.host} didn't answer. The browser doesn't say why.`,
    hints: [
      'Check the host name and port, and that the server is running.',
      'A self-signed or expired TLS certificate fails here: open the URL in a tab to see the browser\'s certificate error.',
      'A browser extension such as an ad blocker can also stop requests.',
    ],
  }
}

function listJoin(items: string[]): string {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

const TEXT_TYPE = /^(text\/|application\/(json|xml|javascript|ecmascript|x-www-form-urlencoded|graphql)|[^;]*\+(json|xml)|image\/svg\+xml)/i

/** Decode as text when the type says text or the bytes are valid UTF-8; null for binary. */
export function decodeText(buffer: ArrayBuffer, contentType: string): string | null {
  if (buffer.byteLength === 0) return ''
  const charset = /charset=([^;]+)/i.exec(contentType)?.[1]?.trim().replace(/"/g, '')
  if (TEXT_TYPE.test(contentType)) {
    try {
      return new TextDecoder(charset || 'utf-8').decode(buffer)
    } catch {
      return new TextDecoder().decode(buffer)
    }
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
    // Control characters other than whitespace mean it's binary after all.
    // oxlint-disable-next-line no-control-regex
    return /[\x00-\x08\x0e-\x1f]/.test(text.slice(0, 2000)) ? null : text
  } catch {
    return null
  }
}

/** Headers the user typed that fetch would silently drop. */
export function droppedHeaders(headers: Header[]): string[] {
  return headers.filter((h) => isForbiddenHeader(h.name)).map((h) => h.name)
}
