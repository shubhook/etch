// The tool registry. TOOLS are the flagship tools in the bento grid; CATALOG
// holds the Developer and Design tools listed below it. Adding a tool means
// adding one entry; the tools page, search, history and links read from here.

import { lazy, type ComponentType } from 'react'
import { DEFAULTS } from '../../core/defaults.ts'
import type { ToolId, ToolStateMap } from '../../core/types.ts'
import { BadgeIcon, CodeIcon, DiffIcon, GlobeIcon, ImageIcon, VideoIcon } from '../components/icons.tsx'
import { LANG_NAMES } from './langNames.ts'
import { BadgePreview, CodePreview, DiffPreview, ShotPreview } from './previews.tsx'
import { glyphIcon } from './text/kit.tsx'
import type { ToolProps } from './types.ts'

type Loader = () => Promise<ComponentType<never>>
const loaders = new Map<ToolId, Loader>()

/**
 * A tool view that is downloaded the first time it's opened, so each tool is
 * its own chunk and the tools page stays small. `preloadTool` starts the
 * download early (on hover) so opening feels instant.
 */
function lazyView<K extends ToolId>(id: K, load: () => Promise<ComponentType<ToolProps<K>>>): ComponentType<ToolProps<K>> {
  let pending: Promise<ComponentType<ToolProps<K>>> | null = null
  const once = () => (pending ??= load())
  loaders.set(id, once as unknown as Loader)
  return lazy(() => once().then((c) => ({ default: c }))) as unknown as ComponentType<ToolProps<K>>
}

/** The state with its transient (secret) fields reset, safe for links and history. */
export function shareableState<T extends ToolId>(id: T, state: ToolStateMap[T]): ToolStateMap[T] {
  const fields = (getTool(id).transient ?? []) as readonly (keyof ToolStateMap[T])[]
  if (!fields.length) return state
  const out = { ...state }
  for (const f of fields) out[f] = DEFAULTS[id][f]
  return out
}

export function preloadTool(id: ToolId) {
  void loaders.get(id)?.().catch(() => {})
}

/** Where a catalog tool lives on the tools page, and the names it is found by. */
export interface CatalogInfo<K extends ToolId = ToolId> {
  category: 'developer' | 'design'
  /** Subsection heading, e.g. "Text & encoding". */
  section: string
  /**
   * Other names this tool answers to in search (the jellykit tool names it
   * covers). `preset` opens the tool in the matching mode.
   */
  aliases?: { name: string; preset?: Partial<ToolStateMap[K]> }[]
}

export type ToolDef = {
  [K in ToolId]: {
    id: K
    name: string
    /** One line for the tools page card. */
    description: string
    /** Bento card size (lg 2×2, wide 2×1, sm 1×1). Flagship tools only. */
    size?: 'lg' | 'wide' | 'sm'
    Preview?: ComponentType<{ state: ToolStateMap[K] }>
    /** True for a tool with no settings panel (its few controls float over the canvas). */
    noPanel?: true
    /** Catalog tools only. */
    catalog?: CatalogInfo<K>
    /**
     * Fields that may hold secrets (tokens, keys, passwords). They stay in
     * memory while you work but are reset to their defaults before the state
     * goes into a share link, the URL or local history.
     */
    transient?: readonly (keyof ToolStateMap[K])[]
    Icon: ComponentType<{ size?: number }>
    View: ComponentType<ToolProps<K>>
    /** One-line summary of a saved state, for the history list. */
    describe: (state: ToolStateMap[K]) => string
  }
}[ToolId]

export const TOOLS: ToolDef[] = [
  {
    id: 'video',
    name: 'Video studio',
    description: 'Record a hover animation from any public page as an MP4.',
    size: 'lg',
    Icon: VideoIcon,
    View: lazyView('video', () => import('./VideoStudio.tsx').then((m) => m.VideoStudio)),
    describe: (s) => (s.page ? `${s.page.replace(/^https?:\/\//, '')} · ${s.aspect}, ${s.fps} fps` : 'No page yet'),
  },
  {
    id: 'webshot',
    name: 'Webpage shot',
    description: 'Capture a block of any public page, framed for posts.',
    size: 'wide',
    Preview: ShotPreview,
    Icon: GlobeIcon,
    View: lazyView('webshot', () => import('./WebShot.tsx').then((m) => m.WebShot)),
    describe: (s) => (s.page ? `${s.page.replace(/^https?:\/\//, '')}${s.select === 'auto' ? '' : ` · ${s.select}`}` : 'No page yet'),
  },
  {
    id: 'shot',
    name: 'Screenshot',
    description: 'Frame screenshots for posts.',
    size: 'sm',
    Preview: ShotPreview,
    Icon: ImageIcon,
    View: lazyView('shot', () => import('./Screenshot.tsx').then((m) => m.Screenshot)),
    describe: (s) => `${{ none: 'No frame', mac: 'macOS window', browser: 'Browser' }[s.chrome]}, ${s.aspect === 'auto' ? 'fit' : s.aspect}`,
  },
  {
    id: 'code',
    name: 'Code to image',
    description: 'Turn a snippet into a PNG you can post or paste.',
    size: 'sm',
    Preview: CodePreview,
    Icon: CodeIcon,
    View: lazyView('code', () => import('./CodeToImage.tsx').then((m) => m.CodeToImage)),
    describe: (s) => `${LANG_NAMES[s.lang]}, ${s.code.split('\n').length} lines`,
  },
  {
    id: 'diff',
    name: 'Diff',
    description: 'Compare two texts or JSON documents line by line.',
    size: 'wide',
    noPanel: true,
    Preview: DiffPreview,
    Icon: DiffIcon,
    View: lazyView('diff', () => import('./DiffJson.tsx').then((m) => m.DiffJson)),
    describe: (s) => `${s.mode}, ${s.left.length + s.right.length} chars`,
  },
  {
    id: 'badge',
    name: 'Badge',
    description: 'Make a shields-style SVG badge.',
    size: 'sm',
    Preview: BadgePreview,
    Icon: BadgeIcon,
    View: lazyView('badge', () => import('./BadgeGen.tsx').then((m) => m.BadgeGen)),
    describe: (s) => [s.label, s.message].filter(Boolean).join(' · ') || s.style,
  },
]

