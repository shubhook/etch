// MCP tool definitions for the Group A (text) and Group C (crypto) tools.
// Every handler calls a src/core/ function directly; nothing here adds logic
// beyond turning arguments into a core call and the result into text.
//
// The web forms keep their state as plain TypeScript interfaces in
// src/core/types.ts, not Zod schemas, so the schemas below are written here.
// Each enum comes from the same exported constant the web form uses, and
// UI-only fields (schemaVersion, name, the format/minify mode switch, the
// text/file source switch) are left out.

import { z } from 'zod'
import { fromBase64 } from '../src/core/crypto/bytes.ts'
import { checksumMatches, encodeDigest, HASH_ALGORITHMS, hashAll } from '../src/core/crypto/hash.ts'
import { nanoid, NANOID_ALPHABET, randomString, uuidv4, uuidv7, type Charset } from '../src/core/crypto/ids.ts'
import { decodeJwt, timeStatus } from '../src/core/crypto/jwt.ts'
import { generateKeyPair, generateSecret, type GeneratedKeyPair } from '../src/core/crypto/keys.ts'
import { decodeSecret, secondsLeft, totp } from '../src/core/crypto/totp.ts'
import { validateJson } from '../src/core/diff.ts'
import { convertCase } from '../src/core/text/case.ts'
import { formatCss, minifyCss } from '../src/core/text/css.ts'
import { decode, encode } from '../src/core/text/encode.ts'
import { formatHtml, minifyHtml } from '../src/core/text/html.ts'
import { formatJsonText, jsonStats, minifyJsonText, type JsonError } from '../src/core/text/json.ts'
import { lorem } from '../src/core/text/lorem.ts'
import { formatSql, minifySql } from '../src/core/text/sql.ts'
import { inspectUnicode, summarizeUnicode } from '../src/core/text/unicode.ts'
import { cleanWhitespace, countWhitespace, trailingWhitespaceLines, visualizeWhitespace, WHITESPACE_KINDS, type CleanupOp } from '../src/core/text/whitespace.ts'
import {
  CASE_IDS,
  DIGEST_ENCODINGS,
  INDENTS,
  KEY_KINDS,
  LOREM_UNITS,
  OTP_ALGORITHMS,
  SECRET_ENCODINGS,
  type Indent,
} from '../src/core/types.ts'

export interface ToolResult {
  [key: string]: unknown
  content: { type: 'text'; text: string }[]
  isError?: boolean
}

export interface EtchTool<S extends z.ZodRawShape = z.ZodRawShape> {
  name: string
  description: string
  inputSchema: S
  handler: (args: z.infer<z.ZodObject<S>>) => ToolResult | Promise<ToolResult>
}

const ok = (text: string): ToolResult => ({ content: [{ type: 'text', text }] })
const fail = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true })

/** Core functions throw an Error with a readable message on bad input; pass it back as a tool error. */
async function run(fn: () => string | Promise<string>): Promise<ToolResult> {
  try {
    return ok(await fn())
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err))
  }
}

const tool = <S extends z.ZodRawShape>(t: EtchTool<S>) => t as unknown as EtchTool

// Same mapping as INDENT_STRINGS in src/ui/tools/text/kit.tsx, which Node can't import (JSX).
const INDENT_STRINGS: Record<Indent, string> = { '2': '  ', '4': '    ', tab: '\t' }

const jsonErrorText = (e: JsonError) =>
  `Invalid JSON: ${e.message}${e.line !== undefined ? ` (line ${e.line}${e.column !== undefined ? `, column ${e.column}` : ''})` : ''}`

// ---- shared fields ----

const input = z.string().describe('The text to process')
const indent = z.enum(INDENTS).default('2').describe('Indent with 2 spaces, 4 spaces or a tab')
const keepComments = z.boolean().default(false).describe('Keep comments instead of removing them')
const sortKeys = z.boolean().default(false).describe('Sort object keys alphabetically, recursively')
const count = (max: number) => z.number().int().min(1).max(max).default(1).describe('How many to generate')
const PAIR_TYPES = KEY_KINDS.filter((k) => k !== 'secret') as Exclude<(typeof KEY_KINDS)[number], 'secret'>[]
const RSA_BITS = [2048, 3072, 4096] as const
const rsaBits = z
  .union(RSA_BITS.map((b) => z.literal(b)) as [z.ZodLiteral<2048>, z.ZodLiteral<3072>, z.ZodLiteral<4096>])
  .default(3072)
  .describe('RSA modulus length in bits')

