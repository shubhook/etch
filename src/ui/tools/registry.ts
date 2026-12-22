// The tool registry. Adding a tool means adding one entry; the sidebar, the
// home page, search, history and links all read from here.

import { lazy, type ComponentType } from 'react'
import { DEFAULTS } from '../../core/defaults.ts'
import { hideSecretHeaders, hideSecretsInUrl } from '../../core/http/request.ts'
import type { ToolId, ToolStateMap } from '../../core/types.ts'
import type { GlyphName } from '../components/glyphs.ts'
import { LANG_NAMES } from './langNames.ts'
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
  const tool = getTool(id) as unknown as { transient?: readonly (keyof ToolStateMap[T])[]; scrub?: (s: ToolStateMap[T]) => ToolStateMap[T] }
  const out = { ...state }
  for (const f of tool.transient ?? []) out[f] = DEFAULTS[id][f]
  return tool.scrub ? tool.scrub(out) : out
}

export function preloadTool(id: ToolId) {
  void loaders.get(id)?.().catch(() => {})
}

export const GROUPS = ['Create', 'Text and data', 'Web and security', 'Color and CSS'] as const
export type Group = (typeof GROUPS)[number]

export type ToolDef = {
  [K in ToolId]: {
    id: K
    name: string
    /** One line for the home page and search. */
    description: string
    group: Group
    tab?: string
    parent?: ToolId
    icon: GlyphName
    /**
     * Other names this tool answers to in search. `preset` opens the tool in
     * the matching mode.
     */
    aliases?: { name: string; preset?: Partial<ToolStateMap[K]> }[]
    /**
     * Fields that may hold secrets (tokens, keys, passwords). They stay in
     * memory while you work but are reset to their defaults before the state
     * goes into a share link, the URL or local history.
     */
    transient?: readonly (keyof ToolStateMap[K])[]
    /** Removes secrets from fields that are only partly secret. */
    scrub?: (state: ToolStateMap[K]) => ToolStateMap[K]
    View: ComponentType<ToolProps<K>>
    /** One-line summary of a saved state, for the history list. */
    describe: (state: ToolStateMap[K]) => string
  }
}[ToolId]

const chars = (n: number) => `${n.toLocaleString()} chars`

