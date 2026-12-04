// YAML formatting and YAML <-> JSON conversion on top of the `yaml` package.
// Pure functions, no DOM.

import { parseAllDocuments, stringify, type Document } from 'yaml'
import { validateJson } from '../diff.ts'

export interface DataError {
  message: string
  line?: number
  column?: number
}

export interface DataResult {
  output: string
  error?: DataError
}

/** Number of spaces per level. YAML forbids tabs for indentation. */
export type YamlIndent = 2 | 4

function parseDocs(input: string): { docs: Document.Parsed[]; error?: DataError } {
  const docs = parseAllDocuments(input, { prettyErrors: true })
  // An empty stream parses to an EmptyStream object, not an array.
  if (!Array.isArray(docs)) return { docs: [] }
  for (const doc of docs) {
    const err = doc.errors[0]
    if (err) {
      const pos = err.linePos?.[0]
      // Pretty errors append the position and a source excerpt; keep the first sentence.
      return { docs, error: { message: err.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, ''), line: pos?.line, column: pos?.col } }
    }
  }
  return { docs }
}

/** Re-indent YAML, keeping comments, anchors and document separators. */
export function formatYaml(input: string, indent: YamlIndent = 2): DataResult {
  if (!input.trim()) return { output: '' }
  const { docs, error } = parseDocs(input)
  if (error) return { output: '', error }
  const out = docs.map((d) => d.toString({ indent, lineWidth: 0 }))
  // Multi-document streams keep their "---" separators.
  return { output: out.map((d, i) => (i > 0 && !d.startsWith('---') ? `---\n${d}` : d)).join('').trimEnd() + '\n' }
}

/** YAML to JSON. A stream with several documents becomes a JSON array of them. */
export function yamlToJson(input: string, indent: number | string = 2): DataResult & { documents: number } {
  if (!input.trim()) return { output: '', documents: 0 }
  const { docs, error } = parseDocs(input)
  if (error) return { output: '', error, documents: docs.length }
  const values = docs.map((d) => d.toJS({ maxAliasCount: 1000 }) as unknown)
  const value = values.length === 1 ? values[0] : values
  return { output: JSON.stringify(value, jsonReplacer, indent) ?? 'null', documents: docs.length }
}

/** JSON can't hold these YAML values; write them the way JSON.stringify would for Date, and as strings otherwise. */
function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === 'bigint') return Number(value)
  if (value instanceof Map) return Object.fromEntries([...value].map(([k, v]) => [String(k), v]))
  if (value instanceof Set) return [...value]
  if (value instanceof Uint8Array) return btoa(String.fromCharCode(...value))
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value)
  return value
}

/** JSON to YAML. */
export function jsonToYaml(input: string, indent: YamlIndent = 2): DataResult {
  if (!input.trim()) return { output: '' }
  const parsed = validateJson(input)
  if (!parsed.ok) return { output: '', error: parsed.error }
  return { output: stringify(parsed.value, { indent, lineWidth: 0 }) }
}
