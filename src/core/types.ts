import { BRANCH_PREFIXES, COMMIT_TYPES } from './gen/git.ts'
import { MOCK_FORMATS, type MockField } from './gen/mock.ts'
import type { GradientStop } from './color/background.ts'
import type { ShadowLayer } from './css/generators.ts'
import { CASES } from './text/case.ts'
import type { VideoAspect, VideoFps } from './video.ts'
import { CODECS } from './text/encode.ts'
import { CREDENTIALS } from './http/client.ts'
import { CODE_TARGETS } from './http/codegen.ts'
import { AUTH_TYPES, BODY_TYPES, HTTP_METHODS, type RequestFields } from './http/request.ts'

// Shared types for every tool. Framework-free so a CLI can import them unchanged.

export const TOOL_IDS = [
  'code',
  'diff',
  'badge',
  'shot',
  'webshot',
  'video',
  // Developer catalog, group A (text in/out)
  'json',
  'html',
  'css',
  'sql',
  'encode',
  'case',
  'unicode',
  'whitespace',
  'lorem',
  // Developer catalog, group C (Web Crypto)
  'hash',
  'ids',
  'keys',
  'jwt',
  'totp',
  // Developer catalog, group E (networking)
  'subnet',
  'ip',
  'chmod',
  // Developer catalog, group D (generators and references)
  'mock',
  'gitignore',
  'git',
  'httpref',
  'browser',
  // Developer catalog, group F (HTTP and APIs)
  'curlconv',
  'curlgen',
  'httpclient',
  // Design catalog, group I (typography and layout)
  'typescale',
  'units',
  'spacing',
  'ratio',
  'print',
  'fonts',
  // Design catalog, group G (color)
  'color',
  'contrast',
  'palette',
  'imagecolors',
  'gradient',
  'pattern',
  // Design catalog, group H (CSS generators)
  'shadow',
  'radius',
  'surface',
  'button',
  'clamp',
  // Developer catalog, group B (parsers)
  'yaml',
  'xml',
  'jsonschema',
  'jsonts',
  'sqlinsert',
  'sqlin',
  'jsonpath',
  'regex',
  'semver',
  'cron',
  'url',
  'github',
  'urlclean',
  'utm',
  'query',
  // Design catalog, group J (SVG and icons)
  'svgview',
  'svgo',
  'svgpng',
  'favicon',
  'appicon',
  'placeholder',
  'sprite',
  // Developer catalog, group K (playgrounds)
  'playground',
  'cssplayground',
  'jsplayground',
] as const
export type ToolId = (typeof TOOL_IDS)[number]

export function isToolId(value: unknown): value is ToolId {
  return typeof value === 'string' && (TOOL_IDS as readonly string[]).includes(value)
}

// ---- code-to-image ----

export const CODE_LANGS = [
  'typescript',
  'javascript',
  'tsx',
  'jsx',
  'python',
  'json',
  'html',
  'css',
  'bash',
  'go',
  'rust',
  'sql',
  'yaml',
  'markdown',
] as const
export type CodeLang = (typeof CODE_LANGS)[number]

export const CODE_THEMES = [
  'nord',
  'dracula',
  'github-dark',
  'github-light',
  'one-dark-pro',
  'tokyo-night',
  'catppuccin-mocha',
  'catppuccin-latte',
  'rose-pine',
  'vitesse-dark',
  'vitesse-light',
  'min-light',
] as const
export type CodeTheme = (typeof CODE_THEMES)[number]

export interface CodeState {
  schemaVersion: 1
  /** Document name, shown in the title pill and used for export file names. Empty = Untitled. */
  name: string
  code: string
  lang: CodeLang
  theme: CodeTheme
  /** Draw the macOS-style title bar with three dots above the code. */
  windowChrome: boolean
  /** Window title shown in the chrome bar. Empty string hides it. */
  title: string
  /** Padding around the code card, in CSS pixels. */
  padding: number
  /**
   * Backdrop behind the card: a hex color, "transparent", or a gradient preset
   * id like "gradient:dusk" (see CODE_GRADIENTS). Anything else falls back.
   */
  background: string
  showLineNumbers: boolean
  /** Output aspect ratio. "auto" fits the card; others grow the backdrop around it. */
  aspect: CodeAspect
  /** Drop shadow under the card. */
  shadowBlur: number
  /** 0-100 (%). */
  shadowOpacity: number
  shadowOffset: number
  /** Corner radius of the card. */
  cardRadius: number
  /** Space between the card edge and the code. */
  cardPadding: number
  fontSize: number
  lineHeight: number
  /** PNG export scale. */
  scale: number
}

