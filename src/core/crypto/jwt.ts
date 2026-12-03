// Decode a JSON Web Token for inspection. The signature is shown but not
// verified: that needs the issuer's key, which this tool doesn't ask for.

import { fromBase64 } from './bytes.ts'

export interface DecodedJwt {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  /** The raw signature segment (base64url). */
  signature: string
}

function decodePart(part: string, name: string): Record<string, unknown> {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(fromBase64(part))
  } catch {
    throw new Error(`The ${name} is not valid base64url`)
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error(`The ${name} is not JSON`)
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`The ${name} is not a JSON object`)
  return value as Record<string, unknown>
}

export function decodeJwt(token: string): DecodedJwt {
  const clean = token.trim().replace(/^Bearer\s+/i, '')
  const parts = clean.split('.')
  if (parts.length === 5) throw new Error('This is an encrypted token (JWE); only signed tokens (JWS) can be read')
  if (parts.length !== 3) throw new Error(`A JWT has 3 parts separated by dots; this has ${parts.length}`)
  return { header: decodePart(parts[0], 'header'), payload: decodePart(parts[1], 'payload'), signature: parts[2] }
}

export type TimeStatus = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry'

/** Where `now` (seconds) falls relative to the token's nbf/exp claims. */
export function timeStatus(payload: Record<string, unknown>, now = Date.now() / 1000): TimeStatus {
  const exp = typeof payload.exp === 'number' ? payload.exp : undefined
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : undefined
  if (nbf !== undefined && now < nbf) return 'not-yet-valid'
  if (exp === undefined) return 'no-expiry'
  return now >= exp ? 'expired' : 'valid'
}

export const CLAIM_NAMES: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject',
  aud: 'Audience',
  exp: 'Expires',
  nbf: 'Not before',
  iat: 'Issued at',
  jti: 'Token ID',
}
export const TIME_CLAIMS = new Set(['exp', 'nbf', 'iat', 'auth_time'])
