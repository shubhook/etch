// URL hash <-> {tool, state}. JSON -> lz-string -> location.hash.
//
// Every per-tool state carries `schemaVersion`. When a state shape changes,
// bump the version in types.ts and add a step to MIGRATIONS so old links keep
// working. Unknown or unmigratable versions fall back to defaults.

// lz-string is CommonJS; the default import works in both Vite and Node ESM.
import LZString from 'lz-string'
import { isSafeColor } from './color/color.ts'
import type { ShadowLayer } from './css/generators.ts'
import { MOCK_TYPES, type MockField } from './gen/mock.ts'
import { DEFAULTS, defaultState } from './defaults.ts'
import {
  BADGE_STYLES,
  CODE_ASPECTS,
  CODE_LANGS,
  CODE_THEMES,
  CASE_IDS,
  CODEC_IDS,
  DIGEST_ENCODINGS,
  HASH_SOURCES,
  ID_KINDS,
  KEY_KINDS,
  OTP_ALGORITHMS,
  IP_TARGETS,
  BRANCH_PREFIXES,
  BRANCH_SEPARATORS,
  BROWSER_MODES,
  AUTH_TYPES,
  BODY_TYPES,
  CODE_TARGETS,
  CREDENTIALS,
  HTTP_METHODS,
  COMMIT_TYPES,
  GIT_MODES,
  HTTP_REFS,
  MOCK_FORMATS,
  CSS_UNIT_IDS,
  FONT_CATEGORY_IDS,
  FONT_MODES,
  LENGTH_UNITS,
  RATIO_MODES,
  RATIO_SIDES,
  SCALE_NAMINGS,
  SNAP_MODE_IDS,
  SPACING_STYLE_IDS,
  TOKEN_FORMAT_IDS,
  GRADIENT_KIND_IDS,
  HARMONY_IDS,
  IMAGE_COLOR_MODES,
  INTERPOLATION_IDS,
  PALETTE_FORMAT_IDS,
  PATTERN_KIND_IDS,
  RADIAL_SHAPES,
  VISION_IDS,
  BUTTON_SHADOW_IDS,
  NEU_SHAPE_IDS,
  RADIUS_MODES,
  RADIUS_UNITS,
  SHADOW_MODES,
  SURFACE_STYLES,
  PLAYGROUND_TABS,
  CSS_PLAYGROUND_TABS,
  SUBNET_MODES,
  SECRET_ENCODINGS,
  DIRECTIONS,
  FORMAT_MODES,
  INDENTS,
  JSON_MODES,
  LOREM_UNITS,
  SHOT_BORDERS,
  SHOT_CHROMES,
  SHOT_TILTS,
  ARRAY_FORMATS,
  CLEAN_MODES,
  ESCAPE_TARGETS,
  IN_QUOTES,
  QUERY_MODES,
  REGEX_MODES,
  SCHEMA_DRAFTS,
  SEMVER_MODES,
  SQL_DIALECTS,
  SQL_SOURCES,
  TS_STYLES,
  YAML_INDENTS,
  YAML_MODES,
  isToolId,
  type Permalink,
  type ToolId,
  type ToolStateMap,
  APP_ICON_MASKS,
  ICON_FONTS,
  ICON_SHAPES,
  ICON_SOURCES,
  SPRITE_MODES,
  SVG_BACKDROPS,
  SVG_VIEW_MODES,
  WEBSHOT_THEMES,
} from './types.ts'

import { FILL_RANGE, HOVER_RANGE, VIDEO_ASPECTS } from './video.ts'

export const CURRENT_SCHEMA_VERSION = 1

type RawState = Record<string, unknown>

/**
 * Per-tool migrations keyed by the version they upgrade *from*.
 * Example for a future v2: `code: { 1: (s) => ({ ...s, schemaVersion: 2, newField: 'x' }) }`
 */
