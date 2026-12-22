import { describe, expect, it } from 'vitest'
import { generateSchema, type SchemaOptions } from './schema.ts'
import { generateTypeScript, type TsOptions } from './typescript.ts'
import { formatYaml, jsonToYaml, yamlToJson } from './yaml.ts'

describe('yaml', () => {
  it('formats, keeping comments and documents', () => {
    expect(formatYaml('a:   1\nb:\n    - x   # note\n    - y\n', 2).output).toBe('a: 1\nb:\n  - x # note\n  - y\n')
    expect(formatYaml('a: 1\n---\nb: 2\n').output).toBe('a: 1\n---\nb: 2\n')
  })
  it('converts both ways', () => {
    expect(yamlToJson('name: etch\ntags: [a, b]\nn: 3\nok: yes\n').output).toBe('{\n  "name": "etch",\n  "tags": [\n    "a",\n    "b"\n  ],\n  "n": 3,\n  "ok": "yes"\n}')
    expect(yamlToJson('a: 1\n---\na: 2\n', 0).output).toBe('[{"a":1},{"a":2}]')
    expect(yamlToJson('base: &b {x: 1}\nuse: *b\n', 0).output).toBe('{"base":{"x":1},"use":{"x":1}}')
    expect(jsonToYaml('{"a":[1,{"b":null}],"s":"yes"}').output).toBe('a:\n  - 1\n  - b: null\ns: yes\n')
  })
  it('reports errors with a position', () => {
    const r = formatYaml('a: [1, 2\nb: 3')
    expect(r.error?.message).toBeTruthy()
    expect(r.error?.line).toBeGreaterThan(0)
    expect(jsonToYaml('{bad').error).toBeTruthy()
  })
})

const schemaOpts: SchemaOptions = { draft: '2020-12', title: '', required: true, strict: false, formats: true }
describe('json schema', () => {
  it('infers types, formats and required keys across array items', () => {
    const s = generateSchema({ users: [{ id: 1, email: 'a@b.co', tags: ['x'] }, { id: 2.5, email: 'c@d.io', nick: null }] }, schemaOpts)
    expect(s).toEqual({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'object',
      properties: {
        users: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'number' },
              email: { type: 'string', format: 'email' },
              tags: { type: 'array', items: { type: 'string' } },
              nick: { type: 'null' },
            },
            required: ['id', 'email'],
          },
        },
      },
      required: ['users'],
    })
  })
  it('uses type arrays for mixed scalars', () => {
    expect(generateSchema([1, 'a', null], { ...schemaOpts, draft: '07' }).items).toEqual({ type: ['integer', 'string', 'null'] })
  })
})

const tsOpts: TsOptions = { rootName: 'Root', style: 'interface', exported: true, readonly: false, optionalNulls: false }
describe('json to typescript', () => {
  it('names nested types and dedupes identical ones', () => {
    const out = generateTypeScript(
      { id: 1, 'first-name': 'Ada', home: { city: 'X', zip: 'Y' }, work: { city: 'Z', zip: 'W' }, posts: [{ title: 't', likes: 3 }, { title: 'u' }], tags: [] },
      tsOpts,
    ).output
    expect(out).toBe(
      `export interface Root {
  id: number;
  "first-name": string;
  home: Home;
  work: Home;
  posts: Post[];
  tags: unknown[];
}

export interface Home {
  city: string;
  zip: string;
}

export interface Post {
  title: string;
  likes?: number;
}
`,
    )
  })
  it('handles root arrays, unions and type aliases', () => {
    expect(generateTypeScript([1, 'a', null], { ...tsOpts, exported: false }).output).toBe('type Root = (number | string | null)[]\n')
    expect(generateTypeScript({ a: { b: 1 } }, { ...tsOpts, style: 'type', readonly: true }).output).toBe(
      'export type Root = {\n  readonly a: A;\n}\n\nexport type A = {\n  readonly b: number;\n}\n',
    )
  })
})

it('includes __proto__ in schema properties', () => {
  const schema = generateSchema(JSON.parse('{"__proto__":1}'), schemaOpts)
  expect(schema.properties).toEqual({ ['__proto__']: { type: 'integer' } })
})

it('checks formats beyond twenty samples', () => {
  expect(generateSchema([...Array(20).fill('a@b.co'), 'unknown'], schemaOpts).items).toEqual({ type: 'string' })
})

it('rejects impossible calendar dates in dates and timestamps', () => {
  for (const value of ['2026-99-99', '2026-02-29T12:00:00Z']) {
    expect(generateSchema(value, schemaOpts)).not.toHaveProperty('format')
  }
})
