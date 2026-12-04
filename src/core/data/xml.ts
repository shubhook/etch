// XML validation, formatting and minifying. fast-xml-parser does the parsing
// and validation; the serializer below is ours so mixed content
// ("text <b>bold</b> text") keeps its exact whitespace.

import { XMLParser, XMLValidator } from 'fast-xml-parser'
import type { DataError, DataResult } from './yaml.ts'

const PARSE_OPTIONS = {
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  commentPropName: '#comment',
  cdataPropName: '#cdata',
  // Keep entities and values exactly as written.
  processEntities: false,
  htmlEntities: false,
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  allowBooleanAttributes: true,
} as const

type Node = Record<string, unknown> & { ':@'?: Record<string, string | true> }

export interface XmlStats {
  elements: number
  attributes: number
  depth: number
  root: string
}

export type XmlValidation = { ok: true; stats: XmlStats } | { ok: false; error: DataError }

export function validateXml(input: string): XmlValidation {
  if (!input.trim()) return { ok: false, error: { message: 'Empty input' } }
  const result = XMLValidator.validate(input, { allowBooleanAttributes: true })
  if (result !== true) return { ok: false, error: { message: result.err.msg, line: result.err.line, column: result.err.col } }
  return { ok: true, stats: xmlStats(parse(input)) }
}

function parse(input: string): Node[] {
  return new XMLParser(PARSE_OPTIONS).parse(input) as Node[]
}

function tagOf(node: Node): string {
  return Object.keys(node).find((k) => k !== ':@')!
}

function xmlStats(nodes: Node[]): XmlStats {
  const stats: XmlStats = { elements: 0, attributes: 0, depth: 0, root: '' }
  const walk = (list: Node[], depth: number) => {
    for (const node of list) {
      const tag = tagOf(node)
      if (tag.startsWith('#') || tag.startsWith('?')) continue
      if (!stats.root) stats.root = tag
      stats.elements++
      stats.attributes += Object.keys(node[':@'] ?? {}).length
      stats.depth = Math.max(stats.depth, depth)
      walk(node[tag] as Node[], depth + 1)
    }
  }
  walk(nodes, 1)
  return stats
}

function attrs(node: Node): string {
  const a = node[':@']
  if (!a) return ''
  return Object.entries(a)
    .map(([k, v]) => {
      const name = k.slice(PARSE_OPTIONS.attributeNamePrefix.length)
      if (v === true) return ` ${name}`
      // Values keep their entities; only a quote that would end the value needs escaping.
      return ` ${name}="${String(v).replace(/"/g, '&quot;')}"`
    })
    .join('')
}

const textOf = (children: unknown) => ((children as Node[])[0]?.['#text'] as string | undefined) ?? ''
const isBlank = (n: Node) => '#text' in n && !String(n['#text']).trim()

/** Serialize one node and everything under it with no added whitespace. */
function inline(node: Node): string {
  const tag = tagOf(node)
  const children = node[tag] as Node[]
  if (tag === '#text') return String(node[tag])
  if (tag === '#comment') return `<!--${textOf(children)}-->`
  if (tag === '#cdata') return `<![CDATA[${textOf(children)}]]>`
  if (tag.startsWith('?')) return `<${tag}${attrs(node)}?>`
  if (!children.length) return `<${tag}${attrs(node)}/>`
  return `<${tag}${attrs(node)}>${children.map(inline).join('')}</${tag}>`
}

function pretty(nodes: Node[], unit: string, depth: number, out: string[]) {
  const pad = unit.repeat(depth)
  for (const node of nodes) {
    if (isBlank(node)) continue
    const tag = tagOf(node)
    const children = (node[tag] as Node[]).filter((c) => !isBlank(c))
    const simple = tag.startsWith('#') || tag.startsWith('?') || !children.length
    // Text next to elements is mixed content: whitespace there is meaningful, so print it as written.
    const mixed = !simple && (node[tag] as Node[]).some((c) => '#text' in c && String(c['#text']).trim())
    if (tag === '#text') out.push(pad + String(node[tag]).trim())
    else if (simple || mixed) out.push(pad + inline(node))
    else {
      out.push(`${pad}<${tag}${attrs(node)}>`)
      pretty(children, unit, depth + 1, out)
      out.push(`${pad}</${tag}>`)
    }
  }
}

/** The DOCTYPE, which the parser reads but doesn't keep. */
function doctype(input: string): string | null {
  return /<!DOCTYPE\s[^[>]*(\[[\s\S]*?\])?\s*>/i.exec(input)?.[0] ?? null
}

/** Put the DOCTYPE back after the XML declaration (or first, without one). */
function withDoctype(parts: string[], input: string, nodes: Node[]): string[] {
  const dt = doctype(input)
  if (!dt) return parts
  const at = nodes.length && tagOf(nodes.find((n) => !isBlank(n)) ?? nodes[0]) === '?xml' ? 1 : 0
  return [...parts.slice(0, at), dt, ...parts.slice(at)]
}

export function formatXml(input: string, indent = '  '): DataResult {
  if (!input.trim()) return { output: '' }
  const valid = validateXml(input)
  if (!valid.ok) return { output: '', error: valid.error }
  const nodes = parse(input)
  const top: string[] = []
  for (const node of nodes) {
    if (isBlank(node)) continue
    const lines: string[] = []
    pretty([node], indent, 0, lines)
    top.push(lines.join('\n'))
  }
  return { output: withDoctype(top, input, nodes).join('\n') + '\n' }
}

/** Drop whitespace between tags and comments (unless kept); text content is untouched. */
export function minifyXml(input: string, keepComments = false): DataResult {
  if (!input.trim()) return { output: '' }
  const valid = validateXml(input)
  if (!valid.ok) return { output: '', error: valid.error }
  const strip = (list: Node[]): Node[] =>
    list
      .filter((n) => !isBlank(n) && (keepComments || !('#comment' in n)))
      .map((n) => {
        const tag = tagOf(n)
        const kids = n[tag]
        if (tag.startsWith('#') || tag.startsWith('?') || !Array.isArray(kids)) return n
        const mixed = kids.some((c: Node) => '#text' in c && String(c['#text']).trim())
        return { ...n, [tag]: mixed ? kids.filter((c: Node) => keepComments || !('#comment' in c)) : strip(kids) }
      })
  const nodes = strip(parse(input))
  return { output: withDoctype(nodes.map(inline), input, nodes).join('') }
}
