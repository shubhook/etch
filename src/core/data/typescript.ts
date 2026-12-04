// TypeScript declarations from a JSON sample. Nested objects become their own
// named declarations; identical structures share one name.

import { validateJson } from '../diff.ts'
import { inferShape, type Shape } from './shape.ts'
import type { TsStyle } from '../types.ts'
import type { DataResult } from './yaml.ts'

export interface TsOptions {
  rootName: string
  style: TsStyle
  /** Prefix declarations with `export`. */
  exported: boolean
  readonly: boolean
  /** Fields that are null in every sample become optional `?: T | null`, not just `null`. */
  optionalNulls: boolean
}

const IDENT = /^[A-Za-z_$][\w$]*$/

export function pascalCase(raw: string): string {
  const words = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('')
  if (!name) return 'Item'
  return /^\d/.test(name) ? `T${name}` : name
}

/** Naive English singular for naming array items ("users" → "User", "categories" → "Category"). */
function singular(name: string): string {
  if (/ies$/i.test(name)) return name.slice(0, -3) + 'y'
  if (/(ss|us|is)$/i.test(name)) return name
  if (/(sh|ch|x|z)es$/i.test(name)) return name.slice(0, -2)
  if (/s$/i.test(name) && name.length > 1) return name.slice(0, -1)
  return `${name}Item`
}

export function jsonToTypeScript(input: string, o: TsOptions): DataResult & { declarations: number } {
  if (!input.trim()) return { output: '', declarations: 0 }
  const parsed = validateJson(input)
  if (!parsed.ok) return { output: '', error: parsed.error, declarations: 0 }
  return generateTypeScript(parsed.value, o)
}

export function generateTypeScript(value: unknown, o: TsOptions): { output: string; declarations: number } {
  const decls: { name: string; body: string; key: string }[] = []
  const used = new Set<string>()
  const indent = '  '

  const unique = (base: string) => {
    let name = base
    for (let i = 2; used.has(name); i++) name = `${base}${i}`
    used.add(name)
    return name
  }

  const objectBody = (shape: Extract<Shape, { kind: 'object' }>, hint: string): string => {
    const lines = [...shape.fields].map(([k, f]) => {
      const key = IDENT.test(k) ? k : JSON.stringify(k)
      const onlyNull = f.shape.kind === 'null'
      const optional = f.optional || (o.optionalNulls && onlyNull)
      return `${indent}${o.readonly ? 'readonly ' : ''}${key}${optional ? '?' : ''}: ${typeOf(f.shape, pascalCase(k) || hint)};`
    })
    return lines.length ? `{\n${lines.join('\n')}\n}` : 'Record<string, unknown>'
  }

  // Name an object shape, reusing an existing declaration with the same body.
  // The slot is taken before the body is built so a parent prints above its children.
  const named = (shape: Extract<Shape, { kind: 'object' }>, hint: string): string => {
    const name = unique(pascalCase(hint))
    const slot = { name, body: '', key: '' }
    decls.push(slot)
    const body = objectBody(shape, name)
    const existing = decls.find((d) => d !== slot && d.key === body)
    if (body === 'Record<string, unknown>' || existing) {
      decls.splice(decls.indexOf(slot), 1)
      used.delete(name)
      return existing?.name ?? body
    }
    slot.body = slot.key = body
    return name
  }

  const typeOf = (shape: Shape, hint: string): string => {
    switch (shape.kind) {
      case 'null':
        return 'null'
      case 'boolean':
        return 'boolean'
      case 'integer':
      case 'number':
        return 'number'
      case 'string':
        return 'string'
      case 'array': {
        if (!shape.items) return o.readonly ? 'readonly unknown[]' : 'unknown[]'
        const inner = typeOf(shape.items, singular(hint))
        const wrapped = shape.items.kind === 'union' ? `(${inner})` : inner
        return `${o.readonly ? 'readonly ' : ''}${wrapped}[]`
      }
      case 'object':
        return named(shape, hint)
      case 'union': {
        // Put null last: `string | null` reads better than `null | string`.
        const parts = [...shape.options].sort((a, b) => Number(a.kind === 'null') - Number(b.kind === 'null'))
        return [...new Set(parts.map((s) => typeOf(s, hint)))].join(' | ')
      }
    }
  }

  const root = inferShape(value)
  const rootName = pascalCase(o.rootName || 'Root')
  const exp = o.exported ? 'export ' : ''
  let rootDecl: string
  if (root.kind === 'object') {
    used.add(rootName)
    const body = objectBody(root, rootName)
    rootDecl = o.style === 'interface' && body !== 'Record<string, unknown>' ? `${exp}interface ${rootName} ${body}` : `${exp}type ${rootName} = ${body}`
  } else {
    used.add(rootName)
    rootDecl = `${exp}type ${rootName} = ${typeOf(root, singular(rootName))}`
  }

  // Nested declarations were collected depth-first; print them after the root.
  const rest = decls.map((d) => (o.style === 'interface' ? `${exp}interface ${d.name} ${d.body}` : `${exp}type ${d.name} = ${d.body}`))
  return { output: [rootDecl, ...rest].join('\n\n') + '\n', declarations: rest.length + 1 }
}