/** Every tool, in sidebar order. */
export const TOOLS: ToolDef[] = [
  {
    id: 'video',
    name: 'Video studio',
    description: 'Record a hover animation on a web page as an MP4.',
    group: 'Create',
    icon: 'video-camera',
    scrub: (s) => ({ ...s, page: hideSecretsInUrl(s.page) }),
    View: lazyView('video', () => import('./VideoStudio.tsx').then((m) => m.VideoStudio)),
    describe: (s) => (s.page ? `${s.page.replace(/^https?:\/\//, '')} · ${s.aspect}, ${s.fps} fps` : 'No page yet'),
  },
  {
    id: 'webshot',
    name: 'Webpage shot',
    description: 'Capture a screenshot of a public web page.',
    group: 'Create',
    icon: 'browsers',
    scrub: (s) => ({ ...s, page: hideSecretsInUrl(s.page) }),
    View: lazyView('webshot', () => import('./WebShot.tsx').then((m) => m.WebShot)),
    describe: (s) => (s.page ? `${s.page.replace(/^https?:\/\//, '')}${s.select === 'auto' ? '' : ` · ${s.select}`}` : 'No page yet'),
  },
  {
    id: 'shot',
    name: 'Screenshot',
    description: 'Frame a screenshot and export it as an image.',
    group: 'Create',
    icon: 'app-window',
    View: lazyView('shot', () => import('./Screenshot.tsx').then((m) => m.Screenshot)),
    describe: (s) => `${{ none: 'No frame', mac: 'macOS window', browser: 'Browser' }[s.chrome]}, ${s.aspect === 'auto' ? 'fit' : s.aspect}`,
  },
  {
    id: 'code',
    name: 'Code image',
    description: 'Turn a code snippet into a syntax-highlighted image.',
    group: 'Create',
    icon: 'code',
    View: lazyView('code', () => import('./CodeToImage.tsx').then((m) => m.CodeToImage)),
    describe: (s) => `${LANG_NAMES[s.lang]}, ${s.code.split('\n').length} lines`,
  },
  {
    id: 'image',
    name: 'Image tools',
    description: 'Resize an image or convert it to PNG, JPEG or WebP.',
    group: 'Create',
    icon: 'images',
    View: lazyView('image', () => import('./studio/ImageTool.tsx').then((m) => m.ImageTool)),
    describe: (s) => `${s.format.toUpperCase()}${s.width ? `, ${s.width}px wide` : ''}`,
    aliases: [
      { name: 'Image Compressor', preset: { format: 'jpeg' } },
      { name: 'Image Resizer' },
      { name: 'PNG to JPG', preset: { format: 'jpeg' } },
      { name: 'JPG to PNG', preset: { format: 'png' } },
      { name: 'Convert to WebP', preset: { format: 'webp' } },
    ],
  },
  {
    id: 'qr',
    name: 'QR code',
    description: 'Create a QR code for a link or text.',
    group: 'Create',
    icon: 'qr-code',
    View: lazyView('qr', () => import('./studio/QrTool.tsx').then((m) => m.QrTool)),
    describe: (s) => s.text.slice(0, 60) || 'QR code',
    aliases: [{ name: 'QR Code Generator' }, { name: 'QR Code for a Link' }],
  },
  {
    id: 'badge',
    name: 'Badge',
    description: 'Make a badge with custom text and colors.',
    group: 'Create',
    icon: 'seal-check',
    View: lazyView('badge', () => import('./BadgeGen.tsx').then((m) => m.BadgeGen)),
    describe: (s) => [s.label, s.message].filter(Boolean).join(' · ') || s.style,
  },
  {
    id: 'favicon',
    name: 'Icons',
    description: 'Create a favicon from text or an image.',
    group: 'Create',
    tab: 'Favicon',
    icon: 'star',
    View: lazyView('favicon', () => import('./svg/FaviconTool.tsx').then((m) => m.FaviconTool)),
    describe: (s) => (s.source === 'text' ? `"${s.text}", ${s.shape}` : `image, ${s.shape}`),
    aliases: [
      { name: 'Favicon generator' },
      { name: 'Favicon Generator', preset: { source: 'image', shape: 'none' } },
      { name: 'Letter Favicon Generator', preset: { source: 'text', text: 'A', shape: 'rounded' } },
      { name: 'Emoji Favicon Generator', preset: { source: 'text', text: '🔥', shape: 'none', textSize: 90 } },
    ],
  },
  {
    id: 'appicon',
    name: 'App icon',
    description: 'Download a ZIP of icons for iOS, Android and the web.',
    group: 'Create',
    parent: 'favicon',
    tab: 'App icon',
    icon: 'device-mobile',
    View: lazyView('appicon', () => import('./svg/AppIconTool.tsx').then((m) => m.AppIconTool)),
    describe: (s) => [s.ios && 'iOS', s.android && 'Android', s.pwa && 'web'].filter(Boolean).join(', ') || 'no platforms',
    aliases: [{ name: 'App icon generator' }, { name: 'App Icon Generator' }, { name: 'PWA Icon Generator' }],
  },
  {
    id: 'diff',
    name: 'Diff',
    description: 'See what changed between two texts or JSON documents.',
    group: 'Text and data',
    icon: 'git-diff',
    View: lazyView('diff', () => import('./DiffJson.tsx').then((m) => m.DiffJson)),
    describe: (s) => `${s.mode}, ${s.left.length + s.right.length} chars`,
  },
  {
    id: 'markdown',
    name: 'Markdown',
    description: 'Preview Markdown and copy the resulting HTML.',
    group: 'Text and data',
    icon: 'markdown-logo',
    View: lazyView('markdown', () => import('./text/MarkdownTool.tsx').then((m) => m.MarkdownTool)),
    describe: (s) => chars(s.input.length),
    aliases: [
      { name: 'Markdown Preview', preset: { view: 'preview' } },
      { name: 'Markdown to HTML', preset: { view: 'html' } },
    ],
  },
  {
    id: 'json',
    name: 'JSON',
    description: 'Format, minify or explore JSON as a tree.',
    group: 'Text and data',
    tab: 'JSON',
    icon: 'brackets-curly',
    View: lazyView('json', () => import('./text/JsonTool.tsx').then((m) => m.JsonTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'JSON Formatter', preset: { mode: 'format' } },
      { name: 'JSON Validator', preset: { mode: 'format' } },
      { name: 'JSON Minifier', preset: { mode: 'minify' } },
      { name: 'JSON Viewer', preset: { mode: 'tree' } },
    ],
  },
  {
    id: 'yaml',
    name: 'YAML',
    description: 'Format YAML or convert between YAML and JSON.',
    group: 'Text and data',
    parent: 'json',
    tab: 'YAML',
    icon: 'text-indent',
    View: lazyView('yaml', () => import('./data/YamlTool.tsx').then((m) => m.YamlTool)),
    describe: (s) => `${({ format: 'Format', tojson: 'YAML to JSON', fromjson: 'JSON to YAML' })[s.mode]}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'YAML Formatter', preset: { mode: 'format' } },
      { name: 'YAML Validator', preset: { mode: 'format' } },
      { name: 'YAML to JSON', preset: { mode: 'tojson' } },
      { name: 'JSON to YAML', preset: { mode: 'fromjson' } },
    ],
  },
  {
    id: 'csv',
    name: 'CSV and JSON',
    description: 'Convert between CSV and JSON.',
    group: 'Text and data',
    parent: 'json',
    tab: 'CSV',
    icon: 'file-csv',
    View: lazyView('csv', () => import('./data/CsvTool.tsx').then((m) => m.CsvTool)),
    describe: (s) => `${s.mode === 'tojson' ? 'CSV to JSON' : 'JSON to CSV'}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'CSV to JSON', preset: { mode: 'tojson' } },
      { name: 'JSON to CSV', preset: { mode: 'tocsv' } },
      { name: 'TSV Converter', preset: { delimiter: 'tab' } },
    ],
  },
  {
    id: 'jsonts',
    name: 'JSON to TypeScript',
    description: 'Generate TypeScript types from sample JSON.',
    group: 'Text and data',
    parent: 'json',
    tab: 'TypeScript',
    icon: 'file-ts',
    View: lazyView('jsonts', () => import('./data/CodegenTools.tsx').then((m) => m.JsonTsTool)),
    describe: (s) => `${s.rootName || 'Root'} ${s.style}`,
    aliases: [{ name: 'JSON to TypeScript' }],
  },
  {
    id: 'jsonschema',
    name: 'JSON Schema',
    description: 'Generate a JSON Schema from sample data.',
    group: 'Text and data',
    parent: 'json',
    tab: 'Schema',
    icon: 'tree-structure',
    View: lazyView('jsonschema', () => import('./data/CodegenTools.tsx').then((m) => m.JsonSchemaTool)),
    describe: (s) => `Draft ${s.draft}, ${chars(s.input.length)}`,
    aliases: [{ name: 'JSON Schema generator' }, { name: 'JSON Schema Generator' }],
  },
  {
    id: 'html',
    name: 'Formatter',
    description: 'Format or minify HTML.',
    group: 'Text and data',
    tab: 'HTML',
    icon: 'file-html',
    View: lazyView('html', () => import('./text/FormatterTool.tsx').then((m) => m.HtmlTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'HTML formatter' },
      { name: 'HTML Formatter', preset: { mode: 'format' } },
      { name: 'HTML Minifier', preset: { mode: 'minify' } },
    ],
  },
  {
    id: 'css',
    name: 'CSS',
    description: 'Format or minify CSS.',
    group: 'Text and data',
    parent: 'html',
    tab: 'CSS',
    icon: 'file-css',
    View: lazyView('css', () => import('./text/FormatterTool.tsx').then((m) => m.CssTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'CSS formatter' },
      { name: 'CSS Formatter', preset: { mode: 'format' } },
      { name: 'CSS Minifier', preset: { mode: 'minify' } },
    ],
  },
  {
    id: 'sql',
    name: 'SQL',
    description: 'Format or minify SQL.',
    group: 'Text and data',
    parent: 'html',
    tab: 'SQL',
    icon: 'database',
    View: lazyView('sql', () => import('./text/FormatterTool.tsx').then((m) => m.SqlTool)),
    describe: (s) => `${s.mode}, ${chars(s.input.length)}`,
    aliases: [
      { name: 'SQL formatter' },
      { name: 'SQL Formatter', preset: { mode: 'format' } },
      { name: 'SQL Minifier', preset: { mode: 'minify' } },
    ],
  },
  {
    id: 'encode',
    name: 'Encode / decode',
    description: 'Encode or decode text in formats such as Base64.',
    group: 'Text and data',
    icon: 'binary',
    View: lazyView('encode', () => import('./text/EncodeTool.tsx').then((m) => m.EncodeTool)),
    describe: (s) => `${s.codec} ${s.direction}, ${chars(s.input.length)}`,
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
  {
    id: 'regex',
    name: 'Regex',
    description: 'Test a regular expression and inspect its matches.',
    group: 'Text and data',
    icon: 'asterisk',
    View: lazyView('regex', () => import('./regex/RegexTool.tsx').then((m) => m.RegexTool)),
    describe: (s) => (s.mode === 'patterns' ? 'Patterns' : s.mode === 'escape' ? 'Escape' : `/${s.pattern}/${s.flags}`),
    aliases: [
      { name: 'Regex Tester', preset: { mode: 'test' } },
      { name: 'Regex Match Extractor', preset: { mode: 'extract' } },
      { name: 'Regex Splitter', preset: { mode: 'split' } },
      { name: 'Regex Escape', preset: { mode: 'escape' } },
      { name: 'Regex Patterns', preset: { mode: 'patterns' } },
    ],
  },
  {
    id: 'httpclient',
    name: 'HTTP',
    description: 'Send an HTTP request and inspect the response.',
    group: 'Web and security',
    tab: 'Request',
    icon: 'paper-plane-tilt',
    View: lazyView('httpclient', () => import('./http/HttpClientTool.tsx').then((m) => m.HttpClientTool)),
    describe: (s) => `${s.method} ${s.url}`,
    transient: ['token', 'password'],
    // Headers and URLs are free text and may carry a key or a cookie, so sensitive ones lose their value.
    scrub: (s) => ({ ...s, url: hideSecretsInUrl(s.url), headers: hideSecretHeaders(s.headers) }),
    aliases: [{ name: 'HTTP Client' }, { name: 'REST Client' }, { name: 'API Tester' }],
  },
  {
    id: 'curlconv',
    name: 'cURL converter',
    description: 'Convert a cURL command into code.',
    group: 'Web and security',
    parent: 'httpclient',
    tab: 'Convert cURL',
    icon: 'terminal',
    View: lazyView('curlconv', () => import('./http/CurlConvTool.tsx').then((m) => m.CurlConvTool)),
    describe: (s) => ({ fetch: 'fetch', axios: 'Axios', python: 'Python', go: 'Go', php: 'PHP' })[s.target],
    // A pasted command often carries tokens and cookies.
    transient: ['input'],
    aliases: [
      { name: 'cURL Converter' },
      { name: 'cURL to fetch', preset: { target: 'fetch' } },
      { name: 'cURL to Axios', preset: { target: 'axios' } },
      { name: 'cURL to Python', preset: { target: 'python' } },
      { name: 'cURL to Go', preset: { target: 'go' } },
      { name: 'cURL to PHP', preset: { target: 'php' } },
    ],
  },
  {
    id: 'url',
    name: 'URL parser',
    description: 'Break a URL into its parts and query parameters.',
    group: 'Web and security',
    icon: 'link',
    scrub: (s) => ({ ...s, input: hideSecretsInUrl(s.input) }),
    View: lazyView('url', () => import('./url/UrlTools.tsx').then((m) => m.UrlTool)),
    describe: (s) => s.input.slice(0, 60) || 'URL',
    aliases: [{ name: 'URL Parser' }],
  },
  {
    id: 'jwt',
    name: 'JWT',
    description: 'Decode a JWT and check its expiration time.',
    group: 'Web and security',
    icon: 'fingerprint',
    View: lazyView('jwt', () => import('./crypto/JwtTool.tsx').then((m) => m.JwtTool)),
    describe: () => 'token',
    transient: ['token'],
    aliases: [{ name: 'JWT decoder' }, { name: 'JWT Decoder' }],
  },
  {
    id: 'hash',
    name: 'Hash',
    description: 'Calculate a file or text hash and verify a checksum.',
    group: 'Web and security',
    icon: 'hash',
    View: lazyView('hash', () => import('./crypto/HashTool.tsx').then((m) => m.HashTool)),
    describe: (s) => `${s.source}${s.useHmac ? ', HMAC' : ''}`,
    transient: ['input', 'hmacKey'],
    aliases: [
      { name: 'Hash Generator', preset: { source: 'text', useHmac: false } },
      { name: 'SHA-256 Hash', preset: { source: 'text' } },
      { name: 'HMAC Generator', preset: { useHmac: true } },
      { name: 'File Hash / Checksum', preset: { source: 'file' } },
    ],
  },
  {
    id: 'ids',
    name: 'ID generator',
    description: 'Generate UUIDs, Nano IDs or random strings.',
    group: 'Web and security',
    icon: 'identification-card',
    View: lazyView('ids', () => import('./crypto/IdsTool.tsx').then((m) => m.IdsTool)),
    describe: (s) => `${s.count} × ${s.kind}`,
    aliases: [
      { name: 'UUID Generator', preset: { kind: 'uuid4' } },
      { name: 'UUID v7 Generator', preset: { kind: 'uuid7' } },
      { name: 'Nano ID Generator', preset: { kind: 'nanoid' } },
      { name: 'Random String Generator', preset: { kind: 'random' } },
    ],
  },
  {
    id: 'timestamp',
    name: 'Timestamp',
    description: 'Convert between Unix timestamps and readable dates.',
    group: 'Web and security',
    icon: 'clock',
    View: lazyView('timestamp', () => import('./dev/TimestampTool.tsx').then((m) => m.TimestampTool)),
    describe: (s) => s.input || 'Now',
    aliases: [{ name: 'Unix Timestamp Converter' }, { name: 'Epoch Converter' }, { name: 'Time Zone Converter' }],
  },
  {
    id: 'cron',
    name: 'Cron',
    description: 'Read a cron schedule and see when it runs next.',
    group: 'Web and security',
    icon: 'calendar-dots',
    View: lazyView('cron', () => import('./dev/CronTool.tsx').then((m) => m.CronTool)),
    describe: (s) => s.expression,
    aliases: [{ name: 'Cron expression' }, { name: 'Cron Expression Helper' }, { name: 'Cron Parser' }],
  },
  {
    id: 'color',
    name: 'Color',
    description: 'Pick a color and copy it in different formats.',
    group: 'Color and CSS',
    tab: 'Picker',
    icon: 'eyedropper',
    View: lazyView('color', () => import('./color/ColorTool.tsx').then((m) => m.ColorTool)),
    describe: (s) => s.value,
    aliases: [{ name: 'Color converter' }, { name: 'Color Picker' }, { name: 'Color Converter (HEX, RGB, HSL, OKLCH)' }],
  },
  {
    id: 'contrast',
    name: 'Contrast',
    description: 'Check the contrast ratio between two colors.',
    group: 'Color and CSS',
    parent: 'color',
    tab: 'Contrast',
    icon: 'circle-half',
    View: lazyView('contrast', () => import('./color/ContrastTool.tsx').then((m) => m.ContrastTool)),
    describe: (s) => `${s.fg} on ${s.bg}`,
    aliases: [{ name: 'Contrast checker' }, { name: 'Contrast Checker (WCAG)' }, { name: 'Color Blindness Simulator (colors)' }],
  },
  {
    id: 'palette',
    name: 'Palette',
    description: 'Build a color palette and export its values.',
    group: 'Color and CSS',
    parent: 'color',
    tab: 'Palette',
    icon: 'swatches',
    View: lazyView('palette', () => import('./color/PaletteTool.tsx').then((m) => m.PaletteTool)),
    describe: (s) => `${s.base}, ${s.harmony}`,
    aliases: [{ name: 'Palette generator' }, { name: 'Palette Generator' }, { name: 'Tailwind Color Scale' }],
  },
  {
    id: 'imagecolors',
    name: 'Image colors',
    description: 'Extract a palette from an image.',
    group: 'Color and CSS',
    parent: 'color',
    tab: 'From image',
    icon: 'palette',
    View: lazyView('imagecolors', () => import('./color/ImageColorsTool.tsx').then((m) => m.ImageColorsTool)),
    describe: (s) => (s.mode === 'palette' ? `${s.count} colors` : s.vision),
    aliases: [
      { name: 'Palette from Image', preset: { mode: 'palette' } },
      { name: 'Color Extractor', preset: { mode: 'palette' } },
      { name: 'Color Blindness Simulator', preset: { mode: 'simulate' } },
    ],
  },
  {
    id: 'gradient',
    name: 'Gradient',
    description: 'Design a gradient and copy its CSS.',
    group: 'Color and CSS',
    icon: 'gradient',
    View: lazyView('gradient', () => import('./color/GradientTool.tsx').then((m) => m.GradientTool)),
    describe: (s) => `${s.kind}, ${s.stops.length} colors`,
    aliases: [
      { name: 'Gradient generator' },
      { name: 'Gradient Generator', preset: { kind: 'linear' } },
      { name: 'Mesh Gradient Generator', preset: { kind: 'mesh' } },
      { name: 'Background Generator', preset: { kind: 'mesh' } },
    ],
  },
  {
    id: 'shadow',
    name: 'Shadow',
    description: 'Preview layered box or text shadows and copy the CSS.',
    group: 'Color and CSS',
    icon: 'drop-half',
    View: lazyView('shadow', () => import('./css/ShadowTool.tsx').then((m) => m.ShadowTool)),
    describe: (s) => `${s.mode} shadow, ${s.layers.length} layers`,
    aliases: [
      { name: 'Shadow generator' },
      { name: 'Shadow Generator', preset: { mode: 'box' } },
      { name: 'Text Shadow Generator', preset: { mode: 'text', layers: [{ x: 0, y: 2, blur: 8, spread: 0, color: '#0f172a', opacity: 30, inset: false }], surface: '#111111' } },
    ],
  },
  {
    id: 'svgo',
    name: 'SVG',
    description: 'Reduce the size of an SVG.',
    group: 'Color and CSS',
    tab: 'Optimize',
    icon: 'vector-three',
    View: lazyView('svgo', () => import('./svg/SvgoTool.tsx').then((m) => m.SvgoTool)),
    describe: (s) => `${s.precision} dp${s.multipass ? ', multipass' : ''}, ${chars(s.input.length)}`,
    aliases: [{ name: 'SVG Optimizer' }, { name: 'SVG Minifier' }],
  },
  {
    id: 'svgpng',
    name: 'SVG to PNG',
    description: 'Convert an SVG to a PNG image.',
    group: 'Color and CSS',
    parent: 'svgo',
    tab: 'To PNG',
    icon: 'image',
    View: lazyView('svgpng', () => import('./svg/SvgPngTool.tsx').then((m) => m.SvgPngTool)),
    describe: (s) => `${s.width}px wide`,
    aliases: [{ name: 'SVG to PNG' }, { name: 'SVG Converter' }],
  },
]

export function getTool<T extends ToolId>(id: T): Extract<ToolDef, { id: T }> {
  return TOOLS.find((t) => t.id === id) as Extract<ToolDef, { id: T }>
}

export const LISTED = TOOLS.filter((tool) => !tool.parent)

export function family(id: ToolId): ToolDef[] {
  const tool = getTool(id)
  if (!tool.tab) return []
  const parent = tool.parent ?? id
  return TOOLS.filter((entry) => entry.id === parent || entry.parent === parent)
}