const MIGRATIONS: { [K in ToolId]: Record<number, (s: RawState) => RawState> } = {
  code: {},
  diff: {},
  badge: {},
  shot: {},
  webshot: {},
  video: {},
  json: {},
  html: {},
  css: {},
  sql: {},
  encode: {},
  case: {},
  unicode: {},
  whitespace: {},
  lorem: {},
  hash: {},
  ids: {},
  keys: {},
  jwt: {},
  totp: {},
  subnet: {},
  ip: {},
  chmod: {},
  mock: {},
  gitignore: {},
  git: {},
  httpref: {},
  browser: {},
  curlconv: {},
  curlgen: {},
  httpclient: {},
  typescale: {},
  units: {},
  spacing: {},
  ratio: {},
  print: {},
  fonts: {},
  color: {},
  contrast: {},
  palette: {},
  imagecolors: {},
  gradient: {},
  pattern: {},
  shadow: {},
  radius: {},
  surface: {},
  button: {},
  clamp: {},
  yaml: {},
  xml: {},
  jsonschema: {},
  jsonts: {},
  sqlinsert: {},
  sqlin: {},
  jsonpath: {},
  regex: {},
  semver: {},
  cron: {},
  url: {},
  github: {},
  urlclean: {},
  utm: {},
  query: {},
  svgview: {},
  svgo: {},
  svgpng: {},
  favicon: {},
  appicon: {},
  placeholder: {},
  sprite: {},
  playground: {},
  cssplayground: {},
  jsplayground: {},
}

/** Fields restricted to a fixed set of values. Anything else falls back to the default. */
const ENUM_FIELDS: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], readonly string[]>> } = {
  code: { lang: CODE_LANGS, theme: CODE_THEMES, aspect: CODE_ASPECTS },
  diff: { mode: ['text', 'json'] },
  badge: { style: BADGE_STYLES },
  shot: { aspect: CODE_ASPECTS, chrome: SHOT_CHROMES, tilt: SHOT_TILTS, border: SHOT_BORDERS },
  webshot: { aspect: CODE_ASPECTS, chrome: SHOT_CHROMES, tilt: SHOT_TILTS, border: SHOT_BORDERS, theme: WEBSHOT_THEMES },
  video: { theme: WEBSHOT_THEMES, aspect: VIDEO_ASPECTS },
  json: { mode: JSON_MODES, indent: INDENTS },
  html: { mode: FORMAT_MODES, indent: INDENTS },
  css: { mode: FORMAT_MODES, indent: INDENTS },
  sql: { mode: FORMAT_MODES, indent: INDENTS },
  encode: { codec: CODEC_IDS, direction: DIRECTIONS },
  case: { style: CASE_IDS },
  unicode: {},
  whitespace: {},
  lorem: { unit: LOREM_UNITS },
  hash: { source: HASH_SOURCES, encoding: DIGEST_ENCODINGS },
  ids: { kind: ID_KINDS },
  keys: { type: KEY_KINDS, secretEncoding: SECRET_ENCODINGS },
  jwt: {},
  totp: { algorithm: OTP_ALGORITHMS },
  subnet: { mode: SUBNET_MODES },
  ip: { target: IP_TARGETS },
  chmod: {},
  mock: { format: MOCK_FORMATS },
  gitignore: {},
  git: { mode: GIT_MODES, type: COMMIT_TYPES, prefix: BRANCH_PREFIXES, separator: BRANCH_SEPARATORS },
  httpref: { ref: HTTP_REFS },
  browser: { mode: BROWSER_MODES },
  curlconv: { target: CODE_TARGETS },
  curlgen: { method: HTTP_METHODS, bodyType: BODY_TYPES, auth: AUTH_TYPES },
  httpclient: { method: HTTP_METHODS, bodyType: BODY_TYPES, auth: AUTH_TYPES, credentials: CREDENTIALS },
  typescale: { naming: SCALE_NAMINGS },
  units: { unit: CSS_UNIT_IDS },
  spacing: { style: SPACING_STYLE_IDS, unit: LENGTH_UNITS, format: TOKEN_FORMAT_IDS, snapMode: SNAP_MODE_IDS },
  ratio: { mode: RATIO_MODES, targetSide: RATIO_SIDES },
  print: {},
  fonts: { mode: FONT_MODES, category: FONT_CATEGORY_IDS },
  color: {},
  contrast: {},
  palette: { harmony: HARMONY_IDS, format: PALETTE_FORMAT_IDS },
  imagecolors: { mode: IMAGE_COLOR_MODES, vision: VISION_IDS, format: PALETTE_FORMAT_IDS },
  gradient: { kind: GRADIENT_KIND_IDS, shape: RADIAL_SHAPES, interpolation: INTERPOLATION_IDS },
  pattern: { kind: PATTERN_KIND_IDS },
  shadow: { mode: SHADOW_MODES },
  radius: { mode: RADIUS_MODES, unit: RADIUS_UNITS },
  surface: { style: SURFACE_STYLES, shape: NEU_SHAPE_IDS },
  button: { shadow: BUTTON_SHADOW_IDS },
  clamp: {},
  yaml: { mode: YAML_MODES, indent: YAML_INDENTS },
  xml: { mode: FORMAT_MODES, indent: INDENTS },
  jsonschema: { draft: SCHEMA_DRAFTS },
  jsonts: { style: TS_STYLES },
  sqlinsert: { source: SQL_SOURCES, dialect: SQL_DIALECTS },
  sqlin: { quote: IN_QUOTES },
  jsonpath: {},
  regex: { mode: REGEX_MODES, escapeTarget: ESCAPE_TARGETS },
  semver: { mode: SEMVER_MODES },
  cron: {},
  url: {},
  github: {},
  urlclean: { mode: CLEAN_MODES },
  utm: {},
  query: { mode: QUERY_MODES, arrayFormat: ARRAY_FORMATS },
  svgview: { mode: SVG_VIEW_MODES, backdrop: SVG_BACKDROPS },
  svgo: { backdrop: SVG_BACKDROPS },
  svgpng: {},
  favicon: { source: ICON_SOURCES, font: ICON_FONTS, shape: ICON_SHAPES },
  appicon: { source: ICON_SOURCES, font: ICON_FONTS, mask: APP_ICON_MASKS },
  placeholder: { font: ICON_FONTS },
  sprite: { mode: SPRITE_MODES },
  playground: { tab: PLAYGROUND_TABS },
  cssplayground: { tab: CSS_PLAYGROUND_TABS },
  jsplayground: {},
}

