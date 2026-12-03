// SQL formatter and minifier without a parser. A tokenizer keeps strings,
// quoted identifiers and comments intact; the formatter breaks lines before
// major clauses and indents select lists and conditions.

type TokType = 'word' | 'string' | 'comment' | 'punct' | 'space'
interface Tok {
  type: TokType
  text: string
}

export function tokenizeSql(src: string): Tok[] {
  const out: Tok[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    const rest = src.slice(i)
    let m: RegExpExecArray | null
    if (rest.startsWith('--')) {
      const end = src.indexOf('\n', i)
      const stop = end < 0 ? src.length : end
      out.push({ type: 'comment', text: src.slice(i, stop) })
      i = stop
    } else if (rest.startsWith('/*')) {
      const end = src.indexOf('*/', i + 2)
      const stop = end < 0 ? src.length : end + 2
      out.push({ type: 'comment', text: src.slice(i, stop) })
      i = stop
    } else if (c === "'" || c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c
      let j = i + 1
      while (j < src.length) {
        if (src[j] === close) {
          if (src[j + 1] === close && close !== ']') j += 2
          else break
        } else j++
      }
      out.push({ type: 'string', text: src.slice(i, j + 1) })
      i = j + 1
    } else if ((m = /^\s+/.exec(rest))) {
      out.push({ type: 'space', text: m[0] })
      i += m[0].length
    } else if ((m = /^[\w$@#.]+/.exec(rest))) {
      out.push({ type: 'word', text: m[0] })
      i += m[0].length
    } else if ((m = /^(<>|<=|>=|!=|::|\|\||[(),;*=<>+\-/%])/.exec(rest))) {
      out.push({ type: 'punct', text: m[0] })
      i += m[0].length
    } else {
      out.push({ type: 'punct', text: c })
      i++
    }
  }
  return out
}

/** Clauses that start a new line at the statement's indent. */
const CLAUSES = [
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'UNION ALL', 'UNION',
  'INTERSECT', 'EXCEPT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'RETURNING', 'WITH',
  'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN',
  'FULL JOIN', 'CROSS JOIN', 'JOIN', 'ON DUPLICATE KEY UPDATE',
]
const KEYWORDS = new Set(
  (
    'select from where group by order having limit offset union all intersect except insert into values update set ' +
    'delete returning with left right full outer inner cross join on and or not in is null like ilike between as ' +
    'distinct case when then else end asc desc exists create table alter drop index primary key foreign references ' +
    'default unique check constraint view if replace true false count sum avg min max coalesce over partition'
  ).split(' '),
)

export interface SqlFormatOptions {
  indent?: string
  /** Upper-case keywords (SELECT) or leave them as written. */
  uppercase?: boolean
}

export function formatSql(src: string, { indent = '  ', uppercase = true }: SqlFormatOptions = {}): string {
  const toks = tokenizeSql(src).filter((t) => t.type !== 'space')
  const word = (t?: Tok) => (t?.type === 'word' ? t.text.toUpperCase() : '')
  let out = ''
  let depth = 0
  // Paren depth where a subquery started, so its clauses indent under it.
  const subqueries: number[] = []
  let paren = 0
  let inSelectList = false
  const nl = (extra = 0) => '\n' + indent.repeat(depth + extra)

  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    // Multi-word clause match (GROUP BY, LEFT OUTER JOIN...).
    let clause = ''
    for (const c of CLAUSES) {
      const parts = c.split(' ')
      if (parts.every((p, k) => word(toks[i + k]) === p)) {
        clause = c
        break
      }
    }
    if (clause) {
      const n = clause.split(' ').length
      const text = uppercase ? clause : toks.slice(i, i + n).map((x) => x.text).join(' ')
      out = out.trimEnd()
      if (out && !out.endsWith('(')) out += nl()
      else if (out.endsWith('(')) out += nl()
      out += text
      inSelectList = clause === 'SELECT'
      i += n - 1
      // Clauses whose arguments go on the next line, indented.
      if (['SELECT', 'SET', 'VALUES', 'WHERE', 'HAVING', 'GROUP BY', 'ORDER BY'].includes(clause)) out += nl(1)
      else out += ' '
      continue
    }
    const W = word(t)
    if (W === 'AND' || W === 'OR') {
      out = out.trimEnd() + nl(1) + (uppercase ? W : t.text) + ' '
      continue
    }
    if (t.type === 'punct') {
      if (t.text === ',') {
        out = out.trimEnd() + ','
        out += inSelectList || paren === 0 ? nl(1) : ' '
        continue
      }
      if (t.text === '(') {
        paren++
        const nextIsSelect = word(toks[i + 1]) === 'SELECT' || word(toks[i + 1]) === 'WITH'
        out += '('
        if (nextIsSelect) {
          subqueries.push(paren)
          depth++
        }
        continue
      }
      if (t.text === ')') {
        if (subqueries[subqueries.length - 1] === paren) {
          subqueries.pop()
          depth--
          out = out.trimEnd() + nl()
        } else out = out.trimEnd()
        paren--
        out += ') '
        continue
      }
      if (t.text === ';') {
        out = out.trimEnd() + ';\n\n'
        depth = 0
        inSelectList = false
        continue
      }
      if (t.text === '.' || t.text === '::') {
        out = out.trimEnd() + t.text
        continue
      }
      out += t.text + ' '
      continue
    }
    if (t.type === 'comment') {
      out = out.trimEnd() + (t.text.startsWith('--') ? ' ' + t.text + nl() : ' ' + t.text + ' ')
      continue
    }
    const text = t.type === 'word' && uppercase && KEYWORDS.has(t.text.toLowerCase()) ? t.text.toUpperCase() : t.text
    // Function call: no space before "(".
    out += text + (toks[i + 1]?.text === '(' && t.type === 'word' && !KEYWORDS.has(t.text.toLowerCase()) ? '' : ' ')
    if (t.type === 'word' && toks[i + 1]?.text === '(' && KEYWORDS.has(t.text.toLowerCase()) && ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE'].includes(t.text.toUpperCase())) {
      out = out.trimEnd()
    }
  }
  return out
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\(\s+\)/g, '()')
    .replace(/(\S) {2,}/g, '$1 ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function minifySql(src: string, keepComments = false): string {
  let out = ''
  for (const t of tokenizeSql(src)) {
    if (t.type === 'comment') {
      if (keepComments) out += t.text.startsWith('--') ? `/*${t.text.slice(2)} */` : t.text
      continue
    }
    if (t.type === 'space') {
      if (out && !/[(),;=<>+\-*/% ]$/.test(out)) out += ' '
      continue
    }
    if (t.type === 'punct' && /^[(),;=<>+\-*/%]|^(<>|<=|>=|!=|::|\|\|)$/.test(t.text)) out = out.trimEnd()
    out += t.text
  }
  return out.trim()
}
