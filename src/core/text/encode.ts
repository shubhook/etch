// Text encodings and simple ciphers. Every codec has encode and decode;
// decode throws an Error with a readable message on malformed input.

export const CODECS = [
  'base64', 'base64url', 'url', 'url-full', 'html', 'hex', 'binary', 'octal', 'decimal', 'unicode', 'base32', 'rot13', 'morse',
] as const
export type Codec = (typeof CODECS)[number]

export const CODEC_NAMES: Record<Codec, string> = {
  base64: 'Base64',
  base64url: 'Base64 URL-safe',
  url: 'URL component',
  'url-full': 'Full URL',
  html: 'HTML entities',
  hex: 'Hex',
  binary: 'Binary',
  octal: 'Octal',
  decimal: 'ASCII / decimal codes',
  unicode: 'Unicode escapes',
  base32: 'Base32',
  rot13: 'ROT13',
  morse: 'Morse code',
}

const utf8 = new TextEncoder()
const utf8Strict = new TextDecoder('utf-8', { fatal: true })

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4)
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) throw new Error('Not valid Base64')
  const bin = atob(padded)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

function decodeUtf8(bytes: Uint8Array): string {
  try {
    return utf8Strict.decode(bytes)
  } catch {
    throw new Error('Decoded bytes are not valid UTF-8 text')
  }
}

/** Parse whitespace/comma separated numbers in a base into bytes. */
function parseBytes(input: string, radix: number, label: string): Uint8Array {
  let parts = input.trim().split(/[\s,]+/).filter(Boolean)
  // Allow unseparated hex/binary: "48656c6c6f" or "0100100001101001".
  if (parts.length === 1 && radix === 16 && parts[0].length > 2) parts = parts[0].replace(/^0x/i, '').match(/.{1,2}/g) ?? []
  if (parts.length === 1 && radix === 2 && parts[0].length > 8) parts = parts[0].match(/.{1,8}/g) ?? []
  return Uint8Array.from(parts, (p) => {
    const clean = radix === 16 ? p.replace(/^0x/i, '') : p
    const n = parseInt(clean, radix)
    if (Number.isNaN(n) || n < 0 || n > 255 || !new RegExp(`^[${radix === 16 ? '0-9a-f' : radix === 8 ? '0-7' : radix === 2 ? '01' : '0-9'}]+$`, 'i').test(clean)) {
      throw new Error(`"${p}" is not a valid ${label} byte`)
    }
    return n
  })
}

const HTML_NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', hellip: '…',
  mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', euro: '€', pound: '£', yen: '¥', deg: '°',
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out + '='.repeat((8 - (out.length % 8)) % 8)
}

export function base32Decode(input: string): Uint8Array {
  const clean = input.replace(/[\s=]/g, '').toUpperCase()
  const out: number[] = []
  let bits = 0
  let value = 0
  for (const c of clean) {
    const idx = B32.indexOf(c)
    if (idx < 0) throw new Error(`"${c}" is not a Base32 character`)
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Uint8Array.from(out)
}

function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base)
  })
}

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
  L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-',
  W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..',
  "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
}
const MORSE_REVERSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))

export function encode(codec: Codec, input: string): string {
  const bytes = () => utf8.encode(input)
  switch (codec) {
    case 'base64':
      return bytesToBase64(bytes())
    case 'base64url':
      return bytesToBase64(bytes()).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    case 'url':
      return encodeURIComponent(input)
    case 'url-full':
      return encodeURI(input)
    case 'html':
      return input.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
    case 'hex':
      return [...bytes()].map((b) => b.toString(16).padStart(2, '0')).join(' ')
    case 'binary':
      return [...bytes()].map((b) => b.toString(2).padStart(8, '0')).join(' ')
    case 'octal':
      return [...bytes()].map((b) => b.toString(8).padStart(3, '0')).join(' ')
    case 'decimal':
      return [...input].map((c) => c.codePointAt(0)!).join(' ')
    case 'unicode':
      return [...input]
        .map((c) => {
          const cp = c.codePointAt(0)!
          return cp < 0x80 && cp >= 0x20 ? c : cp > 0xffff ? `\\u{${cp.toString(16)}}` : `\\u${cp.toString(16).padStart(4, '0')}`
        })
        .join('')
    case 'base32':
      return base32Encode(bytes())
    case 'rot13':
      return rot13(input)
    case 'morse':
      return input
        .toUpperCase()
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => [...w].map((c) => MORSE[c] ?? '').filter(Boolean).join(' '))
        .join(' / ')
  }
}

export function decode(codec: Codec, input: string): string {
  switch (codec) {
    case 'base64':
    case 'base64url':
      return decodeUtf8(base64ToBytes(input))
    case 'url':
    case 'url-full':
      try {
        return codec === 'url' ? decodeURIComponent(input) : decodeURI(input)
      } catch {
        throw new Error('Malformed percent-encoding')
      }
    case 'html':
      return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
        if (e[0] === '#') {
          const cp = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
          return cp <= 0x10ffff ? String.fromCodePoint(cp) : m
        }
        return HTML_NAMED[e.toLowerCase()] ?? m
      })
    case 'hex':
      return decodeUtf8(parseBytes(input, 16, 'hex'))
    case 'binary':
      return decodeUtf8(parseBytes(input, 2, 'binary'))
    case 'octal':
      return decodeUtf8(parseBytes(input, 8, 'octal'))
    case 'decimal':
      return input
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((p) => {
          const n = Number(p)
          if (!Number.isInteger(n) || n < 0 || n > 0x10ffff) throw new Error(`"${p}" is not a valid character code`)
          return String.fromCodePoint(n)
        })
        .join('')
    case 'unicode':
      return input.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (_, a, b, c) =>
        String.fromCodePoint(parseInt(a ?? b ?? c, 16)),
      )
    case 'base32':
      return decodeUtf8(base32Decode(input))
    case 'rot13':
      return rot13(input)
    case 'morse':
      return input
        .trim()
        .split(/\s*\/\s*|\s{3,}/)
        .map((w) =>
          w
            .split(/\s+/)
            .filter(Boolean)
            .map((code) => {
              const ch = MORSE_REVERSE[code]
              if (!ch) throw new Error(`"${code}" is not a Morse code letter`)
              return ch
            })
            .join(''),
        )
        .join(' ')
  }
}