/** Numeric fields are clamped to these ranges; non-finite numbers fall back to the default. */
const NUMBER_RANGES: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], [number, number]>> } = {
  code: {
    padding: [0, 256],
    shadowBlur: [0, 96],
    shadowOpacity: [0, 100],
    shadowOffset: [0, 48],
    cardRadius: [0, 24],
    cardPadding: [8, 48],
    fontSize: [10, 24],
    lineHeight: [1.2, 2],
    scale: [1, 4],
  },
  diff: {},
  badge: { fontSize: [9, 16], padding: [2, 16] },
  shot: {
    padding: [0, 256],
    cardRadius: [0, 24],
    inset: [0, 64],
    zoom: [100, 200],
    shadowBlur: [0, 96],
    shadowOpacity: [0, 100],
    shadowOffset: [0, 48],
    scale: [1, 4],
  },
  webshot: {
    padding: [0, 256],
    cardRadius: [0, 24],
    inset: [0, 64],
    zoom: [100, 200],
    shadowBlur: [0, 96],
    shadowOpacity: [0, 100],
    shadowOffset: [0, 48],
    scale: [1, 3],
    viewport: [320, 2560],
    margin: [0, 160],
  },
  video: { viewport: [320, 2560], fill: [...FILL_RANGE], hover: [...HOVER_RANGE], fps: [30, 60] },
  json: {},
  html: {},
  css: {},
  sql: {},
  encode: {},
  case: {},
  unicode: {},
  whitespace: {},
  lorem: { count: [1, 200], seed: [0, 2 ** 31] },
  hash: {},
  ids: { count: [1, 500], nanoSize: [2, 128], length: [4, 256] },
  keys: { rsaBits: [2048, 4096], secretBits: [64, 1024] },
  jwt: {},
  totp: { digits: [6, 8], period: [15, 120] },
  subnet: { splitPrefix: [0, 128] },
  ip: {},
  chmod: { mode: [0, 0o7777] },
  mock: { count: [1, 1000], seed: [0, 2 ** 31] },
  gitignore: {},
  git: { maxLength: [20, 120] },
  httpref: {},
  browser: {},
  curlconv: {},
  curlgen: { timeout: [0, 600] },
  httpclient: { timeout: [0, 600] },
  typescale: {
    base: [8, 32],
    ratio: [1, 2],
    stepsUp: [0, 10],
    stepsDown: [0, 5],
    root: [8, 32],
    minViewport: [200, 2000],
    maxViewport: [300, 4000],
    maxBase: [8, 40],
    maxRatio: [1, 2],
    previewViewport: [200, 4000],
  },
  units: { root: [1, 100], parent: [1, 200], viewportWidth: [1, 10000], viewportHeight: [1, 10000] },
  spacing: { base: [1, 64], count: [1, 24] },
  ratio: { width: [1, 100000], height: [1, 100000], target: [1, 100000], golden: [0.01, 100000] },
  print: { width: [1, 100000], height: [1, 100000], dpi: [10, 2400] },
  fonts: { size: [8, 160], weight: [100, 900] },
  color: {},
  contrast: {},
  palette: {},
  imagecolors: { count: [2, 12] },
  gradient: { angle: [0, 360], centerX: [0, 100], centerY: [0, 100], seed: [0, 2 ** 31], width: [16, 4096], height: [16, 4096] },
  pattern: { size: [4, 200], thickness: [1, 50], opacity: [0, 100], grain: [1, 10], width: [16, 4096], height: [16, 4096] },
  shadow: { radius: [0, 200] },
  radius: { tl: [0, 500], tr: [0, 500], br: [0, 500], bl: [0, 500], seed: [0, 2 ** 31], wobble: [0, 45] },
  surface: { radius: [0, 200], opacity: [0, 100], blur: [0, 64], saturation: [50, 300], border: [0, 100], distance: [0, 64], softness: [0, 128], intensity: [0, 100], borderWidth: [0, 16], offset: [0, 32] },
  button: { radius: [0, 99], padX: [0, 64], padY: [0, 48], fontSize: [10, 32], weight: [100, 900], border: [0, 8], hover: [0, 30] },
  clamp: { minSize: [0, 1000], maxSize: [0, 1000], minViewport: [100, 4000], maxViewport: [100, 4000], root: [8, 32], previewViewport: [100, 4000] },
  yaml: {},
  xml: {},
  jsonschema: {},
  jsonts: {},
  sqlinsert: { batch: [0, 10000] },
  sqlin: { chunk: [0, 100000] },
  jsonpath: {},
  regex: {},
  semver: {},
  cron: { count: [1, 50] },
  url: {},
  github: {},
  urlclean: {},
  utm: {},
  query: {},
  svgview: {},
  svgo: { precision: [0, 8] },
  svgpng: { width: [1, 8192] },
  favicon: { weight: [100, 900], textSize: [10, 120], padding: [0, 40] },
  appicon: { weight: [100, 900], textSize: [10, 120], padding: [0, 40] },
  placeholder: { width: [1, 4096], height: [1, 4096], textSize: [5, 100] },
  sprite: { cell: [8, 512], gap: [0, 64], columns: [0, 64] },
  playground: {},
  cssplayground: {},
  jsplayground: {},
}

