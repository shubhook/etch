import { validateJson } from '../diff.ts'
import { detectDelimiter, parseCsv } from './csv.ts'

export type Cell = string | number | boolean | null | object

export interface Table {
  columns: string[]
  rows: Cell[][]
}

/** An array of objects (or one object). Columns are every key seen, in first-seen order. */
export function jsonToCsv(input: string): Table {
  const parsed = validateJson(input)
  if (!parsed.ok) {
    const e = parsed.error
    throw new Error(e.line !== undefined ? `Line ${e.line}, column ${e.column}: ${e.message}` : e.message)
  }
  const list = Array.isArray(parsed.value) ? parsed.value : [parsed.value]
  if (!list.every((r) => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('Expected an object or an array of objects')
  const columns: string[] = []
  for (const r of list) for (const k of Object.keys(r)) if (!columns.includes(k)) columns.push(k)
  return {
    columns,
    rows: list.map((r: Record<string, Cell>) => columns.map((c) => (Object.hasOwn(r, c) ? (r[c] ?? null) : null))),
  }
}

/**
 * CSV with a header row. With `detectTypes`, numbers, true/false and empty
 * cells become numbers, booleans and NULL; otherwise every cell is a string.
 */
function tableFromCsv(input: string, detectTypes: boolean, delimiter: string): Table {
  const [header, ...body] = parseCsv(input, delimiter)
  if (!header) throw new Error('Empty input')
  const columns = header.map((h, i) => h.trim() || `column_${i + 1}`)
  const typed = (v: string): Cell => {
    if (!detectTypes) return v
    const t = v.trim()
    if (t === '' || /^null$/i.test(t)) return null
    if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true'
    // Leading zeros ("007", ZIP codes) stay text.
    if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(t) && Number.isFinite(Number(t)) && String(Number(t)) === t) return Number(t)
    return v
  }
  return { columns, rows: body.map((r) => columns.map((_, i) => typed(r[i] ?? ''))) }
}

/** One object per CSV row, keyed by the header row. */
export function csvToJson(input: string, delimiter = detectDelimiter(input), detectTypes = true): { columns: string[]; records: Record<string, Cell>[] } {
  const { columns, rows } = tableFromCsv(input, detectTypes, delimiter)
  const repeated = columns.find((c, i) => columns.indexOf(c) !== i)
  if (repeated !== undefined) throw new Error(`Two columns are named "${repeated}". Rename one so no data is lost.`)
  return { columns, records: rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]]))) }
}
