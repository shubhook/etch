// HOTP/TOTP one-time passwords (RFC 4226 / RFC 6238) with Web Crypto HMAC.

import { base32Decode, base32Encode } from '../text/encode.ts'
import { randomBytes } from './bytes.ts'

export const TOTP_ALGORITHMS = ['SHA1', 'SHA256', 'SHA512'] as const
export type TotpAlgorithm = (typeof TOTP_ALGORITHMS)[number]

export interface TotpOptions {
  digits: number
  period: number
  algorithm: TotpAlgorithm
}

export function decodeSecret(secret: string): Uint8Array {
  const bytes = base32Decode(secret.replace(/[\s-]/g, ''))
  if (bytes.length < 10) throw new Error('The secret is too short (at least 16 Base32 characters)')
  return bytes
}

export async function hotp(key: Uint8Array, counter: number, digits = 6, algorithm: TotpAlgorithm = 'SHA1'): Promise<string> {
  const msg = new Uint8Array(8)
  new DataView(msg.buffer).setBigUint64(0, BigInt(counter))
  const hash = algorithm === 'SHA1' ? 'SHA-1' : algorithm === 'SHA256' ? 'SHA-256' : 'SHA-512'
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg))
  // Dynamic truncation: 4 bytes at the offset given by the last nibble.
  const offset = mac[mac.length - 1] & 0x0f
  const bin = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3]
  return String(bin % 10 ** digits).padStart(digits, '0')
}

export function totp(key: Uint8Array, { digits, period, algorithm }: TotpOptions, now = Date.now()): Promise<string> {
  return hotp(key, Math.floor(now / 1000 / period), digits, algorithm)
}

/** Seconds left in the current period. */
export const secondsLeft = (period: number, now = Date.now()) => period - (Math.floor(now / 1000) % period)

/** New random secret, 160 bits like most authenticator setups, Base32 without padding. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20)).replace(/=+$/, '')
}

/** otpauth:// URI that authenticator apps import (usually from a QR code). */
export function otpauthUri(secret: string, { issuer, account, digits, period, algorithm }: TotpOptions & { issuer: string; account: string }): string {
  const label = encodeURIComponent(issuer ? `${issuer}:${account || 'user'}` : account || 'user')
  const params = new URLSearchParams({ secret: secret.replace(/[\s=-]/g, '').toUpperCase() })
  if (issuer) params.set('issuer', issuer)
  if (algorithm !== 'SHA1') params.set('algorithm', algorithm)
  if (digits !== 6) params.set('digits', String(digits))
  if (period !== 30) params.set('period', String(period))
  return `otpauth://totp/${label}?${params}`
}
