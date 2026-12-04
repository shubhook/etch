// Turn a pasted list of values into a SQL IN (...) clause.

import type { InQuote } from '../types.ts'

export interface InClauseOptions {
  column: string
  quote: InQuote
  /** NOT IN instead of IN. */
  negate: boolean
  dedupe: boolean
  /** Values per IN list; longer lists are split and joined with OR (or AND for NOT IN). 0 = no limit. */
  chunk: number
  /** One value per line in the output list. */
  multiline: boolean
}

/**
 * Values separated by newlines, commas, semicolons or tabs. A value wrapped in
 * single or double quotes may contain separators; the quotes are removed.
 */
export function splitValues(input: string): string[] {
  const out: string[] = []
  let cur = ''
  let quote: string | null = null
  let wasQuoted = false
  const push = () => {
    const v = wasQuoted ? cur : cur.trim()
    if (v !== '' || wasQuoted) out.push(v)
    cur = ''
    wasQuoted = false
  }
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (quote) {
      // A doubled quote inside a quoted value is a literal quote ('O''Brien').
      if (c === quote && input[i + 1] === quote) {
        cur += c
        i++
      } else if (c === quote) quote = null
      else cur += c
    } else if ((c === "'" || c === '"') && !cur.trim()) {
      quote = c
      cur = ''
      wasQuoted = true
    } else if (/[\n\r,;\t]/.test(c)) push()
    else if (!wasQuoted) cur += c
  }
  push()
  return out
}

const isNumber = (v: string) => /^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)

export function buildInClause(input: string, o: InClauseOptions): { sql: string; count: number; duplicates: number } {
  const all = splitValues(input)
  const values = o.dedupe ? [...new Set(all)] : all
  if (!values.length) return { sql: '', count: 0, duplicates: 0 }
  const quoteAll = o.quote === 'always' || (o.quote === 'auto' && !values.every(isNumber))
  const lit = (v: string) => (quoteAll && o.quote !== 'never' ? `'${v.replace(/'/g, "''")}'` : v)
  const size = o.chunk > 0 ? o.chunk : values.length
  const op = o.negate ? 'NOT IN' : 'IN'
  const column = o.column.trim()
  const lists: string[] = []
  for (let i = 0; i < values.length; i += size) {
    const items = values.slice(i, i + size).map(lit)
    const body = o.multiline ? `(\n  ${items.join(',\n  ')}\n)` : `(${items.join(', ')})`
    lists.push(column ? `${column} ${op} ${body}` : body)
  }
  const joined = lists.length > 1 ? `(${lists.join(o.negate ? '\n  AND ' : '\n  OR ')})` : lists[0]
  return { sql: joined, count: values.length, duplicates: all.length - new Set(all).size }
}
