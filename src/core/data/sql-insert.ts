// INSERT statements (and an optional CREATE TABLE) from JSON or CSV rows.

import { validateJson } from '../diff.ts'
import type { SqlDialect } from '../types.ts'
import { parseCsv } from './csv.ts'

export type Cell = string | number | boolean | null | object

export interface Table {
  columns: string[]
  rows: Cell[][]
}

/** An array of objects (or one object). Columns are every key seen, in first-seen order. */
export function tableFromJson(input: string): Table {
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
    rows: list.map((r: Record<string, Cell>) => columns.map((c) => (c in r ? (r[c] ?? null) : null))),
  }
}

/**
 * CSV with a header row. With `detectTypes`, numbers, true/false and empty
 * cells become numbers, booleans and NULL; otherwise every cell is a string.
 */
export function tableFromCsv(input: string, detectTypes: boolean): Table {
  const [header, ...body] = parseCsv(input)
  if (!header) throw new Error('Empty input')
  const columns = header.map((h, i) => h.trim() || `column_${i + 1}`)
  const typed = (v: string): Cell => {
    if (!detectTypes) return v
    const t = v.trim()
    if (t === '' || /^null$/i.test(t)) return null
    if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true'
    // Leading zeros ("007", ZIP codes) stay text.
    if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(t) && Number.isFinite(Number(t))) return Number(t)
    return v
  }
  return { columns, rows: body.map((r) => columns.map((_, i) => typed(r[i] ?? ''))) }
}

const RESERVED = new Set(
  'all alter and as asc between by case check column constraint create cross default delete desc distinct drop else end exists false for foreign from full group having in index inner insert into is join key left like limit not null offset on or order outer primary references right select set table then to true union unique update user using values when where with'.split(
    ' ',
  ),
)

export function quoteIdent(name: string, dialect: SqlDialect): string {
  if (/^[a-z_][a-z0-9_]*$/.test(name) && !RESERVED.has(name)) return name
  if (dialect === 'mysql') return '`' + name.replace(/`/g, '``') + '`'
  if (dialect === 'sqlserver') return '[' + name.replace(/]/g, ']]') + ']'
  return '"' + name.replace(/"/g, '""') + '"'
}

/** A table name may be schema-qualified ("public.users"); each part is quoted on its own. */
function tableIdent(name: string, dialect: SqlDialect): string {
  return (name.trim() || 'items')
    .split('.')
    .map((p) => quoteIdent(p, dialect))
    .join('.')
}

export function sqlString(s: string, dialect: SqlDialect): string {
  let body = s.replace(/'/g, "''")
  // MySQL treats backslash as an escape character in string literals by default.
  if (dialect === 'mysql') body = body.replace(/\\/g, '\\\\')
  return `${dialect === 'sqlserver' && /[^ -~\t\n\r]/.test(s) ? 'N' : ''}'${body}'`
}

export function sqlLiteral(v: Cell, dialect: SqlDialect): string {
  if (v === null) return 'NULL'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
  if (typeof v === 'boolean') return dialect === 'sqlserver' || dialect === 'sqlite' ? (v ? '1' : '0') : v ? 'TRUE' : 'FALSE'
  if (typeof v === 'object') return sqlString(JSON.stringify(v), dialect)
  return sqlString(v, dialect)
}

function columnType(values: Cell[], dialect: SqlDialect): string {
  const present = values.filter((v) => v !== null)
  const T = {
    int: dialect === 'sqlite' ? 'INTEGER' : dialect === 'postgres' ? 'BIGINT' : 'BIGINT',
    num: dialect === 'sqlite' ? 'REAL' : dialect === 'postgres' ? 'DOUBLE PRECISION' : dialect === 'mysql' ? 'DOUBLE' : 'FLOAT',
    bool: dialect === 'sqlite' ? 'INTEGER' : dialect === 'sqlserver' ? 'BIT' : 'BOOLEAN',
    json: dialect === 'postgres' ? 'JSONB' : dialect === 'mysql' ? 'JSON' : dialect === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT',
    text: dialect === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT',
  }
  if (!present.length) return T.text
  if (present.every((v) => typeof v === 'number' && Number.isInteger(v))) return T.int
  if (present.every((v) => typeof v === 'number')) return T.num
  if (present.every((v) => typeof v === 'boolean')) return T.bool
  if (present.every((v) => typeof v === 'object')) return T.json
  return T.text
}

export interface InsertOptions {
  table: string
  dialect: SqlDialect
  /** Rows per INSERT. 1 writes one statement per row; 0 puts every row in one statement. */
  batch: number
  createTable: boolean
}

export function tableToInserts(t: Table, o: InsertOptions): string {
  if (!t.columns.length) throw new Error('No columns found')
  const table = tableIdent(o.table, o.dialect)
  const cols = t.columns.map((c) => quoteIdent(c, o.dialect)).join(', ')
  const out: string[] = []
  if (o.createTable) {
    const defs = t.columns.map((c, i) => `  ${quoteIdent(c, o.dialect)} ${columnType(t.rows.map((r) => r[i]), o.dialect)}`)
    out.push(`CREATE TABLE ${table} (\n${defs.join(',\n')}\n);`)
  }
  // SQL Server caps a VALUES list at 1000 rows.
  const size = o.batch > 0 ? o.batch : o.dialect === 'sqlserver' ? 1000 : Math.max(1, t.rows.length)
  for (let i = 0; i < t.rows.length; i += size) {
    const chunk = t.rows.slice(i, i + size).map((r) => `(${r.map((v) => sqlLiteral(v, o.dialect)).join(', ')})`)
    out.push(chunk.length === 1 ? `INSERT INTO ${table} (${cols}) VALUES ${chunk[0]};` : `INSERT INTO ${table} (${cols}) VALUES\n  ${chunk.join(',\n  ')};`)
  }
  return out.join('\n\n') + '\n'
}
