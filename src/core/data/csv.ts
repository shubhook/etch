// A small RFC 4180 CSV reader: quoted fields, doubled quotes, newlines inside
// quotes, CRLF or LF. The delimiter is detected from the header line.

export const CSV_DELIMITERS = [',', ';', '\t', '|'] as const

/** The delimiter that appears most often in the first line, outside quotes. */
export function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '')
  let best = ','
  let count = 0
  for (const d of CSV_DELIMITERS) {
    const n = first.split(d).length - 1
    if (n > count) [best, count] = [d, n]
  }
  return best
}

export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i += 2
        continue
      }
      if (c === '"') quoted = false
      else field += c
      i++
      continue
    }
    if (c === '"' && field === '') quoted = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      if (c === '\r' && text[i + 1] === '\n') i++
    } else field += c
    i++
  }
  if (quoted) throw new Error('Unclosed quote at the end of the input')
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  // Blank lines carry no data.
  return rows.filter((r) => r.length > 1 || r[0] !== '')
}

/** Rows as CSV. Fields with the delimiter, a quote or a line break are quoted. */
export function toCsv(rows: unknown[][], delimiter = ','): string {
  const field = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    return s.includes(delimiter) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return rows.map((r) => r.map(field).join(delimiter)).join('\n')
}
