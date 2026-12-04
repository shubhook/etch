// URL parsing, cleaning, UTM tagging and query strings with the native URL
// and URLSearchParams. Pure functions, no DOM.

import type { ArrayFormat, CleanMode } from '../types.ts'

/** Parse with a scheme added when it's missing ("example.com/a" → https://example.com/a). */
export function toUrl(input: string): URL {
  const raw = input.trim()
  if (!raw) throw new Error('Enter a URL')
  try {
    return new URL(raw)
  } catch {
    // "localhost:3000/x" parses with "localhost:" as the scheme, so only retry on failure.
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
      try {
        return new URL(`https://${raw}`)
      } catch {
        /* fall through */
      }
    }
    throw new Error(`"${raw}" is not a valid URL`)
  }
}

const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443', 'ws:': '80', 'wss:': '443', 'ftp:': '21' }

export interface UrlParts {
  href: string
  protocol: string
  username: string
  password: string
  hostname: string
  /** The hostname with punycode decoded, when it differs. */
  unicodeHost: string | null
  port: string
  /** The port in effect: explicit, or the scheme's default. */
  effectivePort: string
  origin: string
  pathname: string
  segments: string[]
  search: string
  params: { key: string; value: string }[]
  hash: string
  /** Top-level domain and registrable-looking domain (last two labels; not Public Suffix List aware). */
  tld: string
}

function decodePunycodeHost(host: string): string | null {
  if (!host.split('.').some((l) => l.startsWith('xn--'))) return null
  try {
    // The browser's URL keeps punycode; decoding needs the label algorithm.
    return host
      .split('.')
      .map((l) => (l.startsWith('xn--') ? punycodeDecode(l.slice(4)) : l))
      .join('.')
  } catch {
    return null
  }
}

/** RFC 3492 punycode decoder for one label. */
function punycodeDecode(input: string): string {
  const base = 36
  const out: number[] = []
  let n = 128
  let i = 0
  let bias = 72
  const basic = input.lastIndexOf('-')
  for (let j = 0; j < Math.max(basic, 0); j++) out.push(input.charCodeAt(j))
  for (let idx = basic > 0 ? basic + 1 : 0; idx < input.length; ) {
    const oldi = i
    let w = 1
    for (let k = base; ; k += base) {
      const c = input.charCodeAt(idx++)
      const digit = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base
      if (digit >= base) throw new Error('bad punycode')
      i += digit * w
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias
      if (digit < t) break
      w *= base - t
    }
    const len = out.length + 1
    let delta = i - oldi
    delta = oldi === 0 ? Math.floor(delta / 700) : delta >> 1
    delta += Math.floor(delta / len)
    let k = 0
    while (delta > 455) {
      delta = Math.floor(delta / 35)
      k += base
    }
    bias = k + Math.floor((36 * delta) / (delta + 38))
    n += Math.floor(i / len)
    i %= len
    out.splice(i++, 0, n)
  }
  return String.fromCodePoint(...out)
}

export function parseUrl(input: string): UrlParts {
  const u = toUrl(input)
  const labels = u.hostname.split('.')
  return {
    href: u.href,
    protocol: u.protocol,
    username: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    hostname: u.hostname,
    unicodeHost: decodePunycodeHost(u.hostname),
    port: u.port,
    effectivePort: u.port || DEFAULT_PORTS[u.protocol] || '',
    origin: u.origin,
    pathname: u.pathname,
    segments: u.pathname
      .split('/')
      .filter(Boolean)
      .map((s) => {
        try {
          return decodeURIComponent(s)
        } catch {
          return s
        }
      }),
    search: u.search,
    params: [...u.searchParams].map(([key, value]) => ({ key, value })),
    hash: u.hash,
    tld: labels.length > 1 && !/^[\d.]+$/.test(u.hostname) && !u.hostname.startsWith('[') ? labels.at(-1)! : '',
  }
}

// ---- cleaning ----

