import type {
  CsvState,
  ImageState,
  MarkdownState,
  QrState,
  TimestampState,
  AppIconState,
  FaviconState,
  SvgPngState,
  SvgoState,
  BadgeState,
  CodeState,
  DiffState,
  EncodeState,
  FormatterState,
  HashToolState,
  IdsState,
  CurlConvState,
  HttpClientState,
  ShadowState,
  ColorState,
  ContrastState,
  GradientState,
  ImageColorsState,
  PaletteState,
  JwtState,
  JsonToolState,
  ShotState,
  WebShotState,
  VideoState,
  ToolId,
  ToolStateMap,
  YamlState,
  JsonSchemaState,
  JsonTsState,
  RegexState,
  CronState,
} from './types.ts'

export const DEFAULT_CODE: CodeState = {
  schemaVersion: 1,
  name: '',
  code: `export function debounce<T extends (...args: never[]) => void>(fn: T, ms = 200) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}`,
  lang: 'typescript',
  theme: 'nord',
  windowChrome: true,
  title: 'debounce.ts',
  padding: 48,
  background: '#d8dee9',
  showLineNumbers: false,
  aspect: 'auto',
  shadowBlur: 48,
  shadowOpacity: 45,
  shadowOffset: 20,
  cardRadius: 12,
  cardPadding: 20,
  fontSize: 14,
  lineHeight: 1.6,
  scale: 2,
}

export const DEFAULT_DIFF: DiffState = {
  schemaVersion: 1,
  name: '',
  left: `{
  "name": "etch",
  "version": "0.1.0",
  "private": true,
  "tools": ["code", "diff"]
}`,
  right: `{
  "name": "etch",
  "version": "0.2.0",
  "private": true,
  "tools": ["code", "diff", "badge"],
  "license": "MIT"
}`,
  mode: 'json',
}

export const DEFAULT_BADGE: BadgeState = {
  schemaVersion: 1,
  name: '',
  label: 'build',
  message: 'passing',
  color: 'brightgreen',
  labelColor: '#555',
  style: 'flat',
  fontSize: 11,
  padding: 5,
}

export const DEFAULT_SHOT: ShotState = {
  schemaVersion: 1,
  name: '',
  aspect: 'auto',
  background: 'gradient:dusk',
  padding: 64,
  chrome: 'browser',
  url: 'etch.app',
  cardRadius: 12,
  inset: 0,
  zoom: 100,
  tilt: 'flat',
  border: 'light',
  shadowBlur: 48,
  shadowOpacity: 35,
  shadowOffset: 20,
  scale: 2,
}

export const DEFAULT_WEBSHOT: WebShotState = {
  ...DEFAULT_SHOT,
  page: '',
  select: 'auto',
  viewport: 1280,
  theme: 'light',
  margin: 12,
  hideSticky: true,
  hideBanners: true,
  // The block keeps its own corners and edge, so no extra border or zoom.
  border: 'none',
  url: '',
}

export const DEFAULT_VIDEO: VideoState = {
  schemaVersion: 1,
  name: '',
  page: '',
  select: 'auto',
  viewport: 1280,
  theme: 'light',
  hideSticky: true,
  hideBanners: true,
  isolate: true,
  aspect: '4:3',
  fill: 0.6,
  hover: 2.5,
  fps: 60,
  cursor: true,
}

const formatter = (input: string): FormatterState => ({
  schemaVersion: 1,
  name: '',
  input,
  mode: 'format',
  indent: '2',
  keepComments: false,
  uppercase: true,
})

export const DEFAULT_JSON: JsonToolState = {
  schemaVersion: 1,
  name: '',
  input: '{"name":"etch","version":"0.3.0","tools":["code","diff","badge","shot"],"private":true,"author":{"name":"you","url":null}}',
  mode: 'format',
  indent: '2',
  sortKeys: false,
}

export const DEFAULT_ENCODE: EncodeState = {
  schemaVersion: 1,
  name: '',
  input: 'Hello, etch! 👋',
  codec: 'base64',
  direction: 'encode',
}

export const DEFAULT_HASH: HashToolState = {
  schemaVersion: 1,
  name: '',
  source: 'text',
  input: 'hello world',
  encoding: 'hex',
  uppercase: false,
  useHmac: false,
  hmacKey: '',
  expected: '',
}

export const DEFAULT_IDS: IdsState = {
  schemaVersion: 1,
  name: '',
  kind: 'uuid4',
  count: 5,
  uppercase: false,
  hyphens: true,
  nanoSize: 21,
  nanoAlphabet: '',
  length: 24,
  lower: true,
  upper: true,
  digits: true,
  symbols: false,
  excludeAmbiguous: false,
}

export const DEFAULT_JWT: JwtState = {
  schemaVersion: 1,
  name: '',
  // The public example token from jwt.io.
  token:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
}

export const DEFAULT_CURLCONV: CurlConvState = {
  schemaVersion: 1,
  name: '',
  input: `curl -X POST https://api.example.com/v1/users \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer YOUR_TOKEN' \\
  -d '{"name":"Ada Lovelace","email":"ada@example.com","roles":["admin"]}'`,
  target: 'fetch',
}