// Text converters that core/text/encode.ts implements as one codec each.
const CONVERTER_FORMATS = ['hex', 'binary', 'octal', 'decimal', 'unicode', 'base32'] as const
const converterFormat = z
  .enum(CONVERTER_FORMATS)
  .describe('hex, binary and octal work on UTF-8 bytes; decimal is ASCII/Unicode code points; unicode is \\uXXXX escapes; base32 is RFC 4648')

// ---- Group A: text tools ----

const textTools: EtchTool[] = [
  tool({
    name: 'json-format',
    description: 'Pretty-print JSON with the chosen indent, optionally sorting keys.',
    inputSchema: { input, indent, sortKeys },
    handler: ({ input, indent, sortKeys }) => {
      const r = formatJsonText(input, indent, sortKeys)
      return r.error ? fail(jsonErrorText(r.error)) : ok(r.output)
    },
  }),
  tool({
    name: 'json-validate',
    description: 'Check whether text is valid JSON. Reports the error position, or counts of objects, arrays, keys and nesting depth.',
    inputSchema: { input },
    handler: ({ input }) => {
      const r = validateJson(input)
      if (!r.ok) return ok(jsonErrorText(r.error))
      const s = jsonStats(r.value)
      return ok(`Valid JSON: ${s.objects} objects, ${s.arrays} arrays, ${s.keys} keys, depth ${s.depth}`)
    },
  }),
  tool({
    name: 'json-minify',
    description: 'Minify JSON to a single line, optionally sorting keys.',
    inputSchema: { input, sortKeys },
    handler: ({ input, sortKeys }) => {
      const r = minifyJsonText(input, sortKeys)
      return r.error ? fail(jsonErrorText(r.error)) : ok(r.output)
    },
  }),
  tool({
    name: 'html-format',
    description: 'Indent HTML. Inline content stays on one line; <pre>, <script> and <style> keep their contents.',
    inputSchema: { input, indent },
    handler: ({ input, indent }) => run(() => formatHtml(input, INDENT_STRINGS[indent])),
  }),
  tool({
    name: 'html-minify',
    description: 'Minify HTML by collapsing whitespace between tags and removing comments.',
    inputSchema: { input, keepComments },
    handler: ({ input, keepComments }) => run(() => minifyHtml(input, keepComments)),
  }),
  tool({
    name: 'css-format',
    description: 'Format CSS with one declaration per line, including nested and @media rules.',
    inputSchema: { input, indent },
    handler: ({ input, indent }) => run(() => formatCss(input, INDENT_STRINGS[indent])),
  }),
  tool({
    name: 'css-minify',
    description: 'Minify CSS without breaking calc(), :not() or media queries.',
    inputSchema: { input, keepComments },
    handler: ({ input, keepComments }) => run(() => minifyCss(input, keepComments)),
  }),
  tool({
    name: 'sql-format',
    description: 'Format SQL with each clause on its own line, optionally upper-casing keywords.',
    inputSchema: { input, indent, uppercase: z.boolean().default(true).describe('Upper-case SQL keywords') },
    handler: ({ input, indent, uppercase }) => run(() => formatSql(input, { indent: INDENT_STRINGS[indent], uppercase })),
  }),
  tool({
    name: 'sql-minify',
    description: 'Minify SQL to a single line. Strings stay intact.',
    inputSchema: { input, keepComments },
    handler: ({ input, keepComments }) => run(() => minifySql(input, keepComments)),
  }),
  tool({
    name: 'base64-encode',
    description: 'Encode text (as UTF-8) to Base64.',
    inputSchema: { input, urlSafe: z.boolean().default(false).describe('Use the URL-safe alphabet (- and _) without padding') },
    handler: ({ input, urlSafe }) => run(() => encode(urlSafe ? 'base64url' : 'base64', input)),
  }),
  tool({
    name: 'base64-decode',
    description: 'Decode Base64 or URL-safe Base64 to UTF-8 text.',
    inputSchema: { input },
    handler: ({ input }) => run(() => decode('base64', input)),
  }),
  tool({
    name: 'url-encode',
    description: 'Percent-encode text. By default encodes a URL component; set full to encode a whole URL and keep its : / ? # & characters.',
    inputSchema: { input, full: z.boolean().default(false).describe('Encode a whole URL (encodeURI) instead of a component (encodeURIComponent)') },
    handler: ({ input, full }) => run(() => encode(full ? 'url-full' : 'url', input)),
  }),
  tool({
    name: 'url-decode',
    description: 'Decode percent-encoded text.',
    inputSchema: { input, full: z.boolean().default(false).describe('Decode a whole URL (decodeURI), leaving reserved escapes like %2F as they are') },
    handler: ({ input, full }) => run(() => decode(full ? 'url-full' : 'url', input)),
  }),
  tool({
    name: 'html-encode',
    description: 'Escape & < > " and \' as HTML entities.',
    inputSchema: { input },
    handler: ({ input }) => run(() => encode('html', input)),
  }),
  tool({
    name: 'html-decode',
    description: 'Decode named, decimal and hex HTML entities.',
    inputSchema: { input },
    handler: ({ input }) => run(() => decode('html', input)),
  }),
  tool({
    name: 'text-encode',
    description: 'Convert text to hex, binary, octal, decimal (ASCII) codes, Unicode escapes or Base32.',
    inputSchema: { input, format: converterFormat },
    handler: ({ input, format }) => run(() => encode(format, input)),
  }),
  tool({
    name: 'text-decode',
    description: 'Convert hex, binary, octal, decimal (ASCII) codes, Unicode escapes or Base32 back to text.',
    inputSchema: { input, format: converterFormat },
    handler: ({ input, format }) => run(() => decode(format, input)),
  }),
  tool({
    name: 'rot13',
    description: 'Apply ROT13 to letters. Running it twice returns the original text.',
    inputSchema: { input },
    handler: ({ input }) => run(() => encode('rot13', input)),
  }),
  tool({
    name: 'morse-encode',
    description: 'Convert text to Morse code. Letters are separated by spaces and words by " / ".',
    inputSchema: { input },
    handler: ({ input }) => run(() => encode('morse', input)),
  }),
  tool({
    name: 'morse-decode',
    description: 'Convert Morse code (dots and dashes, words separated by " / ") to upper-case text.',
    inputSchema: { input },
    handler: ({ input }) => run(() => decode('morse', input)),
  }),
  tool({
    name: 'case-convert',
    description: 'Convert each line of text to another case, such as camelCase, snake_case, kebab-case, PascalCase or CONSTANT_CASE.',
    inputSchema: { input, target: z.enum(CASE_IDS).describe('The case to convert to') },
    handler: ({ input, target }) => run(() => convertCase(input, target)),
  }),
  tool({
    name: 'unicode-inspect',
    description: 'List each grapheme of the text with its code points, UTF-8 bytes, UTF-16 units and category, plus totals. Returns JSON.',
    inputSchema: { input },
    handler: ({ input }) => run(() => JSON.stringify({ summary: summarizeUnicode(input), graphemes: inspectUnicode(input) }, null, 2)),
  }),
  tool({
    name: 'whitespace-visualize',
    description:
      'Show spaces, tabs, line endings and invisible characters as visible glyphs, count them, and list lines with trailing whitespace. Optional cleanups return the cleaned text too.',
    inputSchema: {
      input,
      trimTrailing: z.boolean().default(false).describe('Remove spaces and tabs at the end of lines'),
      tabsToSpaces: z.boolean().default(false).describe('Replace each tab with 2 spaces'),
      removeInvisible: z.boolean().default(false).describe('Remove zero-width characters and turn non-breaking spaces into spaces'),
      normalizeEol: z.boolean().default(false).describe('Convert CRLF and CR line endings to LF'),
      collapseSpaces: z.boolean().default(false).describe('Collapse runs of spaces inside lines to one'),
    },
    handler: (a) =>
      run(() => {
        const flags: [boolean, CleanupOp][] = [
          [a.trimTrailing, 'trim-trailing'],
          [a.tabsToSpaces, 'tabs-to-spaces'],
          [a.removeInvisible, 'remove-invisible'],
          [a.normalizeEol, 'normalize-eol'],
          [a.collapseSpaces, 'collapse-spaces'],
        ]
        const ops = flags.filter(([on]) => on).map(([, op]) => op)
        // Same order as the web tool: clean first, then visualize the cleaned text; counts describe the input.
        const cleaned = cleanWhitespace(a.input, ops)
        const visible = visualizeWhitespace(cleaned)
          .map((s) => {
            const kind = s.kind && WHITESPACE_KINDS.find((k) => k.id === s.kind)
            return kind ? kind.glyph + (s.kind === 'lf' ? '\n' : '') : s.text
          })
          .join('')
        const counts = countWhitespace(a.input)
        const countLine = WHITESPACE_KINDS.filter((k) => counts[k.id]).map((k) => `${k.name}: ${counts[k.id]}`).join(', ')
        const trailing = trailingWhitespaceLines(a.input)
        const parts = [
          `Visible:\n${visible}`,
          `Counts: ${countLine || 'none'}`,
          `Lines with trailing whitespace: ${trailing.length ? trailing.join(', ') : 'none'}`,
        ]
        if (ops.length) parts.push(`Cleaned text:\n${cleaned}`)
        return parts.join('\n\n')
      }),
  }),
  tool({
    name: 'lorem-generate',
    description: 'Generate lorem ipsum placeholder text. The same seed and settings always give the same text.',
    inputSchema: {
      unit: z.enum(LOREM_UNITS).default('paragraphs').describe('Generate paragraphs, sentences or words'),
      count: z.number().int().min(1).max(200).default(3).describe('How many units'),
      classicStart: z.boolean().default(true).describe('Start with "Lorem ipsum dolor sit amet"'),
      seed: z.number().int().optional().describe('Seed for repeatable output; random when omitted'),
    },
    handler: ({ unit, count, classicStart, seed }) =>
      run(() => lorem({ unit, count, classicStart, seed: seed ?? Math.floor(Math.random() * 2 ** 31) })),
  }),
]

