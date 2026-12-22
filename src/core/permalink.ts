// URL hash <-> {tool, state}. JSON -> lz-string -> location.hash.
//
// Every per-tool state carries `schemaVersion`. When a state shape changes,
// bump the version in types.ts and add a step to MIGRATIONS so old links keep
// working. Unknown or unmigratable versions fall back to defaults.

// lz-string is CommonJS; the default import works in both Vite and Node ESM.
import LZString from 'lz-string'
import { isSafeColor } from './color/color.ts'
import type { ShadowLayer } from './css/generators.ts'
import { DEFAULTS, defaultState } from './defaults.ts'
import {
  CSV_DELIMITER_IDS,
  CSV_MODES,
  IMAGE_FORMATS,
  MARKDOWN_VIEWS,
  QR_LEVELS,
  BADGE_STYLES,
  CODE_ASPECTS,
  CODE_LANGS,
  CODE_THEMES,
  CODEC_IDS,
  DIGEST_ENCODINGS,
  HASH_SOURCES,
  ID_KINDS,
  AUTH_TYPES,
  BODY_TYPES,
  CODE_TARGETS,
  CREDENTIALS,
  HTTP_METHODS,
  GRADIENT_KIND_IDS,
  HARMONY_IDS,
  IMAGE_COLOR_MODES,
  INTERPOLATION_IDS,
  PALETTE_FORMAT_IDS,
  RADIAL_SHAPES,
  VISION_IDS,
  SHADOW_MODES,
  DIRECTIONS,
  FORMAT_MODES,
  INDENTS,
  JSON_MODES,
  SHOT_BORDERS,
  SHOT_CHROMES,
  SHOT_TILTS,
  ESCAPE_TARGETS,
  REGEX_MODES,
  SCHEMA_DRAFTS,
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
  SVG_BACKDROPS,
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
  image: {},
  qr: {},
  markdown: {},
  csv: {},
  timestamp: {},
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
  hash: {},
  ids: {},
  jwt: {},
  curlconv: {},
  httpclient: {},
  color: {},
  contrast: {},
  palette: {},
  imagecolors: {},
  gradient: {},
  shadow: {},
  yaml: {},
  jsonschema: {},
  jsonts: {},
  regex: {},
  cron: {},
  url: {},
  svgo: {},
  svgpng: {},
  favicon: {},
  appicon: {},
}

/** Fields restricted to a fixed set of values. Anything else falls back to the default. */
const ENUM_FIELDS: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], readonly string[]>> } = {
  image: { format: IMAGE_FORMATS },
  qr: { level: QR_LEVELS },
  markdown: { view: MARKDOWN_VIEWS },
  csv: { mode: CSV_MODES, delimiter: CSV_DELIMITER_IDS },
  timestamp: {},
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
  hash: { source: HASH_SOURCES, encoding: DIGEST_ENCODINGS },
  ids: { kind: ID_KINDS },
  jwt: {},
  curlconv: { target: CODE_TARGETS },
  httpclient: { method: HTTP_METHODS, bodyType: BODY_TYPES, auth: AUTH_TYPES, credentials: CREDENTIALS },
  color: {},
  contrast: {},
  palette: { harmony: HARMONY_IDS, format: PALETTE_FORMAT_IDS },
  imagecolors: { mode: IMAGE_COLOR_MODES, vision: VISION_IDS, format: PALETTE_FORMAT_IDS },
  gradient: { kind: GRADIENT_KIND_IDS, shape: RADIAL_SHAPES, interpolation: INTERPOLATION_IDS },
  shadow: { mode: SHADOW_MODES },
  yaml: { mode: YAML_MODES, indent: YAML_INDENTS },
  jsonschema: { draft: SCHEMA_DRAFTS },
  jsonts: { style: TS_STYLES },
  regex: { mode: REGEX_MODES, escapeTarget: ESCAPE_TARGETS },
  cron: {},
  url: {},
  svgo: { backdrop: SVG_BACKDROPS },
  svgpng: {},
  favicon: { source: ICON_SOURCES, font: ICON_FONTS, shape: ICON_SHAPES },
  appicon: { source: ICON_SOURCES, font: ICON_FONTS, mask: APP_ICON_MASKS },
}

/** Numeric fields are clamped to these ranges; non-finite numbers fall back to the default. */
const NUMBER_RANGES: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], [number, number]>> } = {
  image: { quality: [1, 100], width: [0, 16384] },
  qr: { margin: [0, 16], size: [64, 4096] },
  markdown: {},
  csv: {},
  timestamp: {},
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
  hash: {},
  ids: { count: [1, 500], nanoSize: [2, 128], length: [4, 256] },
  jwt: {},
  curlconv: {},
  httpclient: { timeout: [0, 600] },
  color: {},
  contrast: {},
  palette: {},
  imagecolors: { count: [2, 12] },
  gradient: { angle: [0, 360], centerX: [0, 100], centerY: [0, 100], seed: [0, 2 ** 31], width: [16, 4096], height: [16, 4096] },
  shadow: { radius: [0, 200] },
  yaml: {},
  jsonschema: {},
  jsonts: {},
  regex: {},
  cron: { count: [1, 50] },
  url: {},
  svgo: { precision: [0, 8] },
  svgpng: { width: [1, 8192] },
  favicon: { weight: [100, 900], textSize: [10, 120], padding: [0, 40] },
  appicon: { weight: [100, 900], textSize: [10, 120], padding: [0, 40] },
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
  gradient: (s) => {
    const stops = (Array.isArray(s.stops) ? s.stops : [])
      .filter((x): x is { color: string; pos: number } => !!x && typeof x === 'object' && typeof x.color === 'string' && isSafeColor(x.color) && typeof x.pos === 'number' && Number.isFinite(x.pos))
      .slice(0, 12)
      .map((x) => ({ color: x.color, pos: Math.min(100, Math.max(0, x.pos)) }))
    return { ...s, stops: stops.length >= 2 ? stops : DEFAULTS.gradient.stops }
  },
  qr: (s) => safeColors(s, 'qr', ['fg', 'bg']),
  // Colors land in style attributes: anything but a plain color falls back.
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
  regex: (s) => ({ ...s, flags: [...new Set(String(s.flags).replace(/[^gimsuy]/g, ''))].join('') }),
  svgpng: (s) => safeColors(s, 'svgpng', ['background']),
  favicon: (s) => safeColors(s, 'favicon', ['fg', 'bg']),
  appicon: (s) => safeColors(s, 'appicon', ['fg', 'bg']),
}

export function encodePermalink(link: Permalink): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(link))
}

/** Removed tools whose links another tool can still open. */
const MOVED: Record<string, (state: unknown) => { tool: ToolId; state: unknown }> = {
  curlgen: (state) => ({ tool: 'httpclient', state }),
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
  const link = parsed as { tool?: unknown; state?: unknown }
  const { tool, state } = MOVED[link.tool as string]?.(link.state) ?? link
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
    history.replaceState(history.state, '', hash)
  }
}

export function permalinkUrl(link: Permalink): string {
  const { origin, pathname, search } = globalThis.location
  return `${origin}${pathname}${search}#${encodePermalink(link)}`
}