export const DEFAULT_HTTPCLIENT: HttpClientState = {
  schemaVersion: 1,
  name: '',
  method: 'GET',
  // httpbin echoes the request back and allows cross-origin requests, so the first Send works.
  url: 'https://httpbin.org/anything?hello=etch',
  headers: 'Accept: application/json',
  bodyType: 'none',
  body: '{\n  "hello": "etch"\n}',
  auth: 'none',
  token: '',
  username: '',
  password: '',
  credentials: 'omit',
  timeout: 30,
}

export const DEFAULT_COLOR: ColorState = { schemaVersion: 1, name: '', value: '#3b82f6' }

export const DEFAULT_CONTRAST: ContrastState = {
  schemaVersion: 1,
  name: '',
  fg: '#6b7280',
  bg: '#ffffff',
  text: 'The quick brown fox jumps over the lazy dog',
}

export const DEFAULT_PALETTE: PaletteState = {
  base: '#3b82f6',
  schemaVersion: 1,
  name: '',
  harmony: 'triadic',
  prefix: 'brand',
  format: 'css',
}

export const DEFAULT_IMAGECOLORS: ImageColorsState = {
  schemaVersion: 1,
  name: '',
  mode: 'palette',
  count: 6,
  vision: 'deuteranopia',
  format: 'css',
}

export const DEFAULT_GRADIENT: GradientState = {
  schemaVersion: 1,
  name: '',
  kind: 'linear',
  stops: [
    { color: '#6366f1', pos: 0 },
    { color: '#ec4899', pos: 50 },
    { color: '#f59e0b', pos: 100 },
  ],
  angle: 135,
  centerX: 50,
  centerY: 50,
  shape: 'circle',
  interpolation: 'oklch',
  seed: 3,
  width: 1600,
  height: 900,
}

export const DEFAULT_SHADOW: ShadowState = {
  schemaVersion: 1,
  name: '',
  mode: 'box',
  layers: [
    { x: 0, y: 1, blur: 2, spread: 0, color: '#0f172a', opacity: 6, inset: false },
    { x: 0, y: 4, blur: 8, spread: -2, color: '#0f172a', opacity: 10, inset: false },
    { x: 0, y: 12, blur: 24, spread: -4, color: '#0f172a', opacity: 14, inset: false },
  ],
  surface: '#ffffff',
  backdrop: '#f1f2f4',
  text: 'Shadow',
  radius: 16,
}

const SAMPLE_JSON = `{
  "id": 42,
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "active": true,
  "joined": "2024-03-01T09:30:00Z",
  "address": { "city": "London", "zip": "N1 9GU" },
  "roles": ["admin", "editor"],
  "projects": [
    { "id": 1, "title": "Analytical Engine", "stars": 1843 },
    { "id": 2, "title": "Notes", "stars": 512, "archived": true }
  ],
  "manager": null
}`

export const DEFAULT_YAML: YamlState = {
  schemaVersion: 1,
  name: '',
  mode: 'format',
  input: `# Service config
service:
    name: etch
    port: 8080
    replicas:   3
features: [diff, badge,   regex]
database:
    url: postgres://localhost/etch   # local only
    pool: { min: 2, max: 10 }
`,
  indent: '2',
}

export const DEFAULT_JSONSCHEMA: JsonSchemaState = {
  schemaVersion: 1,
  name: '',
  input: SAMPLE_JSON,
  draft: '2020-12',
  title: 'User',
  required: true,
  strict: false,
  formats: true,
}

export const DEFAULT_JSONTS: JsonTsState = {
  schemaVersion: 1,
  name: '',
  input: SAMPLE_JSON,
  rootName: 'User',
  style: 'interface',
  exported: true,
  readonly: false,
  optionalNulls: false,
}

export const DEFAULT_REGEX: RegexState = {
  pattern: String.raw`(?<user>[\w.+-]+)@(?<domain>[\w-]+(?:\.[\w-]+)+)`,
  query: '',
  schemaVersion: 1,
  name: '',
  mode: 'test',
  flags: 'g',
  text: 'Contact ada@example.com or grace.hopper@navy.mil.\nNot an address: @handle, user@, a@b',
  group: '1',
  unique: false,
  literal: false,
  trim: true,
  removeEmpty: true,
  escapeTarget: 'pattern',
}

