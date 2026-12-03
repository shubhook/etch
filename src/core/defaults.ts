import type {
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
  TextInputState,
  ToolId,
  ToolStateMap,
  WhitespaceState,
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

export const DEFAULTS: ToolStateMap = {
  code: DEFAULT_CODE,
  diff: DEFAULT_DIFF,
  badge: DEFAULT_BADGE,
  shot: DEFAULT_SHOT,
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
}

export function defaultState<T extends ToolId>(tool: T): ToolStateMap[T] {
  return structuredClone(DEFAULTS[tool])
}