const glyphs = {
  json: glyphIcon('{}'),
  html: glyphIcon('</>'),
  css: glyphIcon('#'),
  sql: glyphIcon('SQL'),
  encode: glyphIcon('%'),
  case: glyphIcon('Aa'),
  unicode: glyphIcon('U+'),
  whitespace: glyphIcon('¶'),
  lorem: glyphIcon('Lo'),
}
const chars = (n: number) => `${n.toLocaleString()} chars`
const TEXT = 'Text & encoding'
const FORMAT = 'Formatters'
const CRYPTO = 'Crypto & IDs'
const NET = 'Networking & system'
const GEN = 'Generators & references'
const DATA = 'Data & code'
const REGEX = 'Regex'
const URLS = 'URLs'
const VERSIONS = 'Versions & schedules'
const HTTP = 'HTTP & APIs'
const TYPE = 'Typography & layout'
const COLOR = 'Color'
const CSSGEN = 'CSS generators'
const SVG = 'SVG & icons'
const PLAY = 'Playgrounds'
const lines = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'line' : 'lines'}`
const lineCount = (s: string) => (s ? s.split('\n').length : 0)

/** Developer and Design tools listed below the bento grid, grouped by section. */
export const CATALOG: ToolDef[] = [
  {
    id: 'json',
    name: 'JSON',
    description: 'Format, minify, validate and browse JSON.',
    Icon: glyphs.json,
    View: lazyView('json', () => import('./text/JsonTool.tsx').then((m) => m.JsonTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'JSON Formatter', preset: { mode: 'format' } },
        { name: 'JSON Validator', preset: { mode: 'format' } },
        { name: 'JSON Minifier', preset: { mode: 'minify' } },
        { name: 'JSON Viewer', preset: { mode: 'tree' } },
      ],
    },
  },
  {
    id: 'html',
    name: 'HTML formatter',
    description: 'Pretty-print or minify HTML.',
    Icon: glyphs.html,
    View: lazyView('html', () => import('./text/FormatterTool.tsx').then((m) => m.HtmlTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'HTML Formatter', preset: { mode: 'format' } },
        { name: 'HTML Minifier', preset: { mode: 'minify' } },
      ],
    },
  },
  {
    id: 'css',
    name: 'CSS formatter',
    description: 'Pretty-print or minify stylesheets.',
    Icon: glyphs.css,
    View: lazyView('css', () => import('./text/FormatterTool.tsx').then((m) => m.CssTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'CSS Formatter', preset: { mode: 'format' } },
        { name: 'CSS Minifier', preset: { mode: 'minify' } },
      ],
    },
  },
  {
    id: 'sql',
    name: 'SQL formatter',
    description: 'Lay out queries clause by clause, or minify them.',
    Icon: glyphs.sql,
    View: lazyView('sql', () => import('./text/FormatterTool.tsx').then((m) => m.SqlTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'SQL Formatter', preset: { mode: 'format' } },
        { name: 'SQL Minifier', preset: { mode: 'minify' } },
      ],
    },
  },
  {
    id: 'yaml',
    name: 'YAML',
    description: 'Format YAML, or convert between YAML and JSON.',
    Icon: glyphIcon('yml'),
    View: lazyView('yaml', () => import('./data/YamlTool.tsx').then((m) => m.YamlTool)),
    describe: (s) => `${({ format: 'Format', tojson: 'YAML to JSON', fromjson: 'JSON to YAML' })[s.mode]}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'YAML Formatter', preset: { mode: 'format' } },
        { name: 'YAML Validator', preset: { mode: 'format' } },
        { name: 'YAML to JSON', preset: { mode: 'tojson' } },
        { name: 'JSON to YAML', preset: { mode: 'fromjson' } },
      ],
    },
  },
  {
    id: 'xml',
    name: 'XML formatter',
    description: 'Validate, pretty-print or minify XML.',
    Icon: glyphIcon('<x>'),
    View: lazyView('xml', () => import('./data/XmlTool.tsx').then((m) => m.XmlTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: FORMAT,
      aliases: [
        { name: 'XML Formatter', preset: { mode: 'format' } },
        { name: 'XML Validator', preset: { mode: 'format' } },
        { name: 'XML Minifier', preset: { mode: 'minify' } },
      ],
    },
  },
  {
    id: 'encode',
    name: 'Encode / decode',
    description: 'Base64, URL, HTML, hex, binary, Base32, Morse and more.',
    Icon: glyphs.encode,
    View: lazyView('encode', () => import('./text/EncodeTool.tsx').then((m) => m.EncodeTool)),
    describe: (s) => `${s.codec} ${s.direction}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: TEXT,
      aliases: [
        { name: 'Base64 Encode / Decode', preset: { codec: 'base64' } },
        { name: 'URL Encoder / Decoder', preset: { codec: 'url' } },
        { name: 'HTML Encoder / Decoder', preset: { codec: 'html' } },
        { name: 'Hex Converter', preset: { codec: 'hex' } },
        { name: 'Binary Converter', preset: { codec: 'binary' } },
        { name: 'ASCII Converter', preset: { codec: 'decimal' } },
        { name: 'Octal Converter', preset: { codec: 'octal' } },
        { name: 'Unicode Converter', preset: { codec: 'unicode' } },
        { name: 'Base32 Encode / Decode', preset: { codec: 'base32' } },
        { name: 'ROT13', preset: { codec: 'rot13' } },
        { name: 'Morse Code Converter', preset: { codec: 'morse' } },
      ],
    },
  },
  {
    id: 'case',
    name: 'Case converter',
    description: 'camelCase, snake_case, kebab-case, PascalCase and more.',
    Icon: glyphs.case,
    View: lazyView('case', () => import('./text/CaseTool.tsx').then((m) => m.CaseTool)),
    describe: (s) => `${s.style}, ${s.input.split('\n').length} lines`,
    catalog: {
      category: 'developer',
      section: TEXT,
      aliases: [
        { name: 'camelCase Converter', preset: { style: 'camel' } },
        { name: 'snake_case Converter', preset: { style: 'snake' } },
        { name: 'kebab-case Converter', preset: { style: 'kebab' } },
        { name: 'PascalCase Converter', preset: { style: 'pascal' } },
        { name: 'CONSTANT_CASE Converter', preset: { style: 'constant' } },
      ],
    },
  },
  {
    id: 'unicode',
    name: 'Unicode inspector',
    description: 'See every character, code point and byte.',
    Icon: glyphs.unicode,
    View: lazyView('unicode', () => import('./text/UnicodeTool.tsx').then((m) => m.UnicodeTool)),
    describe: (s) => chars([...s.input].length),
    catalog: { category: 'developer', section: TEXT, aliases: [{ name: 'Unicode Inspector' }] },
  },
  {
    id: 'whitespace',
    name: 'Whitespace visualizer',
    description: 'Reveal tabs, line endings and invisible characters.',
    Icon: glyphs.whitespace,
    View: lazyView('whitespace', () => import('./text/WhitespaceTool.tsx').then((m) => m.WhitespaceTool)),
    describe: (s) => chars(s.input.length),
    catalog: { category: 'developer', section: TEXT, aliases: [{ name: 'Whitespace Visualizer' }] },
  },
  {
    id: 'lorem',
    name: 'Lorem ipsum',
    description: 'Placeholder paragraphs, sentences or words.',
    Icon: glyphs.lorem,
    View: lazyView('lorem', () => import('./text/LoremTool.tsx').then((m) => m.LoremTool)),
    describe: (s) => `${s.count} ${s.unit}`,
    catalog: { category: 'developer', section: TEXT, aliases: [{ name: 'Lorem Ipsum Generator' }] },
  },
  {
    id: 'hash',
    name: 'Hash',
    description: 'SHA-1, SHA-256, SHA-384, SHA-512 and HMAC of text or files.',
    Icon: glyphIcon('#!'),
    View: lazyView('hash', () => import('./crypto/HashTool.tsx').then((m) => m.HashTool)),
    describe: (s) => `${s.source}${s.useHmac ? ', HMAC' : ''}`,
    transient: ['input', 'hmacKey'],
    catalog: {
      category: 'developer',
      section: CRYPTO,
      aliases: [
        { name: 'Hash Generator', preset: { source: 'text', useHmac: false } },
        { name: 'SHA-256 Hash', preset: { source: 'text' } },
        { name: 'HMAC Generator', preset: { useHmac: true } },
        { name: 'File Hash / Checksum', preset: { source: 'file' } },
      ],
    },
  },
  {
    id: 'ids',
    name: 'ID generator',
    description: 'UUID v4 and v7, Nano ID and random strings.',
    Icon: glyphIcon('ID'),
    View: lazyView('ids', () => import('./crypto/IdsTool.tsx').then((m) => m.IdsTool)),
    describe: (s) => `${s.count} × ${s.kind}`,
    catalog: {
      category: 'developer',
      section: CRYPTO,
      aliases: [
        { name: 'UUID Generator', preset: { kind: 'uuid4' } },
        { name: 'UUID v7 Generator', preset: { kind: 'uuid7' } },
        { name: 'Nano ID Generator', preset: { kind: 'nanoid' } },
        { name: 'Random String Generator', preset: { kind: 'random' } },
      ],
    },
  },
  {
    id: 'keys',
    name: 'Key generator',
    description: 'SSH and PEM key pairs (Ed25519, ECDSA, RSA) and secrets.',
    Icon: glyphIcon('KEY'),
    View: lazyView('keys', () => import('./crypto/KeysTool.tsx').then((m) => m.KeysTool)),
    describe: (s) => (s.type === 'rsa' ? `RSA ${s.rsaBits}` : s.type),
    catalog: {
      category: 'developer',
      section: CRYPTO,
      aliases: [
        { name: 'SSH Key Generator', preset: { type: 'ed25519' } },
        { name: 'RSA Key Generator', preset: { type: 'rsa' } },
        { name: 'Key Pair Generator', preset: { type: 'ed25519' } },
        { name: 'ECDSA Key Generator', preset: { type: 'ecdsa-p256' } },
        { name: 'Secret Key Generator', preset: { type: 'secret' } },
      ],
    },
  },
  {
    id: 'jwt',
    name: 'JWT decoder',
    description: "Read a token's header, payload and expiry.",
    Icon: glyphIcon('JWT'),
    View: lazyView('jwt', () => import('./crypto/JwtTool.tsx').then((m) => m.JwtTool)),
    describe: () => 'token',
    transient: ['token'],
    catalog: { category: 'developer', section: CRYPTO, aliases: [{ name: 'JWT Decoder' }] },
  },
  {
    id: 'totp',
    name: '2FA codes',
    description: 'Live TOTP codes from a secret, like an authenticator app.',
    Icon: glyphIcon('2FA'),
    View: lazyView('totp', () => import('./crypto/TotpTool.tsx').then((m) => m.TotpTool)),
    describe: (s) => [s.issuer, s.account].filter(Boolean).join(' · ') || 'TOTP',
    transient: ['secret'],
    catalog: {
      category: 'developer',
      section: CRYPTO,
      aliases: [{ name: '2FA Code Generator' }, { name: 'TOTP Generator' }],
    },
  },
  {
    id: 'subnet',
    name: 'Subnet calculator',
    description: 'IPv4 and IPv6 CIDR blocks, splitting and range to CIDR.',
    Icon: glyphIcon('/24'),
    View: lazyView('subnet', () => import('./net/SubnetTool.tsx').then((m) => m.SubnetTool)),
    describe: (s) => (s.mode === 'cidr' ? s.cidr : s.range),
    catalog: {
      category: 'developer',
      section: NET,
      aliases: [
        { name: 'Subnet Calculator', preset: { mode: 'cidr' } },
        { name: 'CIDR Calculator', preset: { mode: 'cidr' } },
        { name: 'IPv6 Calculator', preset: { mode: 'cidr', cidr: '2001:db8:abcd::/48' } },
        { name: 'IP Range to CIDR', preset: { mode: 'range' } },
      ],
    },
  },
  {
    id: 'ip',
    name: 'IP address converter',
    description: 'Addresses as integer, hex, binary, IPv6 and reverse DNS.',
    Icon: glyphIcon('IP'),
    View: lazyView('ip', () => import('./net/IpTool.tsx').then((m) => m.IpTool)),
    describe: (s) => s.input.trim().split('\n')[0] || 'addresses',
    catalog: {
      category: 'developer',
      section: NET,
      aliases: [
        { name: 'IP Address Converter', preset: { target: 'all' } },
        { name: 'IP to Integer', preset: { target: 'decimal' } },
        { name: 'IPv6 Expander', preset: { target: 'expanded' } },
        { name: 'Reverse DNS (PTR) Name', preset: { target: 'reverse' } },
      ],
    },
  },
  {
    id: 'chmod',
    name: 'chmod calculator',
    description: 'Unix permissions as octal, rwx and a chmod command.',
    Icon: glyphIcon('rwx'),
    View: lazyView('chmod', () => import('./net/ChmodTool.tsx').then((m) => m.ChmodTool)),
    describe: (s) => `${(s.mode & 0o7777).toString(8).padStart(3, '0')} ${s.file}`.trim(),
    catalog: {
      category: 'developer',
      section: NET,
      aliases: [{ name: 'chmod Calculator' }, { name: 'Unix Permissions Calculator' }],
    },
  },
  {
    id: 'mock',
    name: 'Mock data',
    description: 'Fake users, products or orders as JSON, CSV or SQL.',
    Icon: glyphIcon('[{}]'),
    View: lazyView('mock', () => import('./gen/MockTool.tsx').then((m) => m.MockTool)),
    describe: (s) => `${s.count} rows, ${s.format.toUpperCase()}`,
    catalog: {
      category: 'developer',
      section: GEN,
      aliases: [
        { name: 'Mock Data Generator' },
        { name: 'Mock JSON Generator', preset: { format: 'json' } },
        { name: 'Mock CSV Generator', preset: { format: 'csv' } },
        { name: 'SQL Insert Generator', preset: { format: 'sql' } },
      ],
    },
  },
  {
    id: 'gitignore',
    name: '.gitignore generator',
    description: 'Combine templates for languages, tools, systems and editors.',
    Icon: glyphIcon('.gi'),
    View: lazyView('gitignore', () => import('./gen/GitignoreTool.tsx').then((m) => m.GitignoreTool)),
    describe: (s) => s.templates.join(', ') || 'empty',
    catalog: { category: 'developer', section: GEN, aliases: [{ name: 'Gitignore Generator' }] },
  },
  {
    id: 'git',
    name: 'Commit and branch names',
    description: 'Conventional Commits messages and git branch names.',
    Icon: glyphIcon('git'),
    View: lazyView('git', () => import('./gen/GitTool.tsx').then((m) => m.GitTool)),
    describe: (s) => (s.mode === 'commit' ? `${s.type}: ${s.description}` : s.title || 'branch'),
    catalog: {
      category: 'developer',
      section: GEN,
      aliases: [
        { name: 'Conventional Commit Builder', preset: { mode: 'commit' } },
        { name: 'Git Branch Name Generator', preset: { mode: 'branch' } },
      ],
    },
  },
  {
    id: 'httpref',
    name: 'HTTP reference',
    description: 'Status codes, headers and MIME types, searchable.',
    Icon: glyphIcon('404'),
    View: lazyView('httpref', () => import('./gen/HttpRefTool.tsx').then((m) => m.HttpRefTool)),
    describe: (s) => ({ status: 'Status codes', headers: 'Headers', mime: 'MIME types' })[s.ref] + (s.query ? `: ${s.query}` : ''),
    catalog: {
      category: 'developer',
      section: GEN,
      aliases: [
        { name: 'HTTP Status Codes', preset: { ref: 'status', query: '' } },
        { name: 'HTTP Headers Reference', preset: { ref: 'headers', query: '' } },
        { name: 'MIME Type Lookup', preset: { ref: 'mime', query: '' } },
      ],
    },
  },
  {
    id: 'browser',
    name: 'Browser inspector',
    description: 'Parse a User-Agent, see browser details, inspect key events.',
    Icon: glyphIcon('UA'),
    View: lazyView('browser', () => import('./gen/BrowserTool.tsx').then((m) => m.BrowserTool)),
    describe: (s) => ({ ua: 'User agent', info: 'Browser info', keyboard: 'Keyboard' })[s.mode],
    catalog: {
      category: 'developer',
      section: GEN,
      aliases: [
        { name: 'User-Agent Inspector', preset: { mode: 'ua' } },
        { name: 'Browser Info', preset: { mode: 'info' } },
        { name: 'Keyboard Inspector', preset: { mode: 'keyboard' } },
      ],
    },
  },
  {
    id: 'jsonschema',
    name: 'JSON Schema generator',
    description: 'Infer a JSON Schema from sample JSON.',
    Icon: glyphIcon('{$}'),
    View: lazyView('jsonschema', () => import('./data/CodegenTools.tsx').then((m) => m.JsonSchemaTool)),
    describe: (s) => `Draft ${s.draft}, ${chars(s.input.length)}`,
    catalog: { category: 'developer', section: DATA, aliases: [{ name: 'JSON Schema Generator' }] },
  },
  {
    id: 'jsonts',
    name: 'JSON to TypeScript',
    description: 'Interfaces or types from sample JSON.',
    Icon: glyphIcon('TS'),
    View: lazyView('jsonts', () => import('./data/CodegenTools.tsx').then((m) => m.JsonTsTool)),
    describe: (s) => `${s.rootName || 'Root'} ${s.style}`,
    catalog: { category: 'developer', section: DATA, aliases: [{ name: 'JSON to TypeScript' }] },
  },
  {
    id: 'jsonpath',
    name: 'JSONPath tester',
    description: 'Run a JSONPath query (RFC 9535) against JSON.',
    Icon: glyphIcon('$.'),
    View: lazyView('jsonpath', () => import('./data/JsonPathTool.tsx').then((m) => m.JsonPathTool)),
    describe: (s) => s.path || 'JSONPath',
    catalog: { category: 'developer', section: DATA, aliases: [{ name: 'JSONPath Tester' }] },
  },
  {
    id: 'sqlinsert',
    name: 'SQL INSERT generator',
    description: 'INSERT statements from JSON or CSV rows.',
    Icon: glyphIcon('INS'),
    View: lazyView('sqlinsert', () => import('./data/SqlTools.tsx').then((m) => m.SqlInsertTool)),
    describe: (s) => `${s.source.toUpperCase()} to ${s.table || 'table'}, ${s.dialect}`,
    catalog: {
      category: 'developer',
      section: DATA,
      aliases: [
        { name: 'JSON to SQL', preset: { source: 'json' } },
        { name: 'CSV to SQL', preset: { source: 'csv' } },
      ],
    },
  },
  {
    id: 'sqlin',
    name: 'SQL IN clause',
    description: 'Turn a list of values into an IN (...) clause.',
    Icon: glyphIcon('IN'),
    View: lazyView('sqlin', () => import('./data/SqlTools.tsx').then((m) => m.SqlInTool)),
    describe: (s) => `${s.column || 'column'} ${s.negate ? 'NOT IN' : 'IN'}`,
    catalog: { category: 'developer', section: DATA, aliases: [{ name: 'SQL IN Clause Builder' }] },
  },
  {
    id: 'regex',
    name: 'Regex',
    description: 'Test, extract, split and escape with regular expressions.',
    Icon: glyphIcon('.*'),
    View: lazyView('regex', () => import('./regex/RegexTool.tsx').then((m) => m.RegexTool)),
    describe: (s) => (s.mode === 'patterns' ? 'Patterns' : s.mode === 'escape' ? 'Escape' : `/${s.pattern}/${s.flags}`),
    catalog: {
      category: 'developer',
      section: REGEX,
      aliases: [
        { name: 'Regex Tester', preset: { mode: 'test' } },
        { name: 'Regex Match Extractor', preset: { mode: 'extract' } },
        { name: 'Regex Splitter', preset: { mode: 'split' } },
        { name: 'Regex Escape', preset: { mode: 'escape' } },
        { name: 'Regex Patterns', preset: { mode: 'patterns' } },
      ],
    },
  },
  {
    id: 'url',
    name: 'URL parser',
    description: 'Split a URL into scheme, host, path, query and fragment.',
    Icon: glyphIcon('://'),
    View: lazyView('url', () => import('./url/UrlTools.tsx').then((m) => m.UrlTool)),
    describe: (s) => s.input.slice(0, 60) || 'URL',
    catalog: { category: 'developer', section: URLS, aliases: [{ name: 'URL Parser' }] },
  },
  {
    id: 'github',
    name: 'GitHub URL parser',
    description: 'Owner, repo, ref and path, plus clone, raw and API links.',
    Icon: glyphIcon('gh'),
    View: lazyView('github', () => import('./url/UrlTools.tsx').then((m) => m.GithubTool)),
    describe: (s) => s.input.replace(/^https?:\/\/(www\.)?github\.com\//, '').slice(0, 60) || 'GitHub URL',
    catalog: { category: 'developer', section: URLS, aliases: [{ name: 'GitHub URL Parser' }] },
  },
  {
    id: 'urlclean',
    name: 'URL cleaner',
    description: 'Strip tracking parameters from links.',
    Icon: glyphIcon('?✕'),
    View: lazyView('urlclean', () => import('./url/UrlTools.tsx').then((m) => m.UrlCleanTool)),
    describe: (s) => {
      const n = s.input.split('\n').filter((l) => l.trim()).length
      return `${n} ${n === 1 ? 'URL' : 'URLs'}`
    },
    catalog: {
      category: 'developer',
      section: URLS,
      aliases: [
        { name: 'URL Cleaner', preset: { mode: 'tracking' } },
        { name: 'UTM Cleaner', preset: { mode: 'utm' } },
        { name: 'Remove Query String', preset: { mode: 'all' } },
      ],
    },
  },
  {
    id: 'utm',
    name: 'UTM builder',
    description: 'Tag a link with utm_source, utm_medium and utm_campaign.',
    Icon: glyphIcon('utm'),
    View: lazyView('utm', () => import('./url/UrlTools.tsx').then((m) => m.UtmTool)),
    describe: (s) => [s.source, s.medium, s.campaign].filter(Boolean).join(' / ') || 'UTM link',
    catalog: { category: 'developer', section: URLS, aliases: [{ name: 'UTM Builder' }] },
  },
  {
    id: 'query',
    name: 'Query string',
    description: 'Parse a query string to JSON, or build one from JSON.',
    Icon: glyphIcon('?&'),
    View: lazyView('query', () => import('./url/UrlTools.tsx').then((m) => m.QueryTool)),
    describe: (s) => `${s.mode === 'parse' ? 'Parse' : 'Build'}, ${chars(s.input.length)}`,
    catalog: {
      category: 'developer',
      section: URLS,
      aliases: [
        { name: 'Query String Parser', preset: { mode: 'parse' } },
        { name: 'Query String Builder', preset: { mode: 'build' } },
      ],
    },
  },
  {
    id: 'semver',
    name: 'SemVer',
    description: 'Parse and bump versions, check ranges, sort lists.',
    Icon: glyphIcon('1.2'),
    View: lazyView('semver', () => import('./dev/SemverTool.tsx').then((m) => m.SemverTool)),
    describe: (s) => (s.mode === 'range' ? s.range : s.mode === 'sort' ? 'Sort versions' : s.version),
    catalog: {
      category: 'developer',
      section: VERSIONS,
      aliases: [
        { name: 'SemVer Calculator', preset: { mode: 'version' } },
        { name: 'SemVer Parser', preset: { mode: 'version' } },
        { name: 'SemVer Range Checker', preset: { mode: 'range' } },
        { name: 'Version Sorter', preset: { mode: 'sort' } },
      ],
    },
  },
  {
    id: 'cron',
    name: 'Cron expression',
    description: 'Read a cron schedule in English and see its next runs.',
    Icon: glyphIcon('*/5'),
    View: lazyView('cron', () => import('./dev/CronTool.tsx').then((m) => m.CronTool)),
    describe: (s) => s.expression,
    catalog: {
      category: 'developer',
      section: VERSIONS,
      aliases: [{ name: 'Cron Expression Helper' }, { name: 'Cron Parser' }],
    },
  },
  {
    id: 'httpclient',
    name: 'HTTP client',
    description: 'Send requests from the browser to CORS-enabled APIs.',
    Icon: glyphIcon('GET'),
    View: lazyView('httpclient', () => import('./http/HttpClientTool.tsx').then((m) => m.HttpClientTool)),
    describe: (s) => `${s.method} ${s.url}`,
    transient: ['token', 'password'],
    catalog: {
      category: 'developer',
      section: HTTP,
      aliases: [{ name: 'HTTP Client' }, { name: 'REST Client' }, { name: 'API Tester' }],
    },
  },
  {
    id: 'curlconv',
    name: 'cURL converter',
    description: 'Turn a curl command into fetch, Axios, Python, Go or PHP.',
    Icon: glyphIcon('cURL'),
    View: lazyView('curlconv', () => import('./http/CurlConvTool.tsx').then((m) => m.CurlConvTool)),
    describe: (s) => ({ fetch: 'fetch', axios: 'Axios', python: 'Python', go: 'Go', php: 'PHP' })[s.target],
    // A pasted command often carries tokens and cookies.
    transient: ['input'],
    catalog: {
      category: 'developer',
      section: HTTP,
      aliases: [
        { name: 'cURL Converter' },
        { name: 'cURL to fetch', preset: { target: 'fetch' } },
        { name: 'cURL to Axios', preset: { target: 'axios' } },
        { name: 'cURL to Python', preset: { target: 'python' } },
        { name: 'cURL to Go', preset: { target: 'go' } },
        { name: 'cURL to PHP', preset: { target: 'php' } },
      ],
    },
  },
  {
    id: 'curlgen',
    name: 'cURL generator',
    description: 'Fill in a request and get the curl command for it.',
    Icon: glyphIcon('$_'),
    View: lazyView('curlgen', () => import('./http/CurlGenTool.tsx').then((m) => m.CurlGenTool)),
    describe: (s) => `${s.method} ${s.url}`,
    transient: ['token', 'password'],
    catalog: { category: 'developer', section: HTTP, aliases: [{ name: 'cURL Generator' }, { name: 'cURL Builder' }] },
  },
  {
    id: 'typescale',
    name: 'Type scale',
    description: 'Modular font sizes, fixed or fluid with clamp().',
    Icon: glyphIcon('Aa'),
    View: lazyView('typescale', () => import('./design/TypeScaleTool.tsx').then((m) => m.TypeScaleTool)),
    describe: (s) => `${s.base}px × ${s.ratio}${s.fluid ? ', fluid' : ''}`,
    catalog: {
      category: 'design',
      section: TYPE,
      aliases: [
        { name: 'Type Scale Generator', preset: { fluid: false } },
        { name: 'Responsive Font Calculator', preset: { fluid: true } },
        { name: 'Fluid Typography (clamp)', preset: { fluid: true } },
      ],
    },
  },
  {
    id: 'fonts',
    name: 'Fonts',
    description: 'Preview Google Fonts or your own files, and try pairings.',
    Icon: glyphIcon('Ag'),
    View: lazyView('fonts', () => import('./design/FontsTool.tsx').then((m) => m.FontsTool)),
    describe: (s) => (s.mode === 'pairing' ? `${s.heading} + ${s.body}` : `Preview, ${s.category}`),
    catalog: {
      category: 'design',
      section: TYPE,
      aliases: [
        { name: 'Font Preview', preset: { mode: 'preview' } },
        { name: 'Font Pairing', preset: { mode: 'pairing' } },
      ],
    },
  },
  {
    id: 'units',
    name: 'CSS units',
    description: 'px, rem, em, vw, vh, pt and more, converted.',
    Icon: glyphIcon('rem'),
    View: lazyView('units', () => import('./design/UnitsTool.tsx').then((m) => m.UnitsTool)),
    describe: (s) => `${s.value}${s.unit}`,
    catalog: {
      category: 'design',
      section: TYPE,
      aliases: [
        { name: 'px / rem / em Converter', preset: { unit: 'px' } },
        { name: 'Viewport Unit Calculator', preset: { unit: 'vw' } },
      ],
    },
  },
  {
    id: 'spacing',
    name: 'Spacing scale',
    description: 'Spacing tokens on a 4px or 8px grid, and snapping to it.',
    Icon: glyphIcon('[ ]'),
    View: lazyView('spacing', () => import('./design/SpacingTool.tsx').then((m) => m.SpacingTool)),
    describe: (s) => `${s.base}px grid, ${s.count} steps`,
    catalog: {
      category: 'design',
      section: TYPE,
      aliases: [
        { name: 'Spacing Calculator' },
        { name: '8px Grid Calculator', preset: { base: 8 } },
      ],
    },
  },
  {
    id: 'ratio',
    name: 'Ratio calculator',
    description: 'Aspect ratios, resizing, and golden-ratio proportions.',
    Icon: glyphIcon('16:9'),
    View: lazyView('ratio', () => import('./design/RatioTool.tsx').then((m) => m.RatioTool)),
    describe: (s) => (s.mode === 'aspect' ? `${s.width} × ${s.height}` : `φ of ${s.golden}`),
    catalog: {
      category: 'design',
      section: TYPE,
      aliases: [
        { name: 'Aspect Ratio Calculator', preset: { mode: 'aspect' } },
        { name: 'Golden Ratio Calculator', preset: { mode: 'golden' } },
      ],
    },
  },
  {
    id: 'print',
    name: 'Print size',
    description: 'Pixels to inches and cm at any DPI, with paper sizes.',
    Icon: glyphIcon('DPI'),
    View: lazyView('print', () => import('./design/PrintTool.tsx').then((m) => m.PrintTool)),
    describe: (s) => `${s.width} × ${s.height} at ${s.dpi} DPI`,
    catalog: { category: 'design', section: TYPE, aliases: [{ name: 'DPI and Print Size Calculator' }] },
  },
  {
    id: 'color',
    name: 'Color converter',
    description: 'Pick a color; get HEX, RGB, HSL, OKLCH and shades.',
    Icon: glyphIcon('#'),
    View: lazyView('color', () => import('./color/ColorTool.tsx').then((m) => m.ColorTool)),
    describe: (s) => s.value,
    catalog: { category: 'design', section: COLOR, aliases: [{ name: 'Color Picker' }, { name: 'Color Converter (HEX, RGB, HSL, OKLCH)' }] },
  },
  {
    id: 'contrast',
    name: 'Contrast checker',
    description: 'WCAG and APCA contrast, fixes and color-blind previews.',
    Icon: glyphIcon('AA'),
    View: lazyView('contrast', () => import('./color/ContrastTool.tsx').then((m) => m.ContrastTool)),
    describe: (s) => `${s.fg} on ${s.bg}`,
    catalog: { category: 'design', section: COLOR, aliases: [{ name: 'Contrast Checker (WCAG)' }, { name: 'Color Blindness Simulator (colors)' }] },
  },
  {
    id: 'palette',
    name: 'Palette generator',
    description: 'Harmonies and a 50–950 scale from one color, as tokens.',
    Icon: glyphIcon('●●'),
    View: lazyView('palette', () => import('./color/PaletteTool.tsx').then((m) => m.PaletteTool)),
    describe: (s) => `${s.base}, ${s.harmony}`,
    catalog: { category: 'design', section: COLOR, aliases: [{ name: 'Palette Generator' }, { name: 'Tailwind Color Scale' }] },
  },
  {
    id: 'imagecolors',
    name: 'Image colors',
    description: 'Palette and eyedropper from an image; color-blind preview.',
    Icon: glyphIcon('img'),
    View: lazyView('imagecolors', () => import('./color/ImageColorsTool.tsx').then((m) => m.ImageColorsTool)),
    describe: (s) => (s.mode === 'palette' ? `${s.count} colors` : s.vision),
    catalog: {
      category: 'design',
      section: COLOR,
      aliases: [
        { name: 'Palette from Image', preset: { mode: 'palette' } },
        { name: 'Color Extractor', preset: { mode: 'palette' } },
        { name: 'Color Blindness Simulator', preset: { mode: 'simulate' } },
      ],
    },
  },
  {
    id: 'gradient',
    name: 'Gradient generator',
    description: 'Linear, radial, conic and mesh gradients as CSS and PNG.',
    Icon: glyphIcon('grd'),
    View: lazyView('gradient', () => import('./color/GradientTool.tsx').then((m) => m.GradientTool)),
    describe: (s) => `${s.kind}, ${s.stops.length} colors`,
    catalog: {
      category: 'design',
      section: COLOR,
      aliases: [
        { name: 'Gradient Generator', preset: { kind: 'linear' } },
        { name: 'Mesh Gradient Generator', preset: { kind: 'mesh' } },
        { name: 'Background Generator', preset: { kind: 'mesh' } },
      ],
    },
  },
  {
    id: 'pattern',
    name: 'Pattern generator',
    description: 'Dots, grids, stripes, checkers and noise as CSS and PNG.',
    Icon: glyphIcon('pat'),
    View: lazyView('pattern', () => import('./color/PatternTool.tsx').then((m) => m.PatternTool)),
    describe: (s) => s.kind,
    catalog: {
      category: 'design',
      section: COLOR,
      aliases: [
        { name: 'Pattern Generator', preset: { kind: 'dots' } },
        { name: 'CSS Pattern Generator', preset: { kind: 'grid' } },
        { name: 'Noise Texture Generator', preset: { kind: 'noise' } },
        { name: 'CSS Noise Generator', preset: { kind: 'noise' } },
      ],
    },
  },
  {
    id: 'shadow',
    name: 'Shadow generator',
    description: 'Layered box shadows and text shadows.',
    Icon: glyphIcon('shd'),
    View: lazyView('shadow', () => import('./css/ShadowTool.tsx').then((m) => m.ShadowTool)),
    describe: (s) => `${s.mode} shadow, ${s.layers.length} layers`,
    catalog: {
      category: 'design',
      section: CSSGEN,
      aliases: [
        { name: 'Shadow Generator', preset: { mode: 'box' } },
        { name: 'Text Shadow Generator', preset: { mode: 'text', layers: [{ x: 0, y: 2, blur: 8, spread: 0, color: '#0f172a', opacity: 30, inset: false }], surface: '#111111' } },
      ],
    },
  },
  {
    id: 'radius',
    name: 'Border radius',
    description: 'Corner radii and organic CSS blobs.',
    Icon: glyphIcon('rad'),
    View: lazyView('radius', () => import('./css/RadiusTool.tsx').then((m) => m.RadiusTool)),
    describe: (s) => (s.mode === 'blob' ? 'blob' : `${s.tl}${s.unit}`),
    catalog: {
      category: 'design',
      section: CSSGEN,
      aliases: [
        { name: 'Border Radius Generator', preset: { mode: 'corners' } },
        { name: 'CSS Blob Generator', preset: { mode: 'blob' } },
      ],
    },
  },
  {
    id: 'surface',
    name: 'Card styles',
    description: 'Glassmorphism, neumorphism and neo-brutalism as CSS.',
    Icon: glyphIcon('card'),
    View: lazyView('surface', () => import('./css/SurfaceTool.tsx').then((m) => m.SurfaceTool)),
    describe: (s) => ({ glass: 'Glassmorphism', neu: 'Neumorphism', brutal: 'Neo-brutalism' })[s.style],
    catalog: {
      category: 'design',
      section: CSSGEN,
      aliases: [
        { name: 'Glassmorphism Generator', preset: { style: 'glass' } },
        { name: 'Neumorphism Generator', preset: { style: 'neu' } },
        { name: 'Neo-Brutalism Generator', preset: { style: 'brutal' } },
      ],
    },
  },
  {
    id: 'button',
    name: 'Button generator',
    description: 'A CSS button with hover, press and focus states.',
    Icon: glyphIcon('btn'),
    View: lazyView('button', () => import('./css/ButtonTool.tsx').then((m) => m.ButtonTool)),
    describe: (s) => s.label || 'Button',
    catalog: { category: 'design', section: CSSGEN, aliases: [{ name: 'CSS Button Generator' }] },
  },
  {
    id: 'clamp',
    name: 'clamp() generator',
    description: 'Fluid CSS values between two viewport widths.',
    Icon: glyphIcon('clp'),
    View: lazyView('clamp', () => import('./css/ClampTool.tsx').then((m) => m.ClampTool)),
    describe: (s) => `${s.property} ${s.minSize}→${s.maxSize}px`,
    catalog: { category: 'design', section: CSSGEN, aliases: [{ name: 'CSS clamp() Generator' }] },
  },
  {
    id: 'svgview',
    name: 'SVG viewer',
    description: 'Render SVG markup and inspect its size, elements, colors and ids.',
    Icon: glyphIcon('svg'),
    View: lazyView('svgview', () => import('./svg/SvgViewTool.tsx').then((m) => m.SvgViewTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    catalog: {
      category: 'design',
      section: SVG,
      aliases: [
        { name: 'SVG Viewer', preset: { mode: 'view' } },
        { name: 'SVG Inspector', preset: { mode: 'inspect' } },
      ],
    },
  },
  {
    id: 'svgo',
    name: 'SVG optimizer',
    description: 'Shrink SVG files with svgo, with a before and after preview.',
    Icon: glyphIcon('min'),
    View: lazyView('svgo', () => import('./svg/SvgoTool.tsx').then((m) => m.SvgoTool)),
    describe: (s) => `${s.precision} dp${s.multipass ? ', multipass' : ''}, ${chars(s.input.length)}`,
    catalog: { category: 'design', section: SVG, aliases: [{ name: 'SVG Optimizer' }, { name: 'SVG Minifier' }] },
  },
  {
    id: 'svgpng',
    name: 'SVG to PNG',
    description: 'Rasterize an SVG at any width, transparent or on a color.',
    Icon: glyphIcon('png'),
    View: lazyView('svgpng', () => import('./svg/SvgPngTool.tsx').then((m) => m.SvgPngTool)),
    describe: (s) => `${s.width}px wide`,
    catalog: { category: 'design', section: SVG, aliases: [{ name: 'SVG to PNG' }, { name: 'SVG Converter' }] },
  },
  {
    id: 'favicon',
    name: 'Favicon generator',
    description: 'favicon.ico, SVG, Apple and manifest icons from a letter, emoji or image.',
    Icon: glyphIcon('ico'),
    View: lazyView('favicon', () => import('./svg/FaviconTool.tsx').then((m) => m.FaviconTool)),
    describe: (s) => (s.source === 'text' ? `"${s.text}", ${s.shape}` : `image, ${s.shape}`),
    catalog: {
      category: 'design',
      section: SVG,
      aliases: [
        { name: 'Favicon Generator', preset: { source: 'image', shape: 'none' } },
        { name: 'Letter Favicon Generator', preset: { source: 'text', text: 'A', shape: 'rounded' } },
        { name: 'Emoji Favicon Generator', preset: { source: 'text', text: '🔥', shape: 'none', textSize: 90 } },
      ],
    },
  },
  {
    id: 'appicon',
    name: 'App icon generator',
    description: 'iOS, Android and web app icons in every size, zipped.',
    Icon: glyphIcon('app'),
    View: lazyView('appicon', () => import('./svg/AppIconTool.tsx').then((m) => m.AppIconTool)),
    describe: (s) => [s.ios && 'iOS', s.android && 'Android', s.pwa && 'web'].filter(Boolean).join(', ') || 'no platforms',
    catalog: { category: 'design', section: SVG, aliases: [{ name: 'App Icon Generator' }, { name: 'PWA Icon Generator' }] },
  },
  {
    id: 'placeholder',
    name: 'Placeholder image',
    description: 'Sized placeholder images as PNG, SVG or a data URI.',
    Icon: glyphIcon('ph'),
    View: lazyView('placeholder', () => import('./svg/PlaceholderTool.tsx').then((m) => m.PlaceholderTool)),
    describe: (s) => `${s.width} × ${s.height}`,
    catalog: { category: 'design', section: SVG, aliases: [{ name: 'Placeholder Image Generator' }] },
  },
  {
    id: 'sprite',
    name: 'Sprite sheet generator',
    description: 'Combine icons into an SVG symbol sprite or a PNG sheet with CSS.',
    Icon: glyphIcon('spr'),
    View: lazyView('sprite', () => import('./svg/SpriteTool.tsx').then((m) => m.SpriteTool)),
    describe: (s) => (s.mode === 'symbol' ? 'SVG symbols' : `PNG sheet, ${s.cell}px cells`),
    catalog: {
      category: 'design',
      section: SVG,
      aliases: [
        { name: 'Sprite Sheet Generator', preset: { mode: 'sheet' } },
        { name: 'SVG Sprite Generator', preset: { mode: 'symbol' } },
      ],
    },
  },
  {
    id: 'playground',
    name: 'HTML/CSS/JS playground',
    description: 'Write HTML, CSS and JavaScript and see it run, with a console.',
    Icon: glyphIcon('</>'),
    View: lazyView('playground', () => import('./playground/WebPlayground.tsx').then((m) => m.WebPlayground)),
    describe: (s) => lines(lineCount(s.html) + lineCount(s.css) + lineCount(s.js)),
    catalog: {
      category: 'developer',
      section: PLAY,
      aliases: [
        { name: 'HTML/CSS/JS Playground' },
        { name: 'HTML Playground', preset: { tab: 'html' } },
        { name: 'Live HTML Editor', preset: { tab: 'html' } },
        { name: 'Web Sandbox' },
      ],
    },
  },
  {
    id: 'cssplayground',
    name: 'CSS playground',
    description: 'Style some markup and watch the result as you type.',
    Icon: glyphIcon('{ }'),
    View: lazyView('cssplayground', () => import('./playground/CssPlayground.tsx').then((m) => m.CssPlayground)),
    describe: (s) => `CSS, ${lines(lineCount(s.css))}`,
    catalog: {
      category: 'developer',
      section: PLAY,
      aliases: [{ name: 'CSS Playground' }, { name: 'CSS Sandbox' }, { name: 'Live CSS Editor' }],
    },
  },
  {
    id: 'jsplayground',
    name: 'JavaScript playground',
    description: 'Run JavaScript and read its console output.',
    Icon: glyphIcon('JS'),
    View: lazyView('jsplayground', () => import('./playground/JsPlayground.tsx').then((m) => m.JsPlayground)),
    describe: (s) => `JavaScript, ${lines(lineCount(s.js))}`,
    catalog: {
      category: 'developer',
      section: PLAY,
      aliases: [
        { name: 'JavaScript Playground' },
        { name: 'JS Console' },
        { name: 'JavaScript Sandbox' },
        { name: 'JavaScript Runner' },
      ],
    },
  },
]

const ALL_TOOLS: ToolDef[] = [...TOOLS, ...CATALOG]

export function getTool<T extends ToolId>(id: T): Extract<ToolDef, { id: T }> {
  return ALL_TOOLS.find((t) => t.id === id) as Extract<ToolDef, { id: T }>
}

