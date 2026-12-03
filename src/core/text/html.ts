// HTML formatter and minifier without a parser dependency. A small tokenizer
// splits the source into tags, text, comments and raw blocks (<pre>, <script>,
// <style>, <textarea>), then re-indents by nesting depth.

const VOID = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
])
/** Elements whose content the tokenizer keeps as one raw block. */
const RAW = new Set(['pre', 'script', 'style', 'textarea'])
/** Raw elements where whitespace is content: kept byte for byte, close tag on the same line. */
const VERBATIM = new Set(['pre', 'textarea'])
/** Inline elements stay on the line with their surrounding text. */
const INLINE = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp',
  'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var',
])

export type HtmlToken =
  | { type: 'open'; name: string; raw: string; selfClosing: boolean }
  | { type: 'close'; name: string; raw: string }
  | { type: 'text'; raw: string }
  | { type: 'comment'; raw: string }
  | { type: 'doctype'; raw: string }
  | { type: 'rawtext'; raw: string }

export function tokenizeHtml(src: string): HtmlToken[] {
  const tokens: HtmlToken[] = []
  let i = 0
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4)
      const stop = end < 0 ? src.length : end + 3
      tokens.push({ type: 'comment', raw: src.slice(i, stop) })
      i = stop
    } else if (/^<![a-z]/i.test(src.slice(i, i + 3))) {
      const end = src.indexOf('>', i)
      const stop = end < 0 ? src.length : end + 1
      tokens.push({ type: 'doctype', raw: src.slice(i, stop) })
      i = stop
    } else if (src[i] === '<' && /[a-z/]/i.test(src[i + 1] ?? '')) {
      // Find the tag end, skipping ">" inside quoted attribute values.
      let j = i + 1
      let quote: string | null = null
      while (j < src.length) {
        const c = src[j]
        if (quote) {
          if (c === quote) quote = null
        } else if (c === '"' || c === "'") quote = c
        else if (c === '>') break
        j++
      }
      const raw = src.slice(i, j + 1)
      const closing = raw[1] === '/'
      const name = (/^<\/?\s*([a-z][\w:-]*)/i.exec(raw)?.[1] ?? '').toLowerCase()
      i = j + 1
      if (closing) tokens.push({ type: 'close', name, raw })
      else {
        const selfClosing = /\/\s*>$/.test(raw) || VOID.has(name)
        tokens.push({ type: 'open', name, raw, selfClosing })
        if (RAW.has(name) && !selfClosing) {
          const end = src.toLowerCase().indexOf(`</${name}`, i)
          const stop = end < 0 ? src.length : end
          if (stop > i) tokens.push({ type: 'rawtext', raw: src.slice(i, stop) })
          i = stop
        }
      }
    } else {
      const next = src.indexOf('<', i + 1)
      const stop = next < 0 ? src.length : next
      tokens.push({ type: 'text', raw: src.slice(i, stop) })
      i = stop
    }
  }
  return tokens
}

/** Collapse runs of whitespace inside a tag to single spaces. */
function tidyTag(raw: string): string {
  let out = ''
  let quote: string | null = null
  for (const c of raw) {
    if (quote) {
      out += c
      if (c === quote) quote = null
    } else if (c === '"' || c === "'") {
      quote = c
      out += c
    } else if (/\s/.test(c)) {
      if (!out.endsWith(' ')) out += ' '
    } else out += c
  }
  return out.replace(/\s+(\/?>)$/, '$1')
}

export function formatHtml(src: string, indent = '  '): string {
  const lines: string[] = []
  let depth = 0
  let line = ''
  let verbatim = '' // name of the open <pre>/<textarea>, if any
  const flush = () => {
    if (line.trim()) lines.push(indent.repeat(depth) + line.trim())
    line = ''
  }
  for (const t of tokenizeHtml(src)) {
    if (t.type === 'text') {
      const text = t.raw.replace(/\s+/g, ' ')
      if (text.trim()) line += text
      else if (line) line += ' '
    } else if (t.type === 'rawtext' && verbatim) {
      lines[lines.length - 1] += t.raw
    } else if (t.type === 'rawtext') {
      flush()
      // Keep raw content as written, re-indented as a block.
      const body = t.raw.replace(/^\n+|\s+$/g, '')
      if (body) {
        const pad = Math.min(...body.split('\n').filter((l) => l.trim()).map((l) => /^\s*/.exec(l)![0].length))
        for (const l of body.split('\n')) lines.push(l.trim() ? indent.repeat(depth) + l.slice(pad) : '')
      }
    } else if ((t.type === 'open' || t.type === 'close') && INLINE.has(t.name)) {
      line += tidyTag(t.raw)
    } else if (t.type === 'open') {
      flush()
      lines.push(indent.repeat(depth) + tidyTag(t.raw))
      if (VERBATIM.has(t.name) && !t.selfClosing) verbatim = t.name
      else if (!t.selfClosing) depth++
    } else if (t.type === 'close' && verbatim === t.name) {
      lines[lines.length - 1] += t.raw.trim()
      verbatim = ''
    } else if (t.type === 'close') {
      flush()
      depth = Math.max(0, depth - 1)
      lines.push(indent.repeat(depth) + t.raw.trim())
    } else {
      flush()
      lines.push(indent.repeat(depth) + t.raw.trim())
    }
  }
  flush()
  // Collapse "<p>" + text + "</p>" onto one line when short.
  const out: string[] = []
  for (let k = 0; k < lines.length; k++) {
    const a = lines[k]
    const b = lines[k + 1]
    const c = lines[k + 2]
    if (b !== undefined && c !== undefined) {
      const open = /^(\s*)<([a-z][\w:-]*)[^>]*>$/i.exec(a)
      const close = c.trim() === `</${open?.[2]}>`
      if (open && close && !b.trim().startsWith('<') && a.trim().length + b.trim().length + c.trim().length <= 100) {
        out.push(a + b.trim() + c.trim())
        k += 2
        continue
      }
    }
    out.push(a)
  }
  return out.join('\n')
}

export function minifyHtml(src: string, keepComments = false): string {
  let out = ''
  for (const t of tokenizeHtml(src)) {
    if (t.type === 'comment') {
      if (keepComments) out += t.raw
    } else if (t.type === 'text') out += t.raw.replace(/\s+/g, ' ')
    else if (t.type === 'rawtext') out += t.raw
    else out += tidyTag(t.raw)
  }
  // Whitespace between two tags carries no meaning outside inline content.
  return out.replace(/>\s+</g, (m, offset: number, s: string) => {
    const after = /^<\/?([a-z][\w:-]*)/i.exec(s.slice(offset + m.length - 1))?.[1]?.toLowerCase() ?? ''
    return INLINE.has(after) ? '> <' : '><'
  }).trim()
}
