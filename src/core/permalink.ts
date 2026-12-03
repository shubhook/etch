// URL hash <-> {tool, state}. JSON -> lz-string -> location.hash.
//
// Every per-tool state carries `schemaVersion`. When a state shape changes,
// bump the version in types.ts and add a step to MIGRATIONS so old links keep
// working. Unknown or unmigratable versions fall back to defaults.

// lz-string is CommonJS; the default import works in both Vite and Node ESM.
import LZString from 'lz-string'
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
  isToolId,
  type Permalink,
  type ToolId,
  type ToolStateMap,
} from './types.ts'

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
}

/** Fields restricted to a fixed set of values. Anything else falls back to the default. */
const ENUM_FIELDS: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], readonly string[]>> } = {
  code: { lang: CODE_LANGS, theme: CODE_THEMES, aspect: CODE_ASPECTS },
  diff: { mode: ['text', 'json'] },
  badge: { style: BADGE_STYLES },
  shot: { aspect: CODE_ASPECTS, chrome: SHOT_CHROMES, tilt: SHOT_TILTS, border: SHOT_BORDERS },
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
  return out as unknown as ToolStateMap[T]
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
