// CSS formatter and minifier. Walks the source once, respecting strings and
// comments, and re-lays out braces, semicolons and selectors.

interface Chunk {
  type: 'code' | 'string' | 'comment'
  text: string
}

function chunks(src: string): Chunk[] {
  const out: Chunk[] = []
  let i = 0
  let code = ''
  const pushCode = () => {
    if (code) out.push({ type: 'code', text: code })
    code = ''
  }
  while (i < src.length) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '*') {
      pushCode()
      const end = src.indexOf('*/', i + 2)
      const stop = end < 0 ? src.length : end + 2
      out.push({ type: 'comment', text: src.slice(i, stop) })
      i = stop
    } else if (c === '"' || c === "'") {
      pushCode()
      let j = i + 1
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1
      out.push({ type: 'string', text: src.slice(i, j + 1) })
      i = j + 1
    } else {
      code += c
      i++
    }
  }
  pushCode()
  return out
}

/** Characters whose surrounding whitespace never matters. */
const TIGHT = new Set(['{', '}', ':', ';', ','])
/** Combinators: tight in selectors, but `+` must keep its spaces inside calc(). */
const COMBINATORS = new Set(['>', '~', '+'])

export function minifyCss(src: string, keepComments = false): string {
  let out = ''
  let paren = 0
  for (const ch of chunks(src)) {
    if (ch.type === 'comment') {
      if (keepComments || ch.text.startsWith('/*!')) out += ch.text
      continue
    }
    if (ch.type === 'string') {
      out += ch.text
      continue
    }
    const text = ch.text.replace(/\s+/g, ' ')
    for (let k = 0; k < text.length; k++) {
      const c = text[k]
      if (c === '(') paren++
      if (c === ')') paren = Math.max(0, paren - 1)
      if (c !== ' ') {
        out += c
        continue
      }
      const prev = out[out.length - 1] ?? ''
      const next = text[k + 1] ?? ''
      const droppable = (x: string) => TIGHT.has(x) || (paren === 0 && COMBINATORS.has(x))
      if (!prev || droppable(prev) || droppable(next) || next === '') continue
      out += ' '
    }
  }
  return (
    out
      .replace(/;}/g, '}')
      // Media/supports conditions need their space back: "and (", "or (", "not (" (but not ":not(").
      .replace(/(?<![:\w-])(and|or|not)\(/g, '$1 (')
      .trim()
  )
}

/**
 * Pretty-print CSS: one declaration per line, "prop: value", one selector per
 * line in selector lists, a blank line between rules, nested blocks indented.
 */
export function formatCss(src: string, indent = '  '): string {
  const s = minifyCss(src, true)
  // 1 = inside a string, 2 = inside a comment: neither is reformatted.
  const mask = new Uint8Array(s.length)
  let pos = 0
  for (const ch of chunks(s)) {
    if (ch.type !== 'code') mask.fill(ch.type === 'string' ? 1 : 2, pos, pos + ch.text.length)
    pos += ch.text.length
  }
  const nextDelimiter = (from: number) => {
    let p = 0
    for (let j = from; j < s.length; j++) {
      if (mask[j]) continue
      if (s[j] === '(') p++
      else if (s[j] === ')') p--
      else if (p <= 0 && (s[j] === '{' || s[j] === ';' || s[j] === '}')) return s[j]
    }
    return ''
  }

  let out = ''
  let depth = 0
  let paren = 0
  const nl = () => '\n' + indent.repeat(depth)
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (mask[i]) {
      if (mask[i] === 2 && !mask[i - 1] && out.trim()) out = out.trimEnd() + nl()
      out += c
      if (mask[i] === 2 && mask[i + 1] !== 2) out += nl()
      continue
    }
    if (c === '(') paren++
    if (c === ')') paren--
    if (c === '{') {
      out = out.trimEnd() + ' {'
      depth++
      out += nl()
    } else if (c === '}') {
      depth = Math.max(0, depth - 1)
      out = out.trimEnd()
      if (!/[;{}]$/.test(out) && !out.endsWith('*/')) out += ';'
      out += nl() + '}\n' + nl()
    } else if (c === ';' && paren === 0) {
      out += ';' + nl()
    } else if (c === ':' && paren === 0 && depth > 0 && nextDelimiter(i + 1) !== '{') {
      out += ': '
    } else if (c === ',' && paren === 0 && nextDelimiter(i + 1) === '{') {
      out += ',' + nl()
    } else if (c === ',') {
      out += ', '
    } else out += c
  }
  return out
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n\s*\n(\s*\})/g, '\n$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
