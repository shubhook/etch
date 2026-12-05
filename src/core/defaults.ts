import { CSS_STARTERS, JS_STARTERS, WEB_STARTERS } from './playground/starters.ts'
import type {
  AppIconState,
  FaviconState,
  PlaceholderState,
  SpriteState,
  SvgPngState,
  SvgViewState,
  SvgoState,
  CssPlaygroundState,
  JsPlaygroundState,
  PlaygroundState,
  BadgeState,
  CaseState,
  CodeState,
  DiffState,
  EncodeState,
  FormatterState,
  HashToolState,
  IdsState,
  ChmodState,
  BrowserState,
  CurlConvState,
  CurlGenState,
  HttpClientState,
  ButtonState,
  ClampState,
  RadiusState,
  ShadowState,
  SurfaceState,
  ColorState,
  ContrastState,
  GradientState,
  ImageColorsState,
  PaletteState,
  PatternState,
  FontsState,
  PrintState,
  RatioState,
  SpacingState,
  TypeScaleState,
  UnitsState,
  GitignoreState,
  GitState,
  HttpRefState,
  MockState,
  IpState,
  SubnetState,
  JwtState,
  KeysState,
  TotpState,
  JsonToolState,
  LoremState,
  ShotState,
  WebShotState,
  VideoState,
  TextInputState,
  ToolId,
  ToolStateMap,
  WhitespaceState,
  YamlState,
  XmlState,
  JsonSchemaState,
  JsonTsState,
  SqlInsertState,
  SqlInState,
  JsonPathState,
  RegexState,
  SemverState,
  CronState,
  UrlCleanState,
  UtmState,
  QueryState,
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

export const DEFAULT_CASE: CaseState = {
  schemaVersion: 1,
  name: '',
  input: 'user profile picture\nparseHTTPResponse\nMAX_RETRY_COUNT',
  style: 'camel',
}

export const DEFAULT_UNICODE: TextInputState = { schemaVersion: 1, name: '', input: 'Café 👍🏽 ñ —' }

export const DEFAULT_WHITESPACE: WhitespaceState = {
  schemaVersion: 1,
  name: '',
  input: 'const a = 1;  \n\tconst b\u00a0= 2;\n  return a\u200b + b;\t\n',
  trimTrailing: false,
  tabsToSpaces: false,
  removeInvisible: false,
  normalizeEol: false,
  collapseSpaces: false,
}

export const DEFAULT_LOREM: LoremState = {
  schemaVersion: 1,
  name: '',
  unit: 'paragraphs',
  count: 3,
  classicStart: true,
  seed: 1,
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

export const DEFAULT_KEYS: KeysState = {
  schemaVersion: 1,
  name: '',
  type: 'ed25519',
  rsaBits: 3072,
  secretBits: 256,
  secretEncoding: 'hex',
  comment: '',
}

export const DEFAULT_JWT: JwtState = {
  schemaVersion: 1,
  name: '',
  // The public example token from jwt.io.
  token:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
}

export const DEFAULT_TOTP: TotpState = {
  schemaVersion: 1,
  name: '',
  // The widely published example secret, for trying the tool out.
  secret: 'JBSWY3DPEHPK3PXP',
  issuer: 'etch',
  account: 'you@example.com',
  digits: 6,
  period: 30,
  algorithm: 'SHA1',
}

export const DEFAULT_SUBNET: SubnetState = {
  schemaVersion: 1,
  name: '',
  mode: 'cidr',
  cidr: '192.168.1.0/24',
  range: '10.0.0.5 - 10.0.0.70',
  split: false,
  splitPrefix: 26,
}

export const DEFAULT_IP: IpState = {
  schemaVersion: 1,
  name: '',
  input: '192.168.1.1\n2001:db8::ff00:42:8329',
  target: 'all',
}

export const DEFAULT_CHMOD: ChmodState = {
  schemaVersion: 1,
  name: '',
  mode: 0o755,
  file: 'deploy.sh',
  recursive: false,
  symbolic: false,
}

export const DEFAULT_MOCK: MockState = {
  schemaVersion: 1,
  name: '',
  fields: [
    { name: 'id', type: 'id' },
    { name: 'name', type: 'fullName' },
    { name: 'email', type: 'email' },
    { name: 'company', type: 'company' },
    { name: 'signed_up', type: 'date' },
    { name: 'plan', type: 'oneOf', arg: 'free,pro,team' },
  ],
  count: 10,
  format: 'json',
  seed: 1,
  table: 'users',
}

export const DEFAULT_GITIGNORE: GitignoreState = {
  schemaVersion: 1,
  name: '',
  templates: ['node', 'macos', 'vscode'],
  extra: '',
}

export const DEFAULT_GIT: GitState = {
  schemaVersion: 1,
  name: '',
  mode: 'commit',
  type: 'feat',
  scope: 'auth',
  description: 'add passkey sign-in',
  body: '',
  breaking: false,
  breakingNote: '',
  footer: 'Closes #128',
  prefix: 'feature',
  ticket: 'ABC-123',
  title: 'Add passkey sign-in',
  separator: '-',
  maxLength: 60,
  dropStopWords: true,
}

export const DEFAULT_HTTPREF: HttpRefState = {
  schemaVersion: 1,
  name: '',
  ref: 'status',
  query: '',
}

export const DEFAULT_BROWSER: BrowserState = {
  schemaVersion: 1,
  name: '',
  mode: 'ua',
  ua: '',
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

export const DEFAULT_CURLGEN: CurlGenState = {
  schemaVersion: 1,
  name: '',
  method: 'POST',
  url: 'https://api.example.com/v1/users',
  headers: 'Accept: application/json',
  bodyType: 'json',
  body: '{\n  "name": "Ada Lovelace",\n  "email": "ada@example.com"\n}',
  auth: 'bearer',
  token: 'YOUR_TOKEN',
  username: '',
  password: '',
  followRedirects: true,
  insecure: false,
  compressed: false,
  include: false,
  silent: false,
  fail: false,
  verbose: false,
  timeout: 0,
  multiline: true,
  longFlags: false,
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

export const DEFAULT_TYPESCALE: TypeScaleState = {
  schemaVersion: 1,
  name: '',
  base: 16,
  ratio: 1.25,
  stepsUp: 5,
  stepsDown: 2,
  root: 16,
  fluid: false,
  minViewport: 360,
  maxViewport: 1280,
  maxBase: 18,
  maxRatio: 1.333,
  naming: 'step',
  sample: 'The quick brown fox jumps over the lazy dog',
  previewViewport: 1280,
}

export const DEFAULT_UNITS: UnitsState = {
  schemaVersion: 1,
  name: '',
  value: 24,
  unit: 'px',
  root: 16,
  parent: 16,
  viewportWidth: 1440,
  viewportHeight: 900,
}

export const DEFAULT_SPACING: SpacingState = {
  schemaVersion: 1,
  name: '',
  base: 8,
  style: 'tshirt',
  count: 10,
  unit: 'px',
  format: 'css',
  prefix: 'space',
  check: '13 22 37 50 6',
  snapMode: 'nearest',
}

export const DEFAULT_RATIO: RatioState = {
  schemaVersion: 1,
  name: '',
  mode: 'aspect',
  width: 1920,
  height: 1080,
  target: 1280,
  targetSide: 'width',
  golden: 16,
}

export const DEFAULT_PRINT: PrintState = {
  schemaVersion: 1,
  name: '',
  width: 3000,
  height: 2000,
  dpi: 300,
}

export const DEFAULT_FONTS: FontsState = {
  schemaVersion: 1,
  name: '',
  mode: 'preview',
  category: 'all',
  text: 'Sphinx of black quartz, judge my vow',
  size: 32,
  weight: 400,
  heading: 'Space Grotesk',
  body: 'Inter',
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
  schemaVersion: 1,
  name: '',
  base: '#3b82f6',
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

export const DEFAULT_PATTERN: PatternState = {
  schemaVersion: 1,
  name: '',
  kind: 'dots',
  fg: '#c7cad1',
  bg: '#f7f7f8',
  size: 24,
  thickness: 2,
  opacity: 35,
  grain: 4,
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

export const DEFAULT_RADIUS: RadiusState = {
  schemaVersion: 1,
  name: '',
  mode: 'corners',
  tl: 24,
  tr: 24,
  br: 24,
  bl: 24,
  linked: true,
  unit: 'px',
  seed: 4,
  wobble: 30,
  color: '#6366f1',
}

export const DEFAULT_SURFACE: SurfaceState = {
  schemaVersion: 1,
  name: '',
  style: 'glass',
  radius: 20,
  tint: '#ffffff',
  opacity: 18,
  blur: 16,
  saturation: 160,
  border: 35,
  base: '#e0e5ec',
  distance: 10,
  softness: 20,
  intensity: 35,
  shape: 'flat',
  fill: '#ffde59',
  ink: '#111111',
  borderWidth: 3,
  offset: 6,
}

export const DEFAULT_BUTTON: ButtonState = {
  schemaVersion: 1,
  name: '',
  label: 'Get started',
  bg: '#2b2b2f',
  fg: '#ffffff',
  radius: 12,
  padX: 20,
  padY: 12,
  fontSize: 15,
  weight: 600,
  border: 0,
  borderColor: '#111111',
  shadow: 'raised',
  hover: 6,
}

export const DEFAULT_CLAMP: ClampState = {
  schemaVersion: 1,
  name: '',
  property: 'font-size',
  minSize: 32,
  maxSize: 56,
  minViewport: 375,
  maxViewport: 1280,
  root: 16,
  previewViewport: 800,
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

export const DEFAULT_XML: XmlState = {
  schemaVersion: 1,
  name: '',
  mode: 'format',
  input: '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="bk101" lang="en"><author>Gambardella, Matthew</author><title>XML Developer\'s Guide</title><price currency="USD">44.95</price><description>An in-depth look at <em>XML</em> apps.</description></book><book id="bk102"><author>Ralls, Kim</author><title>Midnight Rain</title><price currency="USD">5.95</price></book></catalog>',
  indent: '2',
  keepComments: false,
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

export const DEFAULT_SQLINSERT: SqlInsertState = {
  schemaVersion: 1,
  name: '',
  source: 'json',
  input: `[
  { "id": 1, "name": "Ada Lovelace", "email": "ada@example.com", "active": true },
  { "id": 2, "name": "Grace Hopper", "email": "grace@example.com", "active": false },
  { "id": 3, "name": "Alan O'Brien", "email": null, "active": true }
]`,
  table: 'users',
  dialect: 'postgres',
  batch: 0,
  createTable: false,
  detectTypes: true,
}

export const DEFAULT_SQLIN: SqlInState = {
  schemaVersion: 1,
  name: '',
  input: 'ada@example.com\ngrace@example.com\nalan@example.com\nada@example.com',
  column: 'email',
  quote: 'auto',
  negate: false,
  dedupe: true,
  chunk: 0,
  multiline: false,
}

export const DEFAULT_JSONPATH: JsonPathState = {
  schemaVersion: 1,
  name: '',
  input: `{
  "store": {
    "book": [
      { "category": "reference", "author": "Nigel Rees", "title": "Sayings of the Century", "price": 8.95 },
      { "category": "fiction", "author": "Evelyn Waugh", "title": "Sword of Honour", "price": 12.99 },
      { "category": "fiction", "author": "Herman Melville", "title": "Moby Dick", "isbn": "0-553-21311-3", "price": 8.99 },
      { "category": "fiction", "author": "J. R. R. Tolkien", "title": "The Lord of the Rings", "isbn": "0-395-19395-8", "price": 22.99 }
    ],
    "bicycle": { "color": "red", "price": 399 }
  }
}`,
  path: '$.store.book[?@.price < 10].title',
}

export const DEFAULT_REGEX: RegexState = {
  schemaVersion: 1,
  name: '',
  mode: 'test',
  pattern: String.raw`(?<user>[\w.+-]+)@(?<domain>[\w-]+(?:\.[\w-]+)+)`,
  flags: 'g',
  text: 'Contact ada@example.com or grace.hopper@navy.mil.\nNot an address: @handle, user@, a@b',
  group: '1',
  unique: false,
  literal: false,
  trim: true,
  removeEmpty: true,
  escapeTarget: 'pattern',
  query: '',
}

export const DEFAULT_SEMVER: SemverState = {
  schemaVersion: 1,
  name: '',
  mode: 'version',
  version: '1.4.2-beta.3',
  compareTo: '1.4.2',
  preid: 'beta',
  range: '^1.2.0 || >=2.1.0 <3',
  versions: '1.1.9\n1.2.0\n1.9.4\n2.0.0\n2.1.0-rc.1\n2.3.1\n3.0.0',
  includePrerelease: false,
  descending: false,
}

export const DEFAULT_CRON: CronState = {
  schemaVersion: 1,
  name: '',
  expression: '*/15 9-17 * * 1-5',
  utc: false,
  use24Hour: true,
  count: 10,
}

export const DEFAULT_URLCLEAN: UrlCleanState = {
  schemaVersion: 1,
  name: '',
  input:
    'https://shop.example.com/item/42?color=red&utm_source=newsletter&utm_medium=email&utm_campaign=spring&fbclid=IwAR3x\nhttps://example.com/article?id=7&gclid=Cj0KCQ&ref_src=twsrc#comments',
  mode: 'tracking',
  removeHash: false,
  extra: '',
}

export const DEFAULT_UTM: UtmState = {
  schemaVersion: 1,
  name: '',
  url: 'https://example.com/pricing',
  source: 'newsletter',
  medium: 'email',
  campaign: 'spring-launch',
  term: '',
  content: 'header-cta',
  id: '',
  lowercase: true,
}

export const DEFAULT_QUERY: QueryState = {
  schemaVersion: 1,
  name: '',
  mode: 'parse',
  input: 'https://example.com/search?q=etch+tools&page=2&tags=dev&tags=web&filter[lang]=ts&filter[stars]=100&debug=true',
  typed: true,
  arrayFormat: 'repeat',
  plusSpaces: false,
  sort: false,
  skipEmpty: false,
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

export const DEFAULT_SVGVIEW: SvgViewState = {
  schemaVersion: 1,
  name: '',
  input: SAMPLE_SVG,
  mode: 'view',
  backdrop: 'checker',
}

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

export const DEFAULT_PLACEHOLDER: PlaceholderState = {
  schemaVersion: 1,
  name: '',
  width: 1200,
  height: 630,
  bg: '#e4e4e7',
  fg: '#71717a',
  text: '',
  font: 'sans',
  textSize: 40,
}

export const DEFAULT_SPRITE: SpriteState = {
  schemaVersion: 1,
  name: '',
  mode: 'symbol',
  prefix: 'icon',
  cell: 32,
  gap: 4,
  columns: 0,
  retina: true,
}

export const DEFAULT_PLAYGROUND: PlaygroundState = {
  schemaVersion: 1,
  name: '',
  html: WEB_STARTERS[0].html,
  css: WEB_STARTERS[0].css,
  js: WEB_STARTERS[0].js,
  tab: 'html',
  autoRun: true,
  console: true,
}

export const DEFAULT_CSS_PLAYGROUND: CssPlaygroundState = {
  schemaVersion: 1,
  name: '',
  css: CSS_STARTERS[0].css,
  html: CSS_STARTERS[0].html,
  tab: 'css',
}

export const DEFAULT_JS_PLAYGROUND: JsPlaygroundState = {
  schemaVersion: 1,
  name: '',
  js: JS_STARTERS[0].js,
  autoRun: true,
  showPage: false,
}

export const DEFAULTS: ToolStateMap = {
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
  case: DEFAULT_CASE,
  unicode: DEFAULT_UNICODE,
  whitespace: DEFAULT_WHITESPACE,
  lorem: DEFAULT_LOREM,
  hash: DEFAULT_HASH,
  ids: DEFAULT_IDS,
  keys: DEFAULT_KEYS,
  jwt: DEFAULT_JWT,
  totp: DEFAULT_TOTP,
  subnet: DEFAULT_SUBNET,
  ip: DEFAULT_IP,
  chmod: DEFAULT_CHMOD,
  mock: DEFAULT_MOCK,
  gitignore: DEFAULT_GITIGNORE,
  git: DEFAULT_GIT,
  httpref: DEFAULT_HTTPREF,
  browser: DEFAULT_BROWSER,
  curlconv: DEFAULT_CURLCONV,
  curlgen: DEFAULT_CURLGEN,
  httpclient: DEFAULT_HTTPCLIENT,
  typescale: DEFAULT_TYPESCALE,
  units: DEFAULT_UNITS,
  spacing: DEFAULT_SPACING,
  ratio: DEFAULT_RATIO,
  print: DEFAULT_PRINT,
  fonts: DEFAULT_FONTS,
  color: DEFAULT_COLOR,
  contrast: DEFAULT_CONTRAST,
  palette: DEFAULT_PALETTE,
  imagecolors: DEFAULT_IMAGECOLORS,
  gradient: DEFAULT_GRADIENT,
  pattern: DEFAULT_PATTERN,
  shadow: DEFAULT_SHADOW,
  radius: DEFAULT_RADIUS,
  surface: DEFAULT_SURFACE,
  button: DEFAULT_BUTTON,
  clamp: DEFAULT_CLAMP,
  yaml: DEFAULT_YAML,
  xml: DEFAULT_XML,
  jsonschema: DEFAULT_JSONSCHEMA,
  jsonts: DEFAULT_JSONTS,
  sqlinsert: DEFAULT_SQLINSERT,
  sqlin: DEFAULT_SQLIN,
  jsonpath: DEFAULT_JSONPATH,
  regex: DEFAULT_REGEX,
  semver: DEFAULT_SEMVER,
  cron: DEFAULT_CRON,
  url: { schemaVersion: 1, name: '', input: 'https://user@例え.jp:8443/docs/getting%20started?lang=en&tab=api&tab=cli#install' },
  github: { schemaVersion: 1, name: '', input: 'https://github.com/vitejs/vite/blob/main/packages/vite/package.json#L10-L24' },
  urlclean: DEFAULT_URLCLEAN,
  utm: DEFAULT_UTM,
  query: DEFAULT_QUERY,
  svgview: DEFAULT_SVGVIEW,
  svgo: DEFAULT_SVGO,
  svgpng: DEFAULT_SVGPNG,
  favicon: DEFAULT_FAVICON,
  appicon: DEFAULT_APPICON,
  placeholder: DEFAULT_PLACEHOLDER,
  sprite: DEFAULT_SPRITE,
  playground: DEFAULT_PLAYGROUND,
  cssplayground: DEFAULT_CSS_PLAYGROUND,
  jsplayground: DEFAULT_JS_PLAYGROUND,
}

export function defaultState<T extends ToolId>(tool: T): ToolStateMap[T] {
  return structuredClone(DEFAULTS[tool])
}
