// Text and JSON diffing built on the `diff` package. Pure functions only.

import { diffJson, diffLines, type Change } from 'diff'
import type { DiffMode } from './types.ts'

export type DiffRowType = 'added' | 'removed' | 'unchanged'

export interface DiffRow {
  type: DiffRowType
  text: string
  /** 1-based line number on the left side, absent for added rows. */
  leftLine?: number
  /** 1-based line number on the right side, absent for removed rows. */
  rightLine?: number
}

export interface DiffStats {
  added: number
  removed: number
  unchanged: number
}

export interface JsonError {
  message: string
  line?: number
  column?: number
}

export interface DiffResult {
  rows: DiffRow[]
  stats: DiffStats
  /** The mode that actually ran. JSON mode falls back to text when parsing fails. */
  effectiveMode: DiffMode
  leftError?: JsonError
  rightError?: JsonError
  identical: boolean
}

export type JsonValidation = { ok: true; value: unknown } | { ok: false; error: JsonError }

export function validateJson(input: string): JsonValidation {
  if (!input.trim()) return { ok: false, error: { message: 'Empty input' } }
  try {
    return { ok: true, value: JSON.parse(input) }
  } catch (err) {
    return { ok: false, error: describeJsonError(err, input) }
  }
}

/** Pretty-print JSON. Throws nothing: returns the input unchanged plus an error when invalid. */
export function formatJson(
  input: string,
  indent: number | string = 2,
): { output: string; error?: JsonError } {
  const result = validateJson(input)
  if (!result.ok) return { output: input, error: result.error }
  return { output: JSON.stringify(result.value, null, indent) + '\n' }
}

export function computeDiff(left: string, right: string, mode: DiffMode): DiffResult {
  const a = normalizeText(left)
  const b = normalizeText(right)

  let changes: Change[]
  let effectiveMode: DiffMode = 'text'
  let leftError: JsonError | undefined
  let rightError: JsonError | undefined

  if (mode === 'json') {
    const l = validateJson(left)
    const r = validateJson(right)
    if (l.ok && r.ok) {
      // diffJson takes parsed values; it serializes with sorted keys so key order is ignored.
      changes = diffJson(l.value as object, r.value as object)
      effectiveMode = 'json'
    } else {
      if (!l.ok) leftError = l.error
      if (!r.ok) rightError = r.error
      changes = diffLines(a, b)
    }
  } else {
    changes = diffLines(a, b)
  }

  const rows = changesToRows(changes)
  const stats = { added: 0, removed: 0, unchanged: 0 }
  for (const row of rows) stats[row.type]++

  return {
    rows,
    stats,
    effectiveMode,
    leftError,
    rightError,
    identical: stats.added === 0 && stats.removed === 0,
  }
}

function normalizeText(text: string): string {
  const unix = text.replace(/\r\n?/g, '\n')
  return unix === '' || unix.endsWith('\n') ? unix : unix + '\n'
}

function changesToRows(changes: Change[]): DiffRow[] {
  const rows: DiffRow[] = []
  let leftLine = 1
  let rightLine = 1

  for (const change of changes) {
    const lines = change.value.split('\n')
    if (lines[lines.length - 1] === '') lines.pop()

    for (const text of lines) {
      if (change.added) {
        rows.push({ type: 'added', text, rightLine: rightLine++ })
      } else if (change.removed) {
        rows.push({ type: 'removed', text, leftLine: leftLine++ })
      } else {
        rows.push({ type: 'unchanged', text, leftLine: leftLine++, rightLine: rightLine++ })
      }
    }
  }
  return rows
}

const PREFIX: Record<DiffRowType, string> = { added: '+', removed: '-', unchanged: ' ' }

/** Unified-style plain text: "+ line", "- line", "  line". */
export function diffToText(rows: DiffRow[]): string {
  return rows.map((row) => `${PREFIX[row.type]} ${row.text}`).join('\n') + '\n'
}

/** Self-contained HTML with inline styles, for pasting into docs or email. */
export function diffToHtml(rows: DiffRow[]): string {
  const styles: Record<DiffRowType, string> = {
    added: 'background:#e6ffec;color:#1a7f37',
    removed: 'background:#ffebe9;color:#cf222e',
    unchanged: 'color:#57606a',
  }
  const body = rows
    .map(
      (row) =>
        `<div style="${styles[row.type]};white-space:pre">${escapeHtml(`${PREFIX[row.type]} ${row.text}`)}</div>`,
    )
    .join('')
  return `<pre style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;line-height:1.5;margin:0">${body}</pre>`
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Engines report JSON errors differently. V8 says "... at position 42" or
 * "... (line 3 column 5)"; Firefox says "at line 3 column 5". Pull out whatever exists.
 */
function describeJsonError(err: unknown, input: string): JsonError {
  const message = err instanceof Error ? err.message : String(err)

  const lineCol = /line (\d+) column (\d+)/i.exec(message)
  if (lineCol) {
    return { message: cleanMessage(message), line: Number(lineCol[1]), column: Number(lineCol[2]) }
  }

  const pos = /position (\d+)/i.exec(message)
  if (pos) {
    const offset = Number(pos[1])
    const before = input.slice(0, offset).split('\n')
    return {
      message: cleanMessage(message),
      line: before.length,
      column: before[before.length - 1].length + 1,
    }
  }

  return { message: cleanMessage(message) }
}

function cleanMessage(message: string): string {
  return message
    .replace(/^JSON\.parse: /, '')
    .replace(/ in JSON at position \d+.*$/, '')
    .replace(/ at line \d+ column \d+ of the JSON data$/, '')
    .replace(/ \(line \d+ column \d+\)$/, '')
    .replace(/, "[\s\S]*" is not valid JSON$/, '')
}