// ---- Group C: crypto tools ----

const digestOptions = {
  encoding: z.enum(DIGEST_ENCODINGS).default('hex').describe('Output encoding of each digest'),
  uppercase: z.boolean().default(false).describe('Upper-case hex digests'),
}

const keyPairText = (k: GeneratedKeyPair, { ssh }: { ssh: boolean }) =>
  ssh
    ? [`Public key (OpenSSH):\n${k.sshPublic}`, `Private key:\n${(k.sshPrivate ?? k.privatePem).trimEnd()}`, `Fingerprint: ${k.fingerprint}`].join('\n\n')
    : [
        `Public key (SPKI PEM):\n${k.publicPem.trimEnd()}`,
        `Private key (PKCS#8 PEM):\n${k.privatePem.trimEnd()}`,
        `Public key (OpenSSH):\n${k.sshPublic}`,
        `Fingerprint: ${k.fingerprint}`,
      ].join('\n\n')

const cryptoTools: EtchTool[] = [
  tool({
    name: 'hash-generate',
    description: 'Hash text (UTF-8) with SHA-1, SHA-256, SHA-384 and SHA-512, or compute HMACs when a key is given. One "ALGORITHM  digest" line each.',
    inputSchema: {
      input,
      hmacKey: z.string().optional().describe('Compute HMAC with this key instead of a plain digest'),
      ...digestOptions,
    },
    handler: ({ input, hmacKey, encoding, uppercase }) =>
      run(async () => {
        const all = await hashAll(input, hmacKey)
        return HASH_ALGORITHMS.map((a) => `${a}  ${encodeDigest(all[a], encoding, uppercase)}`).join('\n')
      }),
  }),
  tool({
    name: 'file-checksum',
    description:
      'Checksum file contents passed as Base64 (or plain UTF-8 text) with SHA-1/256/384/512, in sha256sum style. Optionally compare against an expected checksum.',
    inputSchema: {
      data: z.string().describe('The file contents'),
      dataEncoding: z.enum(['base64', 'utf8']).default('base64').describe('How data is encoded: base64 for binary files, utf8 for text'),
      filename: z.string().default('-').describe('Name to print next to each checksum'),
      expected: z.string().optional().describe('A checksum to compare against, e.g. "sha256:ab12..."; case and spaces are ignored'),
      ...digestOptions,
    },
    handler: ({ data, dataEncoding, filename, expected, encoding, uppercase }) =>
      run(async () => {
        let bytes: Uint8Array | string = data
        if (dataEncoding === 'base64') {
          try {
            bytes = fromBase64(data)
          } catch {
            throw new Error('data is not valid Base64')
          }
        }
        const all = await hashAll(bytes)
        const lines = HASH_ALGORITHMS.map((a) => `${encodeDigest(all[a], encoding, uppercase)}  ${filename}  (${a})`)
        if (expected?.trim()) {
          const match = HASH_ALGORITHMS.find((a) => checksumMatches(expected, all[a]))
          lines.push('', match ? `Expected checksum matches ${match}` : 'Expected checksum does not match any algorithm')
        }
        return lines.join('\n')
      }),
  }),
  tool({
    name: 'uuid-generate',
    description: 'Generate UUIDs: v4 (random) or v7 (time-ordered, sorts by creation time). One per line.',
    inputSchema: {
      version: z.enum(['v4', 'v7']).default('v4').describe('UUID version'),
      count: count(100),
      uppercase: z.boolean().default(false).describe('Upper-case hex digits'),
      hyphens: z.boolean().default(true).describe('Include hyphens'),
    },
    handler: ({ version, count, uppercase, hyphens }) =>
      run(() =>
        Array.from({ length: count }, () => {
          let id = version === 'v4' ? uuidv4() : uuidv7()
          if (!hyphens) id = id.replace(/-/g, '')
          return uppercase ? id.toUpperCase() : id
        }).join('\n'),
      ),
  }),
  tool({
    name: 'nanoid-generate',
    description: 'Generate Nano IDs (URL-safe random IDs). One per line.',
    inputSchema: {
      size: z.number().int().min(4).max(64).default(21).describe('Length of each ID'),
      alphabet: z.string().optional().describe('Characters to draw from; defaults to the URL-safe Nano ID alphabet'),
      count: count(100),
    },
    handler: ({ size, alphabet, count }) => run(() => Array.from({ length: count }, () => nanoid(size, alphabet || NANOID_ALPHABET)).join('\n')),
  }),
  tool({
    name: 'random-string-generate',
    description: 'Generate random strings from the chosen character sets, using a secure random source. One per line.',
    inputSchema: {
      length: z.number().int().min(4).max(128).default(24).describe('Length of each string'),
      lower: z.boolean().default(true).describe('Include a-z'),
      upper: z.boolean().default(true).describe('Include A-Z'),
      digits: z.boolean().default(true).describe('Include 0-9'),
      symbols: z.boolean().default(false).describe('Include symbols such as !@#$%'),
      excludeAmbiguous: z.boolean().default(false).describe('Leave out look-alike characters such as O, 0, I, l and 1'),
      count: count(100),
    },
    handler: (a) =>
      run(() => {
        const sets = (['lower', 'upper', 'digits', 'symbols'] as Charset[]).filter((c) => a[c])
        return Array.from({ length: a.count }, () => randomString(a.length, sets, a.excludeAmbiguous)).join('\n')
      }),
  }),
  tool({
    name: 'secret-key-generate',
    description: 'Generate a random symmetric secret, e.g. for HMAC signing or sessions.',
    inputSchema: {
      bits: z
        .union([z.literal(128), z.literal(256), z.literal(512)])
        .default(256)
        .describe('Key size in bits'),
      encoding: z.enum(SECRET_ENCODINGS).default('hex').describe('Output encoding'),
    },
    handler: ({ bits, encoding }) => run(() => generateSecret(bits, encoding)),
  }),
  tool({
    name: 'ssh-key-generate',
    description:
      'Generate an SSH key pair. Returns the OpenSSH public key line, the private key (OpenSSH format for Ed25519, PKCS#8 PEM otherwise, both readable by ssh) and the SHA256 fingerprint.',
    inputSchema: {
      type: z.enum(PAIR_TYPES).default('ed25519').describe('Key type'),
      comment: z.string().default('').describe('Comment appended to the public key, e.g. "you@host"'),
      rsaBits,
    },
    handler: ({ type, comment, rsaBits }) => run(async () => keyPairText(await generateKeyPair(type, { rsaBits, comment: comment.trim() }), { ssh: true })),
  }),
  tool({
    name: 'rsa-key-generate',
    description: 'Generate an RSA key pair. Returns SPKI and PKCS#8 PEM, the OpenSSH public key and its fingerprint.',
    inputSchema: { bits: rsaBits, comment: z.string().default('').describe('Comment appended to the OpenSSH public key') },
    handler: ({ bits, comment }) => run(async () => keyPairText(await generateKeyPair('rsa', { rsaBits: bits, comment: comment.trim() }), { ssh: false })),
  }),
  tool({
    name: 'key-pair-generate',
    description: 'Generate an Ed25519, ECDSA (P-256/P-384) or RSA key pair. Returns SPKI and PKCS#8 PEM, the OpenSSH public key and its fingerprint.',
    inputSchema: {
      type: z.enum(PAIR_TYPES).describe('Key type'),
      rsaBits,
      comment: z.string().default('').describe('Comment appended to the OpenSSH public key'),
    },
    handler: ({ type, rsaBits, comment }) => run(async () => keyPairText(await generateKeyPair(type, { rsaBits, comment: comment.trim() }), { ssh: false })),
  }),
  tool({
    name: 'jwt-decode',
    description:
      'Decode a JWT (a leading "Bearer " is fine) and return its header, payload, signature and expiry status as JSON. The signature is not verified.',
    inputSchema: { token: z.string().describe('The JWT') },
    handler: ({ token }) =>
      run(() => {
        const d = decodeJwt(token)
        return JSON.stringify({ header: d.header, payload: d.payload, signature: d.signature, status: timeStatus(d.payload), signatureVerified: false }, null, 2)
      }),
  }),
  tool({
    name: 'totp-generate',
    description: 'Generate the current TOTP (2FA) code for a Base32 secret, as an authenticator app would.',
    inputSchema: {
      secret: z.string().describe('Base32 secret, spaces and dashes allowed'),
      digits: z.union([z.literal(6), z.literal(8)]).default(6).describe('Code length'),
      period: z.union([z.literal(30), z.literal(60)]).default(30).describe('Seconds each code is valid'),
      algorithm: z.enum(OTP_ALGORITHMS).default('SHA1').describe('HMAC algorithm'),
      time: z.number().int().optional().describe('Unix time in milliseconds to compute the code for; defaults to now'),
    },
    handler: ({ secret, digits, period, algorithm, time }) =>
      run(async () => {
        const now = time ?? Date.now()
        const code = await totp(decodeSecret(secret), { digits, period, algorithm }, now)
        return `${code}\nValid for ${secondsLeft(period, now)} more seconds`
      }),
  }),
]

export const TOOLS: EtchTool[] = [...textTools, ...cryptoTools]

export function getTool(name: string): EtchTool {
  const t = TOOLS.find((x) => x.name === name)
  if (!t) throw new Error(`No MCP tool named ${name}`)
  return t
}

/** Validate arguments against the tool's schema (filling defaults), then run its handler. */
export async function callTool(name: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
  const t = getTool(name)
  return t.handler(z.object(t.inputSchema).parse(args))
}
