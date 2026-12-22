// One request model for the HTTP tools. The cURL converter parses a command
// into it; the cURL generator and the HTTP client build it from form fields;
// the code generators and the cURL writer read it.

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const
export type HttpMethod = (typeof HTTP_METHODS)[number]

export const BODY_TYPES = ['none', 'json', 'form', 'multipart', 'text'] as const
export type BodyType = (typeof BODY_TYPES)[number]

export const AUTH_TYPES = ['none', 'bearer', 'basic'] as const
export type AuthType = (typeof AUTH_TYPES)[number]

export interface Header {
  name: string
  value: string
}

export interface MultipartField {
  name: string
  value: string
  /** `value` is a local file path (curl's -F name=@path). */
  file?: boolean
}

export type RequestBody =
  | { kind: 'text'; text: string }
  | { kind: 'form'; fields: [string, string][] }
  | { kind: 'multipart'; fields: MultipartField[] }

export interface HttpRequest {
  method: string
  url: string
  headers: Header[]
  body: RequestBody | null
  /** HTTP Basic credentials (curl's -u). */
  basic?: { user: string; password: string }
  followRedirects?: boolean
  insecure?: boolean
  compressed?: boolean
  /** Seconds; 0 or missing means none. */
  timeout?: number
}

/** The request fields the cURL generator and the HTTP client share. */
export interface RequestFields {
  method: HttpMethod
  url: string
  /** One "Name: value" per line. */
  headers: string
  bodyType: BodyType
  body: string
  auth: AuthType
  token: string
  username: string
  password: string
}

export function headerValue(headers: Header[], name: string): string | undefined {
  const lower = name.toLowerCase()
  return headers.find((h) => h.name.toLowerCase() === lower)?.value
}

export function hasHeader(headers: Header[], name: string): boolean {
  return headerValue(headers, name) !== undefined
}

/** Is this media type JSON (application/json, application/problem+json, ...)? */
export function isJsonType(contentType: string | undefined): boolean {
  if (!contentType) return false
  const type = contentType.split(';')[0].trim().toLowerCase()
  return type === 'application/json' || type.endsWith('+json')
}

/** Parse "Name: value" lines. Blank lines and lines starting with # are skipped. */
export function parseHeaderLines(text: string): { headers: Header[]; errors: string[] } {
  const headers: Header[] = []
  const errors: string[] = []
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('#')) return
    const colon = line.indexOf(':')
    const name = colon < 0 ? '' : line.slice(0, colon).trim()
    if (!name || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
      errors.push(`Header line ${i + 1} isn't "Name: value".`)
      return
    }
    headers.push({ name, value: line.slice(colon + 1).trim() })
  })
  return { headers, errors }
}

/** Parse "key=value" lines (form and multipart bodies). A line without "=" is a key with an empty value. */
export function parsePairLines(text: string): [string, string][] {
  return text
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.trim() && !l.trimStart().startsWith('#'))
    .map((l) => {
      const eq = l.indexOf('=')
      return eq < 0 ? [l.trim(), ''] : [l.slice(0, eq).trim(), l.slice(eq + 1)]
    })
}

/** Encode form pairs as application/x-www-form-urlencoded. */
export function encodeForm(fields: [string, string][]): string {
  return new URLSearchParams(fields).toString()
}

/**
 * Build a request from the form fields. Warnings are things the user should
 * know (bad header lines, invalid JSON) but that don't stop the output.
 */
export function fieldsToRequest(f: RequestFields): { request: HttpRequest; warnings: string[] } {
  const { headers, errors: warnings } = parseHeaderLines(f.headers)
  let body: RequestBody | null = null
  let basic: HttpRequest['basic']

  if (f.auth === 'bearer' && f.token.trim()) {
    if (hasHeader(headers, 'Authorization')) warnings.push('An Authorization header is set, so the bearer token from Auth is not added.')
    else headers.push({ name: 'Authorization', value: `Bearer ${f.token.trim()}` })
  } else if (f.auth === 'basic' && (f.username || f.password)) {
    basic = { user: f.username, password: f.password }
  }

  switch (f.bodyType) {
    case 'json':
      if (!hasHeader(headers, 'Content-Type')) headers.push({ name: 'Content-Type', value: 'application/json' })
      if (f.body.trim()) {
        try {
          JSON.parse(f.body)
        } catch (err) {
          warnings.push(`The body isn't valid JSON: ${err instanceof Error ? err.message : String(err)}`)
        }
      }
      body = { kind: 'text', text: f.body }
      break
    case 'text':
      if (!hasHeader(headers, 'Content-Type')) headers.push({ name: 'Content-Type', value: 'text/plain' })
      body = { kind: 'text', text: f.body }
      break
    case 'form':
      body = { kind: 'form', fields: parsePairLines(f.body) }
      break
    case 'multipart':
      body = {
        kind: 'multipart',
        fields: parsePairLines(f.body).map(([name, value]) =>
          value.startsWith('@') ? { name, value: value.slice(1), file: true } : { name, value },
        ),
      }
      break
  }

  return { request: { method: f.method, url: f.url.trim(), headers, body, basic }, warnings }
}

/** `btoa` for any Unicode text (credentials are UTF-8 on the wire). */
export function base64Utf8(text: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin)
}

const SECRET_HEADER = /auth|cookie|token|secret|password|session|credential|signature|api[-_]?key|access[-_]?key|private[-_]?key/i

/**
 * "Name: value" lines with the value removed from every header that may hold
 * a secret, so links and history never contain it.
 */
export function hideSecretHeaders(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const colon = line.indexOf(':')
      return colon > 0 && SECRET_HEADER.test(line.slice(0, colon)) ? line.slice(0, colon + 1) : line
    })
    .join('\n')
}

const SECRET_PARAM = /token|secret|passw|session|credential|signature|(api|access|private)[-_]?key|^(auth|authorization|key|sig|pwd|pass|jwt|sid)$/i

/** The URL without its user and password, and with sensitive query parameters emptied. Works on half-typed URLs too. */
export function hideSecretsInUrl(url: string): string {
  return url
    .replace(/^(\s*(?:[a-z][a-z\d+.-]*:)?\/\/)[^/?#]*@/i, '$1')
    .replace(/([?&#])([^=&#]+)=[^&#]*/g, (all, start: string, name: string) => (SECRET_PARAM.test(name) ? `${start}${name}=` : all))
}
