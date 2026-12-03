// JSON formatting, minifying and inspection. Pure functions, no DOM.

import { validateJson, type JsonError } from '../diff.ts'

export type { JsonError }

export type JsonIndent = '2' | '4' | 'tab'

export interface JsonResult {
  output: string
  error?: JsonError
  /** Parsed value, for the tree view. */
  value?: unknown
}

const INDENT: Record<JsonIndent, string | number> = { '2': 2, '4': 4, tab: '\t' }

/** Recursively sort object keys (arrays keep their order). */
export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as object)
        .sort()
        .map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]),
    )
  }
  return value
}

export function formatJsonText(input: string, indent: JsonIndent = '2', sort = false): JsonResult {
  const parsed = validateJson(input)
  if (!parsed.ok) return { output: '', error: parsed.error }
  const value = sort ? sortKeys(parsed.value) : parsed.value
  return { output: JSON.stringify(value, null, INDENT[indent]), value }
}

export function minifyJsonText(input: string, sort = false): JsonResult {
  const parsed = validateJson(input)
  if (!parsed.ok) return { output: '', error: parsed.error }
  const value = sort ? sortKeys(parsed.value) : parsed.value
  return { output: JSON.stringify(value), value }
}

export interface JsonStats {
  objects: number
  arrays: number
  keys: number
  depth: number
}

/** Counts for the viewer: objects, arrays, keys and maximum nesting depth. */
export function jsonStats(value: unknown): JsonStats {
  const stats: JsonStats = { objects: 0, arrays: 0, keys: 0, depth: 0 }
  const walk = (v: unknown, d: number) => {
    stats.depth = Math.max(stats.depth, d)
    if (Array.isArray(v)) {
      stats.arrays++
      v.forEach((x) => walk(x, d + 1))
    } else if (v && typeof v === 'object') {
      stats.objects++
      for (const [, x] of Object.entries(v)) {
        stats.keys++
        walk(x, d + 1)
      }
    }
  }
  walk(value, 0)
  return stats
}
