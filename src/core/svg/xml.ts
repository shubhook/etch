// A small XML parser for SVG markup. No DOM, so it runs the same in a browser
// and in Node. It builds an element tree and reports the first well-formedness
// error with its line and column. It does not resolve external entities.

export interface XmlElement {
  type: 'element'
  name: string
  attrs: Record<string, string>
  children: XmlNode[]
  /** Offset of the opening "<" in the source. */
  start: number
  /** Offset just past the closing tag (or the "/>"). */
  end: number
  /** Offset just past the opening tag's ">", where the content starts. */
  contentStart: number
  /** Offset of the closing tag's "<", where the content ends. Equals contentStart for "<x/>". */
  contentEnd: number
}

export interface XmlText {
  type: 'text'
  value: string
}

export interface XmlComment {
  type: 'comment'
  value: string
}

export type XmlNode = XmlElement | XmlText | XmlComment

export class XmlError extends Error {
  line: number
  column: number
  constructor(message: string, source: string, offset: number) {
    super(message)
    const before = source.slice(0, offset).split('\n')
    this.line = before.length
    this.column = before[before.length - 1].length + 1
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m
    }
    return ENTITIES[ref] ?? m
  })
}

const NAME = /[A-Za-z_:][\w:.-]*/y
const ATTR = /\s*([A-Za-z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/y

/** Parse markup into its top-level nodes. Throws XmlError on the first problem. */
export function parseXml(source: string): XmlNode[] {
  const root: XmlNode[] = []
  const stack: { el: XmlElement; nodes: XmlNode[] }[] = []
  const add = (node: XmlNode) => (stack.length ? stack[stack.length - 1].nodes : root).push(node)
  let i = 0

  while (i < source.length) {
    const lt = source.indexOf('<', i)
    const textEnd = lt === -1 ? source.length : lt
    if (textEnd > i) {
      const raw = source.slice(i, textEnd)
      if (stack.length) add({ type: 'text', value: decodeEntities(raw) })
      else if (raw.trim()) throw new XmlError('Text outside the root element', source, i + raw.search(/\S/))
      i = textEnd
      continue
    }

    if (source.startsWith('<!--', i)) {
      const close = source.indexOf('-->', i + 4)
      if (close === -1) throw new XmlError('Unclosed comment', source, i)
      add({ type: 'comment', value: source.slice(i + 4, close) })
      i = close + 3
    } else if (source.startsWith('<![CDATA[', i)) {
      const close = source.indexOf(']]>', i + 9)
      if (close === -1) throw new XmlError('Unclosed CDATA section', source, i)
      if (!stack.length) throw new XmlError('CDATA outside the root element', source, i)
      add({ type: 'text', value: source.slice(i + 9, close) })
      i = close + 3
    } else if (source.startsWith('<?', i)) {
      const close = source.indexOf('?>', i + 2)
      if (close === -1) throw new XmlError('Unclosed processing instruction', source, i)
      i = close + 2
    } else if (source.startsWith('<!', i)) {
      // DOCTYPE, possibly with an internal subset in brackets.
      let depth = 0
      let j = i + 2
      for (; j < source.length; j++) {
        const c = source[j]
        if (c === '[') depth++
        else if (c === ']') depth--
        else if (c === '>' && depth <= 0) break
      }
      if (j >= source.length) throw new XmlError('Unclosed declaration', source, i)
      i = j + 1
    } else if (source[i + 1] === '/') {
      NAME.lastIndex = i + 2
      const m = NAME.exec(source)
      if (!m) throw new XmlError('Expected a tag name after "</"', source, i)
      const close = source.indexOf('>', NAME.lastIndex)
      if (close === -1 || source.slice(NAME.lastIndex, close).trim()) throw new XmlError(`Malformed closing tag </${m[0]}>`, source, i)
      const top = stack.pop()
      if (!top) throw new XmlError(`Closing tag </${m[0]}> has no opening tag`, source, i)
      if (top.el.name !== m[0]) throw new XmlError(`Expected </${top.el.name}> but found </${m[0]}>`, source, i)
      top.el.children = top.nodes
      top.el.contentEnd = i
      top.el.end = close + 1
      i = close + 1
    } else {
      NAME.lastIndex = i + 1
      const m = NAME.exec(source)
      if (!m) throw new XmlError('Expected a tag name after "<"', source, i)
      const el: XmlElement = { type: 'element', name: m[0], attrs: {}, children: [], start: i, end: 0, contentStart: 0, contentEnd: 0 }
      let j = NAME.lastIndex
      for (;;) {
        ATTR.lastIndex = j
        const a = ATTR.exec(source)
        if (!a) break
        if (a[1] in el.attrs) throw new XmlError(`Duplicate attribute "${a[1]}"`, source, j + a[0].search(/\S/))
        el.attrs[a[1]] = decodeEntities(a[3] ?? a[4])
        j = ATTR.lastIndex
      }
      while (/\s/.test(source[j] ?? '')) j++
      if (source.startsWith('/>', j)) {
        el.end = el.contentStart = el.contentEnd = j + 2
        add(el)
        i = j + 2
      } else if (source[j] === '>') {
        el.contentStart = j + 1
        add(el)
        stack.push({ el, nodes: [] })
        i = j + 1
      } else {
        throw new XmlError(j >= source.length ? `Unclosed tag <${el.name}>` : `Unexpected "${source[j]}" in <${el.name}>`, source, j)
      }
    }
  }
  if (stack.length) {
    const open = stack[stack.length - 1].el
    throw new XmlError(`<${open.name}> is never closed`, source, open.start)
  }
  return root
}

/** Every element in document order, depth first. */
export function* walk(nodes: XmlNode[]): Generator<XmlElement> {
  for (const n of nodes) {
    if (n.type !== 'element') continue
    yield n
    yield* walk(n.children)
  }
}

export function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}
