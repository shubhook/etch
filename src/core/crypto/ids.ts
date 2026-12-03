// Identifiers: UUID v4/v7, Nano ID and random strings, all from the CSPRNG.

import { randomBytes, randomIndex, toHex } from './bytes.ts'

export function uuidv4(): string {
  return crypto.randomUUID()
}

/**
 * UUID v7 (RFC 9562): 48-bit Unix milliseconds, then random bits, so IDs
 * sort by creation time. `now` is injectable for tests.
 */
export function uuidv7(now = Date.now()): string {
  const b = randomBytes(16)
  const ms = BigInt(now)
  for (let i = 0; i < 6; i++) b[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn)
  b[6] = (b[6] & 0x0f) | 0x70 // version 7
  b[8] = (b[8] & 0x3f) | 0x80 // variant 10
  const h = toHex(b)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Milliseconds encoded in a v7 UUID, or null for other versions. */
export function uuidv7Time(uuid: string): number | null {
  const h = uuid.replace(/-/g, '')
  if (h.length !== 32 || h[12] !== '7') return null
  return parseInt(h.slice(0, 12), 16)
}

export const NANOID_ALPHABET = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'

export function nanoid(size = 21, alphabet = NANOID_ALPHABET): string {
  const chars = [...new Set(alphabet)]
  if (chars.length < 2) throw new Error('The alphabet needs at least 2 different characters')
  return Array.from({ length: size }, () => chars[randomIndex(chars.length)]).join('')
}

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~',
} as const
export type Charset = keyof typeof CHARSETS
/** Characters that are easy to confuse when read aloud or retyped. */
const AMBIGUOUS = /[O0Il1|`'"]/g

export function randomString(length: number, sets: Charset[], excludeAmbiguous = false): string {
  let pool = sets.map((s) => CHARSETS[s]).join('')
  if (excludeAmbiguous) pool = pool.replace(AMBIGUOUS, '')
  const chars = [...new Set(pool)]
  if (!chars.length) throw new Error('Pick at least one character set')
  return Array.from({ length }, () => chars[randomIndex(chars.length)]).join('')
}

/** Entropy in bits of a random string drawn uniformly from `poolSize` symbols. */
export const entropyBits = (length: number, poolSize: number) => Math.round(length * Math.log2(poolSize))
