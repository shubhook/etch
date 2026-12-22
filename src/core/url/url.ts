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
