import { describe, expect, it } from 'vitest'
import { parseCsv } from './csv.ts'
import { queryJsonPath } from './jsonpath.ts'
import { generateSchema, type SchemaOptions } from './schema.ts'
import { buildInClause, splitValues } from './sql-in.ts'
import { tableFromCsv, tableFromJson, tableToInserts } from './sql-insert.ts'
import { generateTypeScript, type TsOptions } from './typescript.ts'
import { formatXml, minifyXml, validateXml } from './xml.ts'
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

describe('xml', () => {
  const doc = '<?xml version="1.0"?><!DOCTYPE note><note id="1" ok><to>Tove</to><!-- c --><p>mixed <b>bold</b> tail</p><e/><![CDATA[<raw>]]></note>'
  it('formats and keeps mixed content inline', () => {
    expect(formatXml(doc).output).toBe(
      '<?xml version="1.0"?>\n<!DOCTYPE note>\n<note id="1" ok>\n  <to>Tove</to>\n  <!-- c -->\n  <p>mixed <b>bold</b> tail</p>\n  <e/>\n  <![CDATA[<raw>]]>\n</note>\n',
    )
  })
  it('minifies without touching text', () => {
    expect(minifyXml('<a>\n  <b> x </b>\n  <!-- c -->\n  <p>one <i>two</i></p>\n</a>').output).toBe('<a><b> x </b><p>one <i>two</i></p></a>')
    expect(minifyXml('<a> <!-- c --> </a>', true).output).toBe('<a><!-- c --></a>')
  })
  it('validates with positions and counts', () => {
    const bad = validateXml('<a>\n<b></a>')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.error.line).toBe(2)
    const good = validateXml('<r a="1"><x/><y><z b="2"/></y></r>')
    expect(good).toEqual({ ok: true, stats: { elements: 4, attributes: 2, depth: 3, root: 'r' } })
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

describe('sql insert', () => {
  it('reads CSV with quotes and newlines', () => {
    expect(parseCsv('a,b\n"x, y","line\nbreak"\n"say ""hi""",\n')).toEqual([['a', 'b'], ['x, y', 'line\nbreak'], ['say "hi"', '']])
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']])
  })
  it('writes multi-row inserts per dialect', () => {
    const t = tableFromJson('[{"id":1,"name":"O\'Neil","active":true,"meta":{"a":1}},{"id":2,"order":null}]')
    expect(tableToInserts(t, { table: 'public.users', dialect: 'postgres', batch: 0, createTable: false })).toBe(
      `INSERT INTO public.users (id, name, active, meta, "order") VALUES\n  (1, 'O''Neil', TRUE, '{"a":1}', NULL),\n  (2, NULL, NULL, NULL, NULL);\n`,
    )
    expect(tableToInserts(t, { table: 'users', dialect: 'mysql', batch: 1, createTable: true })).toBe(
      'CREATE TABLE users (\n  id BIGINT,\n  name TEXT,\n  active BOOLEAN,\n  meta JSON,\n  `order` TEXT\n);\n\n' +
        "INSERT INTO users (id, name, active, meta, `order`) VALUES (1, 'O''Neil', TRUE, '{\"a\":1}', NULL);\n\n" +
        'INSERT INTO users (id, name, active, meta, `order`) VALUES (2, NULL, NULL, NULL, NULL);\n',
    )
  })
  it('detects CSV types only when asked', () => {
    const csv = 'zip,n,ok,note\n007,1.5,true,\n'
    expect(tableFromCsv(csv, true).rows).toEqual([['007', 1.5, true, null]])
    expect(tableFromCsv(csv, false).rows).toEqual([['007', '1.5', 'true', '']])
  })
})

describe('sql in clause', () => {
  it('splits on lines or commas and respects quotes', () => {
    expect(splitValues("a\nb, c\n'd, e'\n\n")).toEqual(['a', 'b', 'c', 'd, e'])
  })
  it('quotes strings, leaves numbers and chunks long lists', () => {
    const o = { column: 'id', quote: 'auto', negate: false, dedupe: true, chunk: 0, multiline: false } as const
    expect(buildInClause('1\n2\n2\n3', o)).toEqual({ sql: 'id IN (1, 2, 3)', count: 3, duplicates: 1 })
    expect(buildInClause("o'neil,smith", o).sql).toBe("id IN ('o''neil', 'smith')")
    expect(buildInClause('1,2,3', { ...o, chunk: 2, negate: true }).sql).toBe('(id NOT IN (1, 2)\n  AND id NOT IN (3))')
  })
})

describe('jsonpath', () => {
  const store = {
    store: {
      book: [
        { category: 'reference', author: 'Nigel Rees', title: 'Sayings of the Century', price: 8.95 },
        { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99 },
        { category: 'fiction', author: 'Herman Melville', title: 'Moby Dick', isbn: '0-553-21311-3', price: 8.99 },
        { category: 'fiction', author: 'J. R. R. Tolkien', title: 'The Lord of the Rings', isbn: '0-395-19395-8', price: 22.99 },
      ],
      bicycle: { color: 'red', price: 399 },
    },
  }
  const q = (p: string) => queryJsonPath(store, p)
  it('selects names, indexes, slices and wildcards', () => {
    expect(q('$.store.book[*].author').map((m) => m.value)).toEqual(['Nigel Rees', 'Evelyn Waugh', 'Herman Melville', 'J. R. R. Tolkien'])
    expect(q('$..author').length).toBe(4)
    expect(q('$.store.*').length).toBe(2)
    expect(q('$..book[2]')[0].path).toBe("$['store']['book'][2]")
    expect(q('$..book[-1].title')[0].value).toBe('The Lord of the Rings')
    expect(q('$..book[0,1].price').map((m) => m.value)).toEqual([8.95, 12.99])
    expect(q('$..book[:2].price').map((m) => m.value)).toEqual([8.95, 12.99])
    expect(q('$..book[::-2].price').map((m) => m.value)).toEqual([22.99, 12.99])
    expect(q("$['store']['bicycle']['color']")[0].value).toBe('red')
    expect(q('$..price').length).toBe(5)
  })
  it('filters', () => {
    expect(q('$..book[?@.isbn].title').map((m) => m.value)).toEqual(['Moby Dick', 'The Lord of the Rings'])
    expect(q('$..book[?(@.price < 10)].title').length).toBe(2)
    expect(q("$..book[?@.category == 'fiction' && @.price > 20].author")[0].value).toBe('J. R. R. Tolkien')
    expect(q('$..book[?!@.isbn].title').length).toBe(2)
    expect(q('$..book[?@.price > $.store.bicycle.price]')).toEqual([])
    expect(q("$..book[?match(@.author, 'H.*')].author").map((m) => m.value)).toEqual(['Herman Melville'])
    expect(q("$..book[?search(@.title, 'of')].title").length).toBe(3)
    expect(q('$.store[?length(@) == 4]').length).toBe(1)
  })
  it('reports syntax errors', () => {
    expect(() => q('store')).toThrow(/starts with \$/)
    expect(() => q('$.store[')).toThrow()
    expect(() => q('$..book[?foo(@)]')).toThrow(/Unknown function/)
  })
})
