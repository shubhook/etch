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
  CODE_LANGS,
  CODE_THEMES,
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
}

/** Fields restricted to a fixed set of values. Anything else falls back to the default. */
const ENUM_FIELDS: { [K in ToolId]: Partial<Record<keyof ToolStateMap[K], readonly string[]>> } = {
  code: { lang: CODE_LANGS, theme: CODE_THEMES },
  diff: { mode: ['text', 'json'] },
  badge: { style: BADGE_STYLES },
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
