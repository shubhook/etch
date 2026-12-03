import { describe, expect, it } from 'vitest'
import { toHex, utf8 } from './bytes.ts'
import { checksumMatches, digest, hashAll, hmac } from './hash.ts'
import { nanoid, randomString, uuidv4, uuidv7, uuidv7Time } from './ids.ts'
import { decodeJwt, timeStatus } from './jwt.ts'
import { generateKeyPair, generateSecret } from './keys.ts'
import { generateTotpSecret, hotp, otpauthUri, totp } from './totp.ts'

describe('hash', () => {
  it('matches the standard test vectors', async () => {
    expect(toHex(await digest('SHA-256', 'abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(toHex(await digest('SHA-1', 'abc'))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
    // RFC 4231 test case 2
    expect(toHex(await hmac('SHA-256', 'Jefe', 'what do ya want for nothing?'))).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })
  it('hashes everything at once and compares checksums', async () => {
    const all = await hashAll('abc')
    expect(Object.keys(all)).toEqual(['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'])
    expect(checksumMatches('sha256:BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD', all['SHA-256'])).toBe(true)
    expect(checksumMatches('deadbeef', all['SHA-256'])).toBe(false)
  })
})

describe('ids', () => {
  it('makes valid v4 and time-ordered v7 UUIDs', () => {
    expect(uuidv4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    const t = 1_700_000_000_000
    const a = uuidv7(t)
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(uuidv7Time(a)).toBe(t)
    expect(uuidv7(t + 1) > a).toBe(true)
  })
  it('respects sizes and alphabets', () => {
    expect(nanoid()).toHaveLength(21)
    expect(nanoid(10, 'ab')).toMatch(/^[ab]{10}$/)
    expect(randomString(40, ['digits'])).toMatch(/^\d{40}$/)
    expect(randomString(200, ['upper', 'digits'], true)).not.toMatch(/[O0I1]/)
    expect(() => randomString(5, [])).toThrow()
  })
})

describe('keys', () => {
  it('builds Ed25519 PEM, OpenSSH public and private keys', async () => {
    const k = await generateKeyPair('ed25519', { comment: 'me@etch' })
    expect(k.publicPem).toMatch(/^-----BEGIN PUBLIC KEY-----\n/)
    expect(k.privatePem).toMatch(/^-----BEGIN PRIVATE KEY-----\n/)
    expect(k.sshPublic).toMatch(/^ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI[A-Za-z0-9+/=]+ me@etch$/)
    expect(k.sshPrivate).toMatch(/^-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA/)
    expect(k.fingerprint).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/)
  })
  it('builds RSA and ECDSA SSH public keys', async () => {
    expect((await generateKeyPair('rsa', { rsaBits: 2048 })).sshPublic).toMatch(/^ssh-rsa AAAAB3NzaC1yc2EAAAADAQAB/)
    expect((await generateKeyPair('ecdsa-p256')).sshPublic).toMatch(/^ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABB/)
  })
  it('makes secrets of the requested size', () => {
    expect(generateSecret(256, 'hex')).toMatch(/^[0-9a-f]{64}$/)
    expect(generateSecret(256, 'base64url')).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
})

describe('jwt', () => {
  const token =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
  it('decodes header and payload', () => {
    const d = decodeJwt('Bearer ' + token)
    expect(d.header).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(d.payload).toMatchObject({ sub: '1234567890', name: 'John Doe', iat: 1516239022 })
  })
  it('explains malformed tokens and reports time status', () => {
    expect(() => decodeJwt('abc.def')).toThrow(/3 parts/)
    expect(() => decodeJwt('a.b.c.d.e')).toThrow(/JWE/)
    expect(timeStatus({ exp: 100 }, 200)).toBe('expired')
    expect(timeStatus({ exp: 300, nbf: 250 }, 200)).toBe('not-yet-valid')
    expect(timeStatus({ exp: 300 }, 200)).toBe('valid')
    expect(timeStatus({}, 200)).toBe('no-expiry')
  })
})

describe('totp', () => {
  // RFC 6238 appendix B, SHA-1 secret "12345678901234567890", 8 digits.
  const key = utf8('12345678901234567890')
  it('matches the RFC 6238 vectors', async () => {
    expect(await totp(key, { digits: 8, period: 30, algorithm: 'SHA1' }, 59_000)).toBe('94287082')
    expect(await totp(key, { digits: 8, period: 30, algorithm: 'SHA1' }, 1111111109_000)).toBe('07081804')
    expect(await totp(utf8('12345678901234567890123456789012'), { digits: 8, period: 30, algorithm: 'SHA256' }, 59_000)).toBe('46119246')
  })
  it('matches the RFC 4226 HOTP vector', async () => {
    expect(await hotp(key, 1)).toBe('287082')
  })
  it('generates secrets and otpauth URIs', () => {
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/)
    expect(otpauthUri('jbsw y3dp', { issuer: 'etch', account: 'me@x.com', digits: 6, period: 30, algorithm: 'SHA1' })).toBe(
      'otpauth://totp/etch%3Ame%40x.com?secret=JBSWY3DP&issuer=etch',
    )
  })
})