/** Exact parameter names added by ad, email and social platforms. */
export const TRACKING_PARAMS = [
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'ttclid', 'li_fat_id',
  'igshid', 'igsh', 'mc_cid', 'mc_eid', 'mkt_tok', '_hsenc', '_hsmi', '__hstc', '__hssc', '__hsfp', 'hsCtaTracking',
  'oly_anon_id', 'oly_enc_id', 'rb_clickid', 's_cid', 'vero_id', 'vero_conv', 'wickedid', 'epik', 'srsltid',
  '_ga', '_gl', 'ref_src', 'ref_url', 'si', 'spm', 'scm', 'trk', 'trkCampaign', 'sc_cid', 'zanpid',
  'irclickid', 'ncid', 'ocid', 'sr_share',
] as const

/** Parameter name prefixes that are always tracking. */
const TRACKING_PREFIXES = ['utm_', 'pk_', 'mtm_', 'hsa_', 'piwik_', 'matomo_', 'stm_']


export interface CleanOptions {
  mode: CleanMode
  removeHash: boolean
  /** Extra parameter names to drop, comma or space separated. */
  extra: string
}

export interface CleanedUrl {
  input: string
  output: string
  removed: string[]
  error?: string
}

export function isTrackingParam(key: string, mode: CleanMode): boolean {
  const k = key.toLowerCase()
  if (mode === 'all') return true
  if (mode === 'utm') return k.startsWith('utm_')
  return TRACKING_PREFIXES.some((p) => k.startsWith(p)) || TRACKING_PARAMS.some((p) => p.toLowerCase() === k)
}

export function cleanUrl(input: string, o: CleanOptions): CleanedUrl {
  const raw = input.trim()
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return { input: raw, output: raw, removed: [], error: 'Not a URL' }
  }
  const extra = new Set(o.extra.split(/[\s,]+/).filter(Boolean).map((s) => s.toLowerCase()))
  const removed: string[] = []
  for (const key of [...new Set(u.searchParams.keys())]) {
    if (isTrackingParam(key, o.mode) || extra.has(key.toLowerCase())) {
      u.searchParams.delete(key)
      removed.push(key)
    }
  }
  if (o.removeHash && u.hash) {
    removed.push('#fragment')
    u.hash = ''
  }
  // URLSearchParams re-encodes the query; only write it back when something changed.
  const output = removed.length ? u.href.replace(/\?$/, '').replace(/\?#/, '#') : raw
  return { input: raw, output, removed }
}

/** Clean every URL in the text, one per line. Blank lines are kept. */
export function cleanUrls(text: string, o: CleanOptions): CleanedUrl[] {
  return text.split('\n').map((line) => (line.trim() ? cleanUrl(line, o) : { input: '', output: '', removed: [] }))
}

// ---- UTM ----

export const UTM_FIELDS = ['source', 'medium', 'campaign', 'term', 'content', 'id'] as const
export type UtmField = (typeof UTM_FIELDS)[number]

export interface UtmResult {
  url: string
  warnings: string[]
}

/**
 * Add utm_* parameters to a URL, replacing any it already has and keeping
 * every other parameter. Empty fields are left out.
 */
export function buildUtmUrl(base: string, fields: Record<UtmField, string>, lowercase: boolean): UtmResult {
  const u = toUrl(base)
  const warnings: string[] = []
  for (const f of UTM_FIELDS) u.searchParams.delete(`utm_${f}`)
  for (const f of UTM_FIELDS) {
    let v = fields[f].trim()
    if (!v) continue
    if (lowercase) v = v.toLowerCase()
    else if (v !== v.toLowerCase()) warnings.push(`utm_${f} has capitals; analytics tools treat "${v}" and "${v.toLowerCase()}" as different values`)
    if (/\s/.test(v)) warnings.push(`utm_${f} has spaces; consider - or _ instead`)
    u.searchParams.set(`utm_${f}`, v)
  }
  for (const f of ['source', 'medium', 'campaign'] as const) if (!fields[f].trim()) warnings.push(`utm_${f} is empty; Google Analytics expects source, medium and campaign`)
  return { url: u.href, warnings }
}

/** The utm_* values already on a URL, for editing an existing link. */
export function readUtm(url: string): Partial<Record<UtmField, string>> {
  const u = toUrl(url)
  const out: Partial<Record<UtmField, string>> = {}
  for (const f of UTM_FIELDS) {
    const v = u.searchParams.get(`utm_${f}`)
    if (v !== null) out[f] = v
  }
  return out
}