export const CODE_ASPECTS = ['auto', '1:1', '4:5', '16:9', '3:2', '9:16'] as const
export type CodeAspect = (typeof CODE_ASPECTS)[number]

/**
 * Gradient backdrops for the exported image, referenced as "gradient:<id>",
 * as CSS. Most are two-stop diagonals; "haze" and "night" are the etch
 * tools page backdrop (two soft glows over a flat color), light and dark.
 */
const diagonal = (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`
export const CODE_GRADIENTS = {
  dusk: diagonal('#5b6cff', '#ff7ac6'),
  lagoon: diagonal('#0ea5a4', '#6ee7f9'),
  peach: diagonal('#ff9a8b', '#ffd3a5'),
  meadow: diagonal('#7bd88f', '#e2f58a'),
  orchid: diagonal('#a78bfa', '#f0abfc'),
  steel: diagonal('#334155', '#94a3b8'),
  haze: 'radial-gradient(62% 56% at 18% -10%, rgb(255 255 255 / 0.9), transparent 70%), radial-gradient(49% 46% at 70% 110%, rgb(214 210 200 / 0.55), transparent 70%), #f7f7f6',
  night: 'radial-gradient(62% 56% at 18% -10%, rgb(130 130 142 / 0.3), transparent 70%), radial-gradient(49% 46% at 70% 110%, rgb(160 136 116 / 0.16), transparent 70%), #0f0f11',
} as const
export type CodeGradient = keyof typeof CODE_GRADIENTS

/**
 * CSS for a stored background value. Only known forms are honored, so a
 * pasted link can't inject arbitrary CSS (e.g. url()) into the page.
 */
export function codeBackgroundCss(value: string): string {
  if (value === 'transparent') return 'transparent'
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) return value
  const id = value.startsWith('gradient:') ? (value.slice(9) as CodeGradient) : null
  if (id && id in CODE_GRADIENTS) return CODE_GRADIENTS[id]
  return '#d8dee9'
}

// ---- video studio ----

/**
 * A short video of one block of a public page while a cursor moves onto it,
 * so its hover animation plays (see server/webshot/video.ts). Like
 * WebShotState, the page and rule are the state, not the video.
 */
export interface VideoState {
  schemaVersion: 1
  name: string
  page: string
  select: string
  viewport: number
  theme: WebShotTheme
  hideSticky: boolean
  hideBanners: boolean
  /** Hide the rest of the page, keeping the backgrounds behind the block. */
  isolate: boolean
  aspect: VideoAspect
  /** Share of the frame the block takes along its tighter side, 0.3 to 0.9. */
  fill: number
  /** Seconds the cursor rests on the block. */
  hover: number
  fps: VideoFps
  /** Draw the cursor in the video. */
  cursor: boolean
}

// ---- diff ----

export type DiffMode = 'text' | 'json'

export interface DiffState {
  schemaVersion: 1
  name: string
  left: string
  right: string
  mode: DiffMode
}

// ---- badge ----

export const BADGE_STYLES = ['flat', 'flat-square', 'plastic'] as const
export type BadgeStyle = (typeof BADGE_STYLES)[number]

export interface BadgeState {
  schemaVersion: 1
  name: string
  label: string
  message: string
  /** Preset name (e.g. "brightgreen") or any CSS color / bare hex. */
  color: string
  labelColor: string
  style: BadgeStyle
  /** Text size in px (shields.io default 11). Height and corners scale with it. */
  fontSize: number
  /** Horizontal padding on each side of each half, in px (default 5). */
  padding: number
}

// ---- screenshot ----

export const SHOT_CHROMES = ['none', 'mac', 'browser'] as const
export type ShotChrome = (typeof SHOT_CHROMES)[number]
export const SHOT_TILTS = ['flat', 'left', 'right', 'top'] as const
export type ShotTilt = (typeof SHOT_TILTS)[number]
export const SHOT_BORDERS = ['none', 'light', 'dark'] as const
export type ShotBorder = (typeof SHOT_BORDERS)[number]

/**
 * Screenshot beautifier settings. The image itself is not part of the state:
 * it is too large for a link, so it lives in memory and in local history.
 */
export interface ShotState {
  schemaVersion: 1
  name: string
  aspect: CodeAspect
  /** Same forms as CodeState.background (hex, "transparent", "gradient:<id>"). */
  background: string
  /** Space around the card, in px. */
  padding: number
  /** Window frame drawn around the screenshot. */
  chrome: ShotChrome
  /** Address shown in the browser chrome's URL bar. */
  url: string
  cardRadius: number
  /** Space between the card edge and the image, in px. */
  inset: number
  /** Image zoom inside its card, in % (100 = fit, crops from the center above that). */
  zoom: number
  tilt: ShotTilt
  border: ShotBorder
  shadowBlur: number
  shadowOpacity: number
  shadowOffset: number
  scale: number
}

// ---- webpage shot ----

export const WEBSHOT_THEMES = ['light', 'dark'] as const
export type WebShotTheme = (typeof WEBSHOT_THEMES)[number]

/**
 * A block of a public web page, captured by the server (see server/webshot)
 * and framed like a screenshot. The frame fields are ShotState's; the
 * captured image itself is not part of the state, the page and rule are, so
 * a link captures the same block again.
 */
export interface WebShotState extends Omit<ShotState, 'schemaVersion'> {
  schemaVersion: 1
  /** The page to capture, as typed. */
  page: string
  /** Which block: a rule such as "#issuecomment-1", "github:issue-body" or "block:3" (see the API docs). */
  select: string
  /** Browser width in CSS px. */
  viewport: number
  theme: WebShotTheme
  /** Page background kept around the block, in px. */
  margin: number
  hideSticky: boolean
  hideBanners: boolean
}

// ---- catalog: text tools (group A) ----

export const INDENTS = ['2', '4', 'tab'] as const
export type Indent = (typeof INDENTS)[number]

export const JSON_MODES = ['format', 'minify', 'tree'] as const
export const FORMAT_MODES = ['format', 'minify'] as const
export const CODEC_IDS = CODECS
export const DIRECTIONS = ['encode', 'decode'] as const
export const CASE_IDS = CASES
export const LOREM_UNITS = ['paragraphs', 'sentences', 'words'] as const

export interface JsonToolState {
  schemaVersion: 1
  name: string
  input: string
  mode: (typeof JSON_MODES)[number]
  indent: Indent
  sortKeys: boolean
}

/** Shared by the HTML, CSS and SQL formatters. */
export interface FormatterState {
  schemaVersion: 1
  name: string
  input: string
  mode: (typeof FORMAT_MODES)[number]
  indent: Indent
  keepComments: boolean
  /** SQL only: upper-case keywords. */
  uppercase: boolean
}

export interface EncodeState {
  schemaVersion: 1
  name: string
  input: string
  codec: (typeof CODEC_IDS)[number]
  direction: (typeof DIRECTIONS)[number]
}

export interface CaseState {
  schemaVersion: 1
  name: string
  input: string
  style: (typeof CASE_IDS)[number]
}

export interface TextInputState {
  schemaVersion: 1
  name: string
  input: string
}

export interface WhitespaceState {
  schemaVersion: 1
  name: string
  input: string
  trimTrailing: boolean
  tabsToSpaces: boolean
  removeInvisible: boolean
  normalizeEol: boolean
  collapseSpaces: boolean
}

export interface LoremState {
  schemaVersion: 1
  name: string
  unit: (typeof LOREM_UNITS)[number]
  count: number
  classicStart: boolean
  seed: number
}

// ---- catalog: crypto tools (group C) ----

export const HASH_SOURCES = ['text', 'file'] as const
export const DIGEST_ENCODINGS = ['hex', 'base64'] as const
export const ID_KINDS = ['uuid4', 'uuid7', 'nanoid', 'random'] as const
export const KEY_KINDS = ['secret', 'ed25519', 'ecdsa-p256', 'ecdsa-p384', 'rsa'] as const
export const SECRET_ENCODINGS = ['hex', 'base64', 'base64url'] as const
export const OTP_ALGORITHMS = ['SHA1', 'SHA256', 'SHA512'] as const

export interface HashToolState {
  schemaVersion: 1
  name: string
  source: (typeof HASH_SOURCES)[number]
  /** Never saved to links or history (may be a password). */
  input: string
  encoding: (typeof DIGEST_ENCODINGS)[number]
  uppercase: boolean
  useHmac: boolean
  /** Never saved to links or history. */
  hmacKey: string
  /** A checksum to compare against. */
  expected: string
}

export interface IdsState {
  schemaVersion: 1
  name: string
  kind: (typeof ID_KINDS)[number]
  count: number
  uppercase: boolean
  hyphens: boolean
  nanoSize: number
  nanoAlphabet: string
  length: number
  lower: boolean
  upper: boolean
  digits: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}

/** Settings only: generated keys stay in memory and are never saved. */
export interface KeysState {
  schemaVersion: 1
  name: string
  type: (typeof KEY_KINDS)[number]
  rsaBits: number
  secretBits: number
  secretEncoding: (typeof SECRET_ENCODINGS)[number]
  comment: string
}

export interface JwtState {
  schemaVersion: 1
  name: string
  /** Never saved to links or history. */
  token: string
}

export interface TotpState {
  schemaVersion: 1
  name: string
  /** Never saved to links or history. */
  secret: string
  issuer: string
  account: string
  digits: number
  period: number
  algorithm: (typeof OTP_ALGORITHMS)[number]
}

// ---- networking (group E) ----

export const SUBNET_MODES = ['cidr', 'range'] as const
export const IP_TARGETS = ['all', 'compressed', 'expanded', 'decimal', 'hex', 'binary', 'mapped', 'reverse'] as const

export interface SubnetState {
  schemaVersion: 1
  name: string
  mode: (typeof SUBNET_MODES)[number]
  /** "192.168.1.0/24", "10.0.0.1 255.255.255.0" or an IPv6 block. */
  cidr: string
  /** "10.0.0.5 - 10.0.0.70". */
  range: string
  split: boolean
  splitPrefix: number
}

export interface IpState {
  schemaVersion: 1
  name: string
  /** One address per line. */
  input: string
  target: (typeof IP_TARGETS)[number]
}

export interface ChmodState {
  schemaVersion: 1
  name: string
  /** The permission bits, 0 to 0o7777. */
  mode: number
  file: string
  recursive: boolean
  symbolic: boolean
}

// ---- generators and references (group D) ----

export { BRANCH_PREFIXES, COMMIT_TYPES, MOCK_FORMATS }
export const GIT_MODES = ['commit', 'branch'] as const
export const BRANCH_SEPARATORS = ['-', '_'] as const
export const HTTP_REFS = ['status', 'headers', 'mime'] as const
export const BROWSER_MODES = ['ua', 'info', 'keyboard'] as const

export interface MockState {
  schemaVersion: 1
  name: string
  fields: MockField[]
  count: number
  format: (typeof MOCK_FORMATS)[number]
  seed: number
  /** Table name for SQL output. */
  table: string
}

export interface GitignoreState {
  schemaVersion: 1
  name: string
  /** Template ids, in the order they were picked. */
  templates: string[]
  /** Project-specific patterns, appended last. */
  extra: string
}

export interface GitState {
  schemaVersion: 1
  name: string
  mode: (typeof GIT_MODES)[number]
  type: (typeof COMMIT_TYPES)[number]
  scope: string
  description: string
  body: string
  breaking: boolean
  breakingNote: string
  footer: string
  prefix: (typeof BRANCH_PREFIXES)[number]
  ticket: string
  title: string
  separator: (typeof BRANCH_SEPARATORS)[number]
  maxLength: number
  dropStopWords: boolean
}

export interface HttpRefState {
  schemaVersion: 1
  name: string
  ref: (typeof HTTP_REFS)[number]
  query: string
}

export interface BrowserState {
  schemaVersion: 1
  name: string
  mode: (typeof BROWSER_MODES)[number]
  /** A pasted User-Agent; empty means this browser's. */
  ua: string
}

// ---- typography and layout (group I) ----

export const SCALE_NAMINGS = ['step', 'tshirt'] as const
export const CSS_UNIT_IDS = ['px', 'rem', 'em', '%', 'vw', 'vh', 'vmin', 'vmax', 'pt', 'pc', 'in', 'cm', 'mm'] as const
export const SPACING_STYLE_IDS = ['multiples', 'tshirt', 'doubling', 'fibonacci'] as const
export const SNAP_MODE_IDS = ['nearest', 'down', 'up'] as const
export const TOKEN_FORMAT_IDS = ['css', 'scss', 'json', 'tailwind'] as const
export const LENGTH_UNITS = ['px', 'rem'] as const
export const RATIO_MODES = ['aspect', 'golden'] as const
export const RATIO_SIDES = ['width', 'height'] as const
export const FONT_MODES = ['preview', 'pairing'] as const
export const FONT_CATEGORY_IDS = ['all', 'sans', 'serif', 'mono', 'display', 'handwriting'] as const

export interface TypeScaleState {
  schemaVersion: 1
  name: string
  base: number
  ratio: number
  stepsUp: number
  stepsDown: number
  root: number
  fluid: boolean
  minViewport: number
  maxViewport: number
  maxBase: number
  maxRatio: number
  naming: (typeof SCALE_NAMINGS)[number]
  sample: string
  /** Fluid only: the viewport width the preview renders at. */
  previewViewport: number
}

export interface UnitsState {
  schemaVersion: 1
  name: string
  value: number
  unit: (typeof CSS_UNIT_IDS)[number]
  root: number
  parent: number
  viewportWidth: number
  viewportHeight: number
}

export interface SpacingState {
  schemaVersion: 1
  name: string
  base: number
  style: (typeof SPACING_STYLE_IDS)[number]
  count: number
  unit: (typeof LENGTH_UNITS)[number]
  format: (typeof TOKEN_FORMAT_IDS)[number]
  prefix: string
  /** Values to snap to the grid. */
  check: string
  snapMode: (typeof SNAP_MODE_IDS)[number]
}

export interface RatioState {
  schemaVersion: 1
  name: string
  mode: (typeof RATIO_MODES)[number]
  width: number
  height: number
  target: number
  targetSide: (typeof RATIO_SIDES)[number]
  golden: number
}

export interface PrintState {
  schemaVersion: 1
  name: string
  width: number
  height: number
  dpi: number
}

export interface FontsState {
  schemaVersion: 1
  name: string
  mode: (typeof FONT_MODES)[number]
  category: (typeof FONT_CATEGORY_IDS)[number]
  text: string
  size: number
  weight: number
  heading: string
  body: string
}

// ---- color (group G) ----

export const HARMONY_IDS = ['complementary', 'analogous', 'triadic', 'split', 'tetradic', 'monochrome'] as const
export const PALETTE_FORMAT_IDS = ['css', 'tailwind', 'scss', 'json'] as const
export const VISION_IDS = ['normal', 'protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const
export const IMAGE_COLOR_MODES = ['palette', 'simulate'] as const
export const GRADIENT_KIND_IDS = ['linear', 'radial', 'conic', 'mesh'] as const
export const INTERPOLATION_IDS = ['srgb', 'oklab', 'oklch'] as const
export const RADIAL_SHAPES = ['circle', 'ellipse'] as const
export const PATTERN_KIND_IDS = ['dots', 'grid', 'lines', 'diagonal', 'checker', 'zigzag', 'noise'] as const

export interface ColorState {
  schemaVersion: 1
  name: string
  /** Any CSS color. */
  value: string
}

export interface ContrastState {
  schemaVersion: 1
  name: string
  fg: string
  bg: string
  text: string
}

export interface PaletteState {
  schemaVersion: 1
  name: string
  base: string
  harmony: (typeof HARMONY_IDS)[number]
  /** Token name prefix, e.g. "brand" → --brand-500. */
  prefix: string
  format: (typeof PALETTE_FORMAT_IDS)[number]
}

/** Settings only: the image stays in memory. */
export interface ImageColorsState {
  schemaVersion: 1
  name: string
  mode: (typeof IMAGE_COLOR_MODES)[number]
  count: number
  vision: (typeof VISION_IDS)[number]
  format: (typeof PALETTE_FORMAT_IDS)[number]
}

export interface GradientState {
  schemaVersion: 1
  name: string
  kind: (typeof GRADIENT_KIND_IDS)[number]
  stops: GradientStop[]
  angle: number
  centerX: number
  centerY: number
  shape: (typeof RADIAL_SHAPES)[number]
  interpolation: (typeof INTERPOLATION_IDS)[number]
  seed: number
  /** PNG export size. */
  width: number
  height: number
}

export interface PatternState {
  schemaVersion: 1
  name: string
  kind: (typeof PATTERN_KIND_IDS)[number]
  fg: string
  bg: string
  size: number
  thickness: number
  opacity: number
  grain: number
  width: number
  height: number
}

// ---- CSS generators (group H) ----

export const SHADOW_MODES = ['box', 'text'] as const
export const RADIUS_MODES = ['corners', 'blob'] as const
export const RADIUS_UNITS = ['px', '%'] as const
export const SURFACE_STYLES = ['glass', 'neu', 'brutal'] as const
export const NEU_SHAPE_IDS = ['flat', 'concave', 'convex', 'pressed'] as const
export const BUTTON_SHADOW_IDS = ['none', 'soft', 'raised', 'hard'] as const

export interface ShadowState {
  schemaVersion: 1
  name: string
  mode: (typeof SHADOW_MODES)[number]
  layers: ShadowLayer[]
  /** Preview colors. */
  surface: string
  backdrop: string
  text: string
  radius: number
}

export interface RadiusState {
  schemaVersion: 1
  name: string
  mode: (typeof RADIUS_MODES)[number]
  tl: number
  tr: number
  br: number
  bl: number
  linked: boolean
  unit: (typeof RADIUS_UNITS)[number]
  seed: number
  wobble: number
  color: string
}

export interface SurfaceState {
  schemaVersion: 1
  name: string
  style: (typeof SURFACE_STYLES)[number]
  radius: number
  tint: string
  opacity: number
  blur: number
  saturation: number
  border: number
  base: string
  distance: number
  softness: number
  intensity: number
  shape: (typeof NEU_SHAPE_IDS)[number]
  fill: string
  ink: string
  borderWidth: number
  offset: number
}

export interface ButtonState {
  schemaVersion: 1
  name: string
  label: string
  bg: string
  fg: string
  radius: number
  padX: number
  padY: number
  fontSize: number
  weight: number
  border: number
  borderColor: string
  shadow: (typeof BUTTON_SHADOW_IDS)[number]
  hover: number
}

export interface ClampState {
  schemaVersion: 1
  name: string
  property: string
  minSize: number
  maxSize: number
  minViewport: number
  maxViewport: number
  root: number
  previewViewport: number
}

// ---- parsers (group B) ----

export const YAML_MODES = ['format', 'tojson', 'fromjson'] as const
export const YAML_INDENTS = ['2', '4'] as const
export const SCHEMA_DRAFTS = ['2020-12', '2019-09', '07'] as const
export type SchemaDraft = (typeof SCHEMA_DRAFTS)[number]
export const TS_STYLES = ['interface', 'type'] as const
export type TsStyle = (typeof TS_STYLES)[number]
export const SQL_SOURCES = ['json', 'csv'] as const
export const SQL_DIALECTS = ['postgres', 'mysql', 'sqlite', 'sqlserver'] as const
export type SqlDialect = (typeof SQL_DIALECTS)[number]
export const IN_QUOTES = ['auto', 'always', 'never'] as const
export type InQuote = (typeof IN_QUOTES)[number]
export const REGEX_MODES = ['test', 'extract', 'split', 'escape', 'patterns'] as const
export const ESCAPE_TARGETS = ['pattern', 'js', 'string'] as const
export type EscapeTarget = (typeof ESCAPE_TARGETS)[number]
export const SEMVER_MODES = ['version', 'range', 'sort'] as const
export const CLEAN_MODES = ['tracking', 'utm', 'all'] as const
export type CleanMode = (typeof CLEAN_MODES)[number]
export const QUERY_MODES = ['parse', 'build'] as const
export const ARRAY_FORMATS = ['repeat', 'brackets', 'index', 'comma'] as const
export type ArrayFormat = (typeof ARRAY_FORMATS)[number]

export interface YamlState {
  schemaVersion: 1
  name: string
  mode: (typeof YAML_MODES)[number]
  input: string
  indent: (typeof YAML_INDENTS)[number]
}

export interface XmlState {
  schemaVersion: 1
  name: string
  mode: (typeof FORMAT_MODES)[number]
  input: string
  indent: Indent
  keepComments: boolean
}

export interface JsonSchemaState {
  schemaVersion: 1
  name: string
  input: string
  draft: SchemaDraft
  title: string
  required: boolean
  strict: boolean
  formats: boolean
}

export interface JsonTsState {
  schemaVersion: 1
  name: string
  input: string
  rootName: string
  style: TsStyle
  exported: boolean
  readonly: boolean
  optionalNulls: boolean
}

export interface SqlInsertState {
  schemaVersion: 1
  name: string
  source: (typeof SQL_SOURCES)[number]
  input: string
  table: string
  dialect: SqlDialect
  /** Rows per INSERT; 0 = all in one. */
  batch: number
  createTable: boolean
  /** CSV only: numbers, booleans and empty cells as typed values. */
  detectTypes: boolean
}

export interface SqlInState {
  schemaVersion: 1
  name: string
  input: string
  column: string
  quote: InQuote
  negate: boolean
  dedupe: boolean
  /** Values per list; 0 = no limit. */
  chunk: number
  multiline: boolean
}

export interface JsonPathState {
  schemaVersion: 1
  name: string
  input: string
  path: string
}

export interface RegexState {
  schemaVersion: 1
  name: string
  mode: (typeof REGEX_MODES)[number]
  pattern: string
  flags: string
  text: string
  /** Extract: 0, a group number or a group name. */
  group: string
  unique: boolean
  /** Split: the separator is plain text. */
  literal: boolean
  trim: boolean
  removeEmpty: boolean
  escapeTarget: EscapeTarget
  /** Patterns: search text. */
  query: string
}

export interface SemverState {
  schemaVersion: 1
  name: string
  mode: (typeof SEMVER_MODES)[number]
  version: string
  compareTo: string
  preid: string
  range: string
  /** One version per line, for range checks and sorting. */
  versions: string
  includePrerelease: boolean
  descending: boolean
}

export interface CronState {
  schemaVersion: 1
  name: string
  expression: string
  utc: boolean
  use24Hour: boolean
  count: number
}

export interface UrlCleanState {
  schemaVersion: 1
  name: string
  input: string
  mode: CleanMode
  removeHash: boolean
  extra: string
}

export interface UtmState {
  schemaVersion: 1
  name: string
  url: string
  source: string
  medium: string
  campaign: string
  term: string
  content: string
  id: string
  lowercase: boolean
}

export interface QueryState {
  schemaVersion: 1
  name: string
  mode: (typeof QUERY_MODES)[number]
  input: string
  /** Parse: numbers, booleans and null as JSON values. */
  typed: boolean
  arrayFormat: ArrayFormat
  plusSpaces: boolean
  sort: boolean
  skipEmpty: boolean
}

// ---- SVG and icons (group J) ----

export const SVG_VIEW_MODES = ['view', 'inspect'] as const
export const SVG_BACKDROPS = ['checker', 'light', 'dark'] as const
export const ICON_SOURCES = ['text', 'image'] as const
export const ICON_FONTS = ['sans', 'serif', 'mono', 'rounded'] as const
export const ICON_SHAPES = ['none', 'square', 'rounded', 'circle'] as const
export const APP_ICON_MASKS = ['squircle', 'circle', 'square'] as const
export const SPRITE_MODES = ['symbol', 'sheet'] as const

/** SVG Viewer and SVG Inspector: markup in, a rendered preview out. */
export interface SvgViewState {
  schemaVersion: 1
  name: string
  input: string
  mode: (typeof SVG_VIEW_MODES)[number]
  backdrop: (typeof SVG_BACKDROPS)[number]
}

export interface SvgoState {
  schemaVersion: 1
  name: string
  input: string
  /** Decimal places kept in numbers and path data. */
  precision: number
  multipass: boolean
  pretty: boolean
  /** Drop width/height and keep the viewBox, so CSS sizes the icon. */
  removeDimensions: boolean
  /** Keep ids as written (CSS or scripts may target them). */
  keepIds: boolean
  backdrop: (typeof SVG_BACKDROPS)[number]
}

export interface SvgPngState {
  schemaVersion: 1
  name: string
  input: string
  /** Output width in pixels; the height follows the SVG's aspect ratio. */
  width: number
  transparent: boolean
  background: string
}

/**
 * What an icon shows: a letter or emoji drawn as text, or an image (SVG or
 * raster) that stays in memory and is never saved to a link.
 */
interface IconGlyph {
  source: (typeof ICON_SOURCES)[number]
  text: string
  font: (typeof ICON_FONTS)[number]
  weight: number
  /** Text size as a percentage of the icon. */
  textSize: number
  fg: string
  bg: string
  /** Space around an image, as a percentage of the icon on each side. */
  padding: number
}

/** Favicon Generator and Letter/Emoji Favicon Generator. */
export interface FaviconState extends IconGlyph {
  schemaVersion: 1
  name: string
  shape: (typeof ICON_SHAPES)[number]
  /** Name in the web manifest. */
  appName: string
}

export interface AppIconState extends IconGlyph {
  schemaVersion: 1
  name: string
  /** Preview only: how a launcher crops the square icon. */
  mask: (typeof APP_ICON_MASKS)[number]
  ios: boolean
  android: boolean
  pwa: boolean
}

export interface PlaceholderState {
  schemaVersion: 1
  name: string
  width: number
  height: number
  bg: string
  fg: string
  /** Empty shows the size, e.g. "1200 × 630". */
  text: string
  font: (typeof ICON_FONTS)[number]
  /** Text size as a percentage of the largest size that fits. */
  textSize: number
}

/** Settings only: the icons stay in memory. */
export interface SpriteState {
  schemaVersion: 1
  name: string
  mode: (typeof SPRITE_MODES)[number]
  /** Prefix for symbol ids and CSS class names. */
  prefix: string
  /** Sheet mode: the square cell each image is fitted into. */
  cell: number
  gap: number
  /** 0 picks a near-square grid. */
  columns: number
  /** Sheet mode: export the PNG at 2x and size it down in CSS. */
  retina: boolean
}

// ---- playgrounds (group K) ----

export const PLAYGROUND_TABS = ['html', 'css', 'js'] as const
export const CSS_PLAYGROUND_TABS = ['css', 'html'] as const

export interface PlaygroundState {
  schemaVersion: 1
  name: string
  html: string
  css: string
  js: string
  /** The editor tab in view. */
  tab: (typeof PLAYGROUND_TABS)[number]
  /** Re-render shortly after typing stops; off means only the Run button renders. */
  autoRun: boolean
  /** Show the console under the preview. */
  console: boolean
}

export interface CssPlaygroundState {
  schemaVersion: 1
  name: string
  css: string
  /** The markup the CSS styles. Scripts in it never run. */
  html: string
  tab: (typeof CSS_PLAYGROUND_TABS)[number]
}

export interface JsPlaygroundState {
  schemaVersion: 1
  name: string
  js: string
  autoRun: boolean
  /** Show the page the script draws into, above the console. */
  showPage: boolean
}

// ---- HTTP and APIs (group F) ----

export { AUTH_TYPES, BODY_TYPES, CODE_TARGETS, CREDENTIALS, HTTP_METHODS }

export interface CurlConvState {
  schemaVersion: 1
  name: string
  /** The pasted curl command. Often carries tokens and cookies, so it's transient. */
  input: string
  target: (typeof CODE_TARGETS)[number]
}

/** The request form shared by the cURL generator and the HTTP client. token and password are transient. */
type RequestState = RequestFields & { schemaVersion: 1; name: string }

export interface CurlGenState extends RequestState {
  followRedirects: boolean
  insecure: boolean
  compressed: boolean
  include: boolean
  silent: boolean
  fail: boolean
  verbose: boolean
  /** Seconds for -m; 0 leaves it out. */
  timeout: number
  multiline: boolean
  longFlags: boolean
}

export interface HttpClientState extends RequestState {
  credentials: (typeof CREDENTIALS)[number]
  /** Seconds; 0 means no timeout. */
  timeout: number
}

// ---- shared ----

export interface ToolStateMap {
  code: CodeState
  diff: DiffState
  badge: BadgeState
  shot: ShotState
  webshot: WebShotState
  video: VideoState
  json: JsonToolState
  html: FormatterState
  css: FormatterState
  sql: FormatterState
  encode: EncodeState
  case: CaseState
  unicode: TextInputState
  whitespace: WhitespaceState
  lorem: LoremState
  hash: HashToolState
  ids: IdsState
  keys: KeysState
  jwt: JwtState
  totp: TotpState
  subnet: SubnetState
  ip: IpState
  chmod: ChmodState
  mock: MockState
  gitignore: GitignoreState
  git: GitState
  httpref: HttpRefState
  browser: BrowserState
  curlconv: CurlConvState
  curlgen: CurlGenState
  httpclient: HttpClientState
  typescale: TypeScaleState
  units: UnitsState
  spacing: SpacingState
  ratio: RatioState
  print: PrintState
  fonts: FontsState
  color: ColorState
  contrast: ContrastState
  palette: PaletteState
  imagecolors: ImageColorsState
  gradient: GradientState
  pattern: PatternState
  shadow: ShadowState
  radius: RadiusState
  surface: SurfaceState
  button: ButtonState
  clamp: ClampState
  yaml: YamlState
  xml: XmlState
  jsonschema: JsonSchemaState
  jsonts: JsonTsState
  sqlinsert: SqlInsertState
  sqlin: SqlInState
  jsonpath: JsonPathState
  regex: RegexState
  semver: SemverState
  cron: CronState
  url: TextInputState
  github: TextInputState
  urlclean: UrlCleanState
  utm: UtmState
  query: QueryState
  svgview: SvgViewState
  svgo: SvgoState
  svgpng: SvgPngState
  favicon: FaviconState
  appicon: AppIconState
  placeholder: PlaceholderState
  sprite: SpriteState
  playground: PlaygroundState
  cssplayground: CssPlaygroundState
  jsplayground: JsPlaygroundState
}

export type AnyToolState = ToolStateMap[ToolId]

/** What a permalink carries: the active tool and its state. */
export type Permalink = {
  [K in ToolId]: { tool: K; state: ToolStateMap[K] }
}[ToolId]

export interface HistoryItem<T extends ToolId = ToolId> {
  id: string
  tool: T
  label: string
  createdAt: number
  state: ToolStateMap[T]
  /** Binary payload that doesn't fit in the state, e.g. the screenshot image. */
  asset?: Blob
}

/**
 * File name (without extension) for an export: the document name if set,
 * otherwise the tool's own fallback. Keeps letters, digits, dot, dash, underscore.
 */
export function exportBaseName(name: string, fallback: string): string {
  const base = (name.trim() || fallback.trim()).replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '')
  return base || 'untitled'
}
