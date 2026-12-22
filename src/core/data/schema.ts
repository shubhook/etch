// JSON Schema from a JSON sample.

import { validateJson } from '../diff.ts'
import { detectFormat, inferShape, type Shape } from './shape.ts'
import type { SchemaDraft } from '../types.ts'
import type { DataResult } from './yaml.ts'

const DRAFT_URI: Record<SchemaDraft, string> = {
  '2020-12': 'https://json-schema.org/draft/2020-12/schema',
  '2019-09': 'https://json-schema.org/draft/2019-09/schema',
  '07': 'http://json-schema.org/draft-07/schema#',
}

export interface SchemaOptions {
  draft: SchemaDraft
  title: string
  /** List every key seen in all samples under `required`. */
  required: boolean
  /** Add `additionalProperties: false` to objects. */
  strict: boolean
  /** Add `format` when every sample string is a date, email, URI and so on. */
  formats: boolean
}

type Schema = Record<string, unknown>

function toSchema(shape: Shape, o: SchemaOptions): Schema {
  switch (shape.kind) {
    case 'null':
    case 'boolean':
    case 'integer':
    case 'number':
      return { type: shape.kind }
    case 'string': {
      const format = o.formats ? detectFormat(shape.samples) : undefined
      return format ? { type: 'string', format } : { type: 'string' }
    }
    case 'array':
      return shape.items ? { type: 'array', items: toSchema(shape.items, o) } : { type: 'array' }
    case 'object': {
      const properties: Schema = Object.create(null)
      const required: string[] = []
      for (const [k, f] of shape.fields) {
        properties[k] = toSchema(f.shape, o)
        if (!f.optional) required.push(k)
      }
      return {
        type: 'object',
        properties,
        ...(o.required && required.length ? { required } : {}),
        ...(o.strict ? { additionalProperties: false } : {}),
      }
    }
    case 'union': {
      const parts = shape.options.map((s) => toSchema(s, o))
      // Plain types collapse into `type: [...]`; anything with structure needs anyOf.
      if (parts.every((p) => Object.keys(p).length === 1)) return { type: parts.map((p) => p.type) }
      return { anyOf: parts }
    }
  }
}

export function generateSchema(value: unknown, o: SchemaOptions): Schema {
  return { $schema: DRAFT_URI[o.draft], ...(o.title.trim() ? { title: o.title.trim() } : {}), ...toSchema(inferShape(value), o) }
}

export function jsonToSchema(input: string, o: SchemaOptions, indent: number | string = 2): DataResult {
  if (!input.trim()) return { output: '' }
  const parsed = validateJson(input)
  if (!parsed.ok) return { output: '', error: parsed.error }
  return { output: JSON.stringify(generateSchema(parsed.value, o), null, indent) }
}
