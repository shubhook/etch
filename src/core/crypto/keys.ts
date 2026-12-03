// Key generation with the Web Crypto API, exported as PEM (SPKI/PKCS#8),
// OpenSSH public keys and, for Ed25519, an OpenSSH private key. Keys are
// generated in the browser and never leave it.

import { concat, fromBase64, randomBytes, toBase64, toBase64Url, toHex, utf8 } from './bytes.ts'

export const KEY_TYPES = ['secret', 'ed25519', 'ecdsa-p256', 'ecdsa-p384', 'rsa'] as const
export type KeyType = (typeof KEY_TYPES)[number]

export interface GeneratedKeyPair {
  type: Exclude<KeyType, 'secret'>
  publicPem: string
  privatePem: string
  /** "ssh-ed25519 AAAA... comment" */
  sshPublic: string
  /** OpenSSH private key (Ed25519). Other types use privatePem, which OpenSSH also reads. */
  sshPrivate?: string
  /** "SHA256:..." as printed by ssh-keygen -l */
  fingerprint: string
}

function pem(label: string, der: ArrayBuffer | Uint8Array): string {
  const b64 = toBase64(der)
  return `-----BEGIN ${label}-----\n${b64.match(/.{1,64}/g)!.join('\n')}\n-----END ${label}-----\n`
}

// ---- SSH wire format (RFC 4251) ----

function u32(n: number): Uint8Array {
  const b = new Uint8Array(4)
  new DataView(b.buffer).setUint32(0, n)
  return b
}
const sshString = (data: Uint8Array | string) => {
  const bytes = typeof data === 'string' ? utf8(data) : data
  return concat(u32(bytes.length), bytes)
}
/** Two's-complement positive integer: strip leading zeros, add one back if the high bit is set. */
function mpint(bytes: Uint8Array): Uint8Array {
  let i = 0
  while (i < bytes.length - 1 && bytes[i] === 0) i++
  const v = bytes.slice(i)
  return sshString(v[0] & 0x80 ? concat(new Uint8Array([0]), v) : v)
}

async function sshFingerprint(blob: Uint8Array): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', blob as BufferSource))
  return 'SHA256:' + toBase64(hash).replace(/=+$/, '')
}

/** Unencrypted openssh-key-v1 container for an Ed25519 key. */
function opensshEd25519Private(pub: Uint8Array, seed: Uint8Array, comment: string): string {
  const keyType = 'ssh-ed25519'
  const pubBlob = concat(sshString(keyType), sshString(pub))
  const check = randomBytes(4)
  let priv = concat(check, check, sshString(keyType), sshString(pub), sshString(concat(seed, pub)), sshString(comment))
  // Pad with 1, 2, 3... to a multiple of the cipher block size (8 for "none").
  const pad = (8 - (priv.length % 8)) % 8
  priv = concat(priv, Uint8Array.from({ length: pad }, (_, i) => i + 1))
  const body = concat(
    utf8('openssh-key-v1\0'),
    sshString('none'),
    sshString('none'),
    sshString(new Uint8Array(0)),
    u32(1),
    sshString(pubBlob),
    sshString(priv),
  )
  const b64 = toBase64(body)
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64.match(/.{1,70}/g)!.join('\n')}\n-----END OPENSSH PRIVATE KEY-----\n`
}

const b64u = (s: string) => fromBase64(s)

export async function generateKeyPair(
  type: Exclude<KeyType, 'secret'>,
  { rsaBits = 3072, comment = '' }: { rsaBits?: number; comment?: string } = {},
): Promise<GeneratedKeyPair> {
  const params =
    type === 'ed25519'
      ? { name: 'Ed25519' }
      : type === 'rsa'
        ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: rsaBits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
        : { name: 'ECDSA', namedCurve: type === 'ecdsa-p256' ? 'P-256' : 'P-384' }
  const pair = (await crypto.subtle.generateKey(params, true, ['sign', 'verify'])) as CryptoKeyPair
  const [spki, pkcs8, jwk] = await Promise.all([
    crypto.subtle.exportKey('spki', pair.publicKey),
    crypto.subtle.exportKey('pkcs8', pair.privateKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ])

  let blob: Uint8Array
  let sshPrivate: string | undefined
  if (type === 'ed25519') {
    const pub = b64u(jwk.x!)
    blob = concat(sshString('ssh-ed25519'), sshString(pub))
    sshPrivate = opensshEd25519Private(pub, b64u(jwk.d!), comment)
  } else if (type === 'rsa') {
    blob = concat(sshString('ssh-rsa'), mpint(b64u(jwk.e!)), mpint(b64u(jwk.n!)))
  } else {
    const curve = type === 'ecdsa-p256' ? 'nistp256' : 'nistp384'
    const q = concat(new Uint8Array([4]), b64u(jwk.x!), b64u(jwk.y!))
    blob = concat(sshString(`ecdsa-sha2-${curve}`), sshString(curve), sshString(q))
  }
  const algo = new TextDecoder().decode(blob.slice(4, 4 + new DataView(blob.buffer).getUint32(0)))
  return {
    type,
    publicPem: pem('PUBLIC KEY', spki),
    privatePem: pem('PRIVATE KEY', pkcs8),
    sshPublic: `${algo} ${toBase64(blob)}${comment ? ' ' + comment : ''}`,
    sshPrivate,
    fingerprint: await sshFingerprint(blob),
  }
}

export type SecretEncoding = 'hex' | 'base64' | 'base64url'

/** Random symmetric key (e.g. an HMAC or session secret). */
export function generateSecret(bits: number, encoding: SecretEncoding): string {
  const bytes = randomBytes(Math.ceil(bits / 8))
  return encoding === 'hex' ? toHex(bytes) : encoding === 'base64' ? toBase64(bytes) : toBase64Url(bytes)
}