export const DEFAULT_CRON: CronState = {
  schemaVersion: 1,
  name: '',
  expression: '*/15 9-17 * * 1-5',
  utc: false,
  use24Hour: true,
  count: 10,
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <title>Etch sample</title>
  <!-- A rounded tile with a burin stroke -->
  <defs>
    <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3f3f46"/>
      <stop offset="1" stop-color="#18181b"/>
    </linearGradient>
  </defs>
  <g>
    <rect x="4.000" y="4.000" width="88.000" height="88.000" rx="20.000" fill="url(#tile)"/>
    <path d="M 28.000 66.000 L 44.000 30.000 L 52.000 30.000 L 68.000 66.000" fill="none" stroke="#fafafa" stroke-width="6.000" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="48" cy="56" r="4" fill="#f59e0b"/>
  </g>
</svg>
`

export const DEFAULT_SVGO: SvgoState = {
  schemaVersion: 1,
  name: '',
  input: SAMPLE_SVG,
  precision: 3,
  multipass: true,
  pretty: false,
  removeDimensions: false,
  keepIds: false,
  backdrop: 'checker',
}

export const DEFAULT_SVGPNG: SvgPngState = {
  schemaVersion: 1,
  name: '',
  input: SAMPLE_SVG,
  width: 512,
  transparent: true,
  background: '#ffffff',
}

export const DEFAULT_FAVICON: FaviconState = {
  schemaVersion: 1,
  name: '',
  source: 'text',
  text: 'E',
  font: 'sans',
  weight: 700,
  textSize: 64,
  fg: '#ffffff',
  bg: '#18181b',
  padding: 8,
  shape: 'rounded',
  appName: '',
}

export const DEFAULT_APPICON: AppIconState = {
  schemaVersion: 1,
  name: '',
  source: 'text',
  text: 'E',
  font: 'sans',
  weight: 700,
  textSize: 56,
  fg: '#ffffff',
  bg: '#18181b',
  padding: 18,
  mask: 'squircle',
  ios: true,
  android: true,
  pwa: true,
}

export const DEFAULT_IMAGE: ImageState = { schemaVersion: 1, name: '', format: 'webp', quality: 80, width: 0 }

export const DEFAULT_QR: QrState = {
  schemaVersion: 1,
  name: '',
  text: 'https://example.com',
  level: 'M',
  margin: 4,
  size: 1024,
  fg: '#000000',
  bg: '#ffffff',
}

export const DEFAULT_MARKDOWN: MarkdownState = {
  schemaVersion: 1,
  name: '',
  view: 'preview',
  input: `# Release notes

Version 2.4 is out. It fixes the **slow search** and adds *saved filters*.

## Upgrade

\`\`\`sh
npm install app@2.4
\`\`\`

- [x] Search is 3 times faster
- [ ] Filters sync between devices

| Plan | Seats | Price |
| ---- | ----- | ----- |
| Team | 10    | $49   |
| Org  | 50    | $199  |

Read the [full changelog](https://example.com).
`,
}

export const DEFAULT_CSV: CsvState = {
  schemaVersion: 1,
  name: '',
  mode: 'tojson',
  delimiter: 'auto',
  types: true,
  input: 'id,name,city,active\n1,Ada,London,true\n2,Linus,"Portland, OR",false\n3,Grace,New York,true\n',
}

export const DEFAULT_TIMESTAMP: TimestampState = { schemaVersion: 1, name: '', input: '' }

export const DEFAULTS: ToolStateMap = {
  image: DEFAULT_IMAGE,
  qr: DEFAULT_QR,
  markdown: DEFAULT_MARKDOWN,
  csv: DEFAULT_CSV,
  timestamp: DEFAULT_TIMESTAMP,
  code: DEFAULT_CODE,
  diff: DEFAULT_DIFF,
  badge: DEFAULT_BADGE,
  shot: DEFAULT_SHOT,
  webshot: DEFAULT_WEBSHOT,
  video: DEFAULT_VIDEO,
  json: DEFAULT_JSON,
  html: formatter('<!doctype html><html><head><title>etch</title></head><body><main class="page"><h1>Hello</h1><p>Format <b>HTML</b> in the browser.</p><ul><li>One</li><li>Two</li></ul></main></body></html>'),
  css: formatter('.card,.panel{display:flex;gap:8px;padding:16px 24px}.card:hover{box-shadow:0 2px 4px rgb(0 0 0/.1)}@media (min-width:600px){.card{width:calc(100% - 32px)}}'),
  sql: formatter("select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and u.created_at > '2025-01-01' group by u.id, u.name order by orders desc limit 10;"),
  encode: DEFAULT_ENCODE,
  hash: DEFAULT_HASH,
  ids: DEFAULT_IDS,
  jwt: DEFAULT_JWT,
  curlconv: DEFAULT_CURLCONV,
  httpclient: DEFAULT_HTTPCLIENT,
  color: DEFAULT_COLOR,
  contrast: DEFAULT_CONTRAST,
  palette: DEFAULT_PALETTE,
  imagecolors: DEFAULT_IMAGECOLORS,
  gradient: DEFAULT_GRADIENT,
  shadow: DEFAULT_SHADOW,
  yaml: DEFAULT_YAML,
  jsonschema: DEFAULT_JSONSCHEMA,
  jsonts: DEFAULT_JSONTS,
  regex: DEFAULT_REGEX,
  cron: DEFAULT_CRON,
  url: { schemaVersion: 1, name: '', input: 'https://user@例え.jp:8443/docs/getting%20started?lang=en&tab=api&tab=cli#install' },
  svgo: DEFAULT_SVGO,
  svgpng: DEFAULT_SVGPNG,
  favicon: DEFAULT_FAVICON,
  appicon: DEFAULT_APPICON,
}

export function defaultState<T extends ToolId>(tool: T): ToolStateMap[T] {
  return structuredClone(DEFAULTS[tool])
}