// ---- query strings ----

/** The query part of a full URL, a "?a=1" string or a bare "a=1&b=2". */
export function querySource(input: string): string {
  const raw = input.trim()
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    try {
      return new URL(raw).search
    } catch {
      /* treat as a query */
    }
  }
  const q = raw.indexOf('?')
  const body = q >= 0 ? raw.slice(q + 1) : raw
  return body.split('#')[0]
}

export function queryEntries(input: string): { key: string; value: string }[] {
  return [...new URLSearchParams(querySource(input))].map(([key, value]) => ({ key, value }))
}

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

/**
 * Entries to a nested object. "a[b]=1" nests, "a[]=1" and repeated keys
 * collect into arrays. With `typed`, numbers, booleans and null become JSON values.
 */
export function queryToObject(entries: { key: string; value: string }[], typed: boolean): Record<string, Json> {
  const root: Record<string, Json> = {}
  const cast = (v: string): Json => {
    if (!typed) return v
    if (v === 'true' || v === 'false') return v === 'true'
    if (v === 'null') return null
    if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v)) return Number(v)
    return v
  }
  for (const { key, value } of entries) {
    const m = /^([^[\]]+)((?:\[[^[\]]*\])*)$/.exec(key)
    const path = m ? [m[1], ...[...m[2].matchAll(/\[([^[\]]*)\]/g)].map((x) => x[1])] : [key]
    let node: Record<string, Json> | Json[] = root
    for (let i = 0; i < path.length; i++) {
      const k = path[i]
      const last = i === path.length - 1
      const nextIsArray = !last && (path[i + 1] === '' || /^\d+$/.test(path[i + 1]))
      if (Array.isArray(node)) {
        const idx = k === '' ? node.length : Number(k)
        if (last) node[idx] = cast(value)
        else node = (node[idx] ??= nextIsArray ? [] : {}) as Record<string, Json> | Json[]
        continue
      }
      // Guard against prototype keys from untrusted input.
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') break
      if (last) {
        const prev = node[k]
        node[k] = prev === undefined ? cast(value) : Array.isArray(prev) ? [...prev, cast(value)] : [prev, cast(value)]
      } else {
        const cur = node[k]
        node = (cur && typeof cur === 'object' ? cur : (node[k] = nextIsArray ? [] : {})) as Record<string, Json> | Json[]
      }
    }
  }
  return root
}

export interface BuildQueryOptions {
  arrayFormat: ArrayFormat
  /** Encode spaces as + (form encoding) instead of %20. */
  plusSpaces: boolean
  sort: boolean
  skipEmpty: boolean
}

/** A JSON object to a query string ("a=1&b=x%20y"), nesting objects as a[b]=... */
export function buildQuery(value: unknown, o: BuildQueryOptions): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected a JSON object, e.g. {"q": "etch", "page": 2}')
  const enc = (s: string) => {
    const e = encodeURIComponent(s)
    return o.plusSpaces ? e.replace(/%20/g, '+') : e
  }
  // Brackets read better unencoded; every server parser accepts them.
  const encKey = (s: string) => enc(s).replace(/%5B/g, '[').replace(/%5D/g, ']')
  const pairs: [string, string][] = []
  const str = (v: unknown) => (v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  const walk = (key: string, v: unknown) => {
    if (v === undefined || (o.skipEmpty && (v === '' || v === null))) return
    if (Array.isArray(v)) {
      if (o.arrayFormat === 'comma') pairs.push([key, v.map(str).join(',')])
      else v.forEach((x, i) => walk(o.arrayFormat === 'repeat' ? key : o.arrayFormat === 'brackets' ? `${key}[]` : `${key}[${i}]`, x))
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) walk(`${key}[${k}]`, x)
    } else pairs.push([key, str(v)])
  }
  const keys = Object.keys(value)
  if (o.sort) keys.sort()
  for (const k of keys) walk(k, (value as Record<string, unknown>)[k])
  return pairs.map(([k, v]) => `${encKey(k)}=${enc(v)}`).join('&')
}