const clampN = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function safeColors(s: RawState, tool: ToolId, keys: string[]): RawState {
  const out = { ...s }
  const defaults = DEFAULTS[tool] as unknown as RawState
  for (const k of keys) if (typeof out[k] !== 'string' || !isSafeColor(out[k] as string)) out[k] = defaults[k]
  return out
}

/** Array fields: the type check above only sees "object", so their items are checked here. */
const ARRAYS: Partial<Record<ToolId, (s: RawState) => RawState>> = {
  // Not an array, but the same kind of fix-up: fps is 30 or 60, nothing between.
  video: (s) => ({ ...s, fps: s.fps === 30 ? 30 : 60 }),
  mock: (s) => {
    const fields = Array.isArray(s.fields) ? s.fields : []
    const ok = fields
      .filter((f): f is MockField => !!f && typeof f === 'object' && typeof f.name === 'string' && (MOCK_TYPES as readonly string[]).includes(f.type))
      .slice(0, 50)
      .map((f) => ({ name: f.name, type: f.type, ...(typeof f.arg === 'string' ? { arg: f.arg } : {}) }))
    return { ...s, fields: ok }
  },
  gradient: (s) => {
    const stops = (Array.isArray(s.stops) ? s.stops : [])
      .filter((x): x is { color: string; pos: number } => !!x && typeof x === 'object' && typeof x.color === 'string' && isSafeColor(x.color) && typeof x.pos === 'number' && Number.isFinite(x.pos))
      .slice(0, 12)
      .map((x) => ({ color: x.color, pos: Math.min(100, Math.max(0, x.pos)) }))
    return { ...s, stops: stops.length >= 2 ? stops : DEFAULTS.gradient.stops }
  },
  // Colors land in style attributes: anything but a plain color falls back.
  pattern: (s) => safeColors(s, 'pattern', ['fg', 'bg']),
  contrast: (s) => safeColors(s, 'contrast', ['fg', 'bg']),
  palette: (s) => safeColors(s, 'palette', ['base']),
  color: (s) => safeColors(s, 'color', ['value']),
  shadow: (s) => {
    const layers = (Array.isArray(s.layers) ? s.layers : [])
      .filter((l): l is ShadowLayer => !!l && typeof l === 'object' && typeof l.color === 'string' && isSafeColor(l.color) && ['x', 'y', 'blur', 'spread', 'opacity'].every((k) => Number.isFinite(l[k])))
      .slice(0, 8)
      .map((l) => ({
        x: clampN(l.x, -200, 200),
        y: clampN(l.y, -200, 200),
        blur: clampN(l.blur, 0, 300),
        spread: clampN(l.spread, -100, 100),
        color: l.color,
        opacity: clampN(l.opacity, 0, 100),
        inset: l.inset === true,
      }))
    return { ...safeColors(s, 'shadow', ['surface', 'backdrop']), layers }
  },
  radius: (s) => safeColors(s, 'radius', ['color']),
  surface: (s) => safeColors(s, 'surface', ['tint', 'base', 'fill', 'ink']),
  button: (s) => safeColors(s, 'button', ['bg', 'fg', 'borderColor']),
  clamp: (s) => ({ ...s, property: /^[a-z-]{1,40}$/.test(String(s.property)) ? s.property : DEFAULTS.clamp.property }),
  regex: (s) => ({ ...s, flags: [...new Set(String(s.flags).replace(/[^gimsuy]/g, ''))].join('') }),
  svgpng: (s) => safeColors(s, 'svgpng', ['background']),
  favicon: (s) => safeColors(s, 'favicon', ['fg', 'bg']),
  appicon: (s) => safeColors(s, 'appicon', ['fg', 'bg']),
  placeholder: (s) => safeColors(s, 'placeholder', ['fg', 'bg']),
  gitignore: (s) => ({ ...s, templates: Array.isArray(s.templates) ? s.templates.filter((t) => typeof t === 'string') : [] }),
}

