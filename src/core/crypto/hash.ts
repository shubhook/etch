// Message digests and HMAC with the Web Crypto API.

import { toBase64, toHex, utf8 } from './bytes.ts'

export const HASH_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number]
export type DigestEncoding = 'hex' | 'base64'

export type HashInput = string | Uint8Array | ArrayBuffer

const bytesOf = (input: HashInput) => (typeof input === 'string' ? utf8(input) : new Uint8Array(input))

export async function digest(algorithm: HashAlgorithm, input: HashInput): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest(algorithm, bytesOf(input) as BufferSource))
}

export async function hmac(algorithm: HashAlgorithm, key: HashInput, input: HashInput): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', bytesOf(key) as BufferSource, { name: 'HMAC', hash: algorithm }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, bytesOf(input) as BufferSource))
}

export function encodeDigest(bytes: Uint8Array, encoding: DigestEncoding, upper = false): string {
  return encoding === 'hex' ? toHex(bytes, upper) : toBase64(bytes)
}

/** Every algorithm at once, plain digest or HMAC when a key is given. */
export async function hashAll(input: HashInput, hmacKey?: HashInput): Promise<Record<HashAlgorithm, Uint8Array>> {
  const entries = await Promise.all(
    HASH_ALGORITHMS.map(async (a) => [a, hmacKey !== undefined ? await hmac(a, hmacKey, input) : await digest(a, input)] as const),
  )
  return Object.fromEntries(entries) as Record<HashAlgorithm, Uint8Array>
}

/** Compare a pasted checksum to a digest, ignoring case, spaces and an "sha256:" style prefix. */
export function checksumMatches(expected: string, bytes: Uint8Array): boolean {
  const clean = expected.trim().replace(/^[a-z0-9-]+:/i, '').replace(/\s+/g, '')
  if (!clean) return false
  return clean.toLowerCase() === toHex(bytes) || clean === toBase64(bytes)
}