export function encodePermalink(link: Permalink): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(link))
}

/** Returns null when the hash is empty or unreadable. */
export function decodePermalink(hash: string): Permalink | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw) return null

  let parsed: unknown
  try {
    const json = LZString.decompressFromEncodedURIComponent(raw)
    if (!json) return null
    parsed = JSON.parse(json)
  } catch {
    return null
  }

  if (!parsed || typeof parsed !== 'object') return null
  const { tool, state } = parsed as { tool?: unknown; state?: unknown }
  if (!isToolId(tool)) return null

  return { tool, state: normalizeState(tool, state) } as Permalink
}

/**
 * Upgrade a raw state object to the current schema and fill missing fields
 * from defaults. Fields with the wrong primitive type are replaced by the default.
 */
export function normalizeState<T extends ToolId>(tool: T, input: unknown): ToolStateMap[T] {
  if (!input || typeof input !== 'object') return defaultState(tool)

  let state = input as RawState
  let version = typeof state.schemaVersion === 'number' ? state.schemaVersion : 1

  while (version < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[tool][version]
    if (!step) return defaultState(tool)
    state = step(state)
    version = state.schemaVersion as number
  }
  if (version > CURRENT_SCHEMA_VERSION) return defaultState(tool)

  const defaults = DEFAULTS[tool] as unknown as RawState
  const enums = ENUM_FIELDS[tool] as Record<string, readonly string[] | undefined>
  const out: RawState = {}
  for (const key of Object.keys(defaults)) {
    const value = state[key]
    const allowed = enums[key]
    const valid =
      typeof value === typeof defaults[key] && (!allowed || allowed.includes(value as string))
    out[key] = valid ? value : defaults[key]
    const range = (NUMBER_RANGES[tool] as Record<string, [number, number] | undefined>)[key]
    if (range && typeof out[key] === 'number') {
      const n = out[key] as number
      out[key] = Number.isFinite(n) ? Math.min(range[1], Math.max(range[0], n)) : defaults[key]
    }
  }
  out.schemaVersion = CURRENT_SCHEMA_VERSION
  const clean = ARRAYS[tool] as ((s: RawState) => RawState) | undefined
  return (clean ? clean(out) : out) as unknown as ToolStateMap[T]
}

/** Browser helpers. Kept thin so the pure functions above stay Node-friendly. */
export function readPermalinkFromLocation(): Permalink | null {
  return decodePermalink(globalThis.location?.hash ?? '')
}

export function writePermalinkToLocation(link: Permalink): void {
  const hash = '#' + encodePermalink(link)
  if (globalThis.location.hash !== hash) {
    history.replaceState(null, '', hash)
  }
}

export function permalinkUrl(link: Permalink): string {
  const { origin, pathname, search } = globalThis.location
  return `${origin}${pathname}${search}#${encodePermalink(link)}`
}
