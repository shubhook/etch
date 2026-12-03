import { describe, expect, it } from 'vitest'
import { convertCase, splitWords } from './case.ts'
import { formatCss, minifyCss } from './css.ts'
import { CODECS, decode, encode } from './encode.ts'
import { formatHtml, minifyHtml } from './html.ts'
import { formatJsonText, jsonStats, minifyJsonText } from './json.ts'
import { lorem } from './lorem.ts'
import { formatSql, minifySql } from './sql.ts'
import { inspectUnicode, summarizeUnicode } from './unicode.ts'
import { cleanWhitespace, countWhitespace, trailingWhitespaceLines, visualizeWhitespace } from './whitespace.ts'

describe('json', () => {
  it('formats with 2, 4 spaces or tabs and can sort keys', () => {
    expect(formatJsonText('{"b":1,"a":[1,2]}').output).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ]\n}')
    expect(formatJsonText('{"a":1}', '4').output).toBe('{\n    "a": 1\n}')
    expect(formatJsonText('{"a":1}', 'tab').output).toBe('{\n\t"a": 1\n}')
    expect(formatJsonText('{"b":{"d":1,"c":2},"a":0}', '2', true).output).toBe(
      '{\n  "a": 0,\n  "b": {\n    "c": 2,\n    "d": 1\n  }\n}',
    )
  })
  it('minifies and reports errors with a position', () => {
    expect(minifyJsonText('{ "a" : [ 1, 2 ] }').output).toBe('{"a":[1,2]}')
    const bad = formatJsonText('{"a": 1,}')
    expect(bad.error?.message).toBeTruthy()
    expect(bad.output).toBe('')
  })
  it('counts structure', () => {
    expect(jsonStats({ a: [1, { b: 2 }], c: null })).toEqual({ objects: 2, arrays: 1, keys: 3, depth: 3 })
  })
})

describe('html', () => {
  it('indents blocks, keeps inline content on one line, keeps pre as written', () => {
    const out = formatHtml('<div><p>Hello <b>world</b></p><br><pre>  a\n    b</pre></div>')
    expect(out).toBe('<div>\n  <p>Hello <b>world</b></p>\n  <br>\n  <pre>  a\n    b</pre>\n</div>')
    expect(formatHtml('<body><script>\n    if (a) {\n      b()\n    }\n</script></body>')).toBe(
      '<body>\n  <script>\n    if (a) {\n      b()\n    }\n  </script>\n</body>',
    )
  })
  it('keeps ">" inside attribute values', () => {
    expect(formatHtml('<a title="1 > 0" href="#">x</a>')).toBe('<a title="1 > 0" href="#">x</a>')
  })
  it('minifies, dropping comments unless asked', () => {
    expect(minifyHtml('<ul>\n  <li>a</li>\n  <!-- x -->\n  <li>b</li>\n</ul>')).toBe('<ul><li>a</li><li>b</li></ul>')
    expect(minifyHtml('<p>a <!--x--> b</p>', true)).toBe('<p>a <!--x--> b</p>')
  })
})

describe('css', () => {
  it('minifies without breaking calc(), :not() or media queries', () => {
    expect(minifyCss('a:not(.x) > b { width: calc(100% - 2px); }\n/* c */')).toBe('a:not(.x)>b{width:calc(100% - 2px)}')
    expect(minifyCss('@media (min-width: 600px) and (max-width: 900px) { a { color: red } }')).toBe(
      '@media (min-width:600px) and (max-width:900px){a{color:red}}',
    )
    expect(minifyCss('a { content: "a ; b" }')).toBe('a{content:"a ; b"}')
  })
  it('formats declarations, selector lists and nesting', () => {
    expect(formatCss('a,b{color:red;margin:0}@media (min-width:600px){a:hover{color:blue}}')).toBe(
      'a,\nb {\n  color: red;\n  margin: 0;\n}\n\n@media (min-width:600px) {\n  a:hover {\n    color: blue;\n  }\n}',
    )
  })
})

describe('sql', () => {
  it('breaks clauses onto lines and upper-cases keywords', () => {
    expect(formatSql("select id, name from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 10 order by name")).toBe(
      'SELECT\n  id,\n  name\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nWHERE\n  u.active = TRUE\n  AND o.total > 10\nORDER BY\n  name',
    )
  })
  it('keeps strings and comments intact', () => {
    const out = formatSql("select 'from where' as s -- trailing from\nfrom t")
    expect(out).toContain("'from where'")
    expect(out).toContain('-- trailing from')
  })
  it('minifies', () => {
    expect(minifySql('SELECT  a ,\n b  FROM t -- c\nWHERE x = 1 ;')).toBe('SELECT a,b FROM t WHERE x=1;')
  })
})

describe('encode', () => {
  const samples = ['Hello, wörld! 👋', 'a&b<c>"d"', 'line1\nline2']
  for (const codec of CODECS) {
    if (codec === 'morse') continue
    it(`${codec} round-trips`, () => {
      for (const s of samples) expect(decode(codec, encode(codec, s))).toBe(s)
    })
  }
  it('produces the usual forms', () => {
    expect(encode('base64', 'hi')).toBe('aGk=')
    expect(encode('base64url', '??>')).toBe('Pz8-')
    expect(encode('hex', 'Hi')).toBe('48 69')
    expect(encode('binary', 'A')).toBe('01000001')
    expect(encode('base32', 'foobar')).toBe('MZXW6YTBOI======')
    expect(encode('rot13', 'Hello')).toBe('Uryyb')
    expect(encode('morse', 'SOS help')).toBe('... --- ... / .... . .-.. .--.')
    expect(decode('morse', '... --- ... / .... . .-.. .--.')).toBe('SOS HELP')
    expect(decode('hex', '48656c6c6f')).toBe('Hello')
    expect(decode('html', '&lt;b&gt; &amp; &#x1F600; &copy;')).toBe('<b> & 😀 ©')
  })
  it('explains bad input', () => {
    expect(() => decode('base64', '!!!')).toThrow(/Base64/)
    expect(() => decode('hex', 'zz')).toThrow(/hex/)
    expect(() => decode('url', '%E0%A4%A')).toThrow(/percent/)
  })
})

describe('case', () => {
  it('splits any style into words', () => {
    expect(splitWords('parseHTTPResponse2xx')).toEqual(['parse', 'HTTP', 'Response', '2', 'xx'])
    expect(splitWords('user_id-value.x')).toEqual(['user', 'id', 'value', 'x'])
  })
  it('converts each line', () => {
    const src = 'user name\nHTTPServer'
    expect(convertCase(src, 'camel')).toBe('userName\nhttpServer')
    expect(convertCase(src, 'snake')).toBe('user_name\nhttp_server')
    expect(convertCase(src, 'constant')).toBe('USER_NAME\nHTTP_SERVER')
    expect(convertCase(src, 'kebab')).toBe('user-name\nhttp-server')
    expect(convertCase(src, 'pascal')).toBe('UserName\nHttpServer')
    expect(convertCase('the QUICK fox', 'sentence')).toBe('The quick fox')
  })
})

describe('unicode', () => {
  it('groups code points into graphemes', () => {
    const g = inspectUnicode('é👍🏽')
    expect(g).toHaveLength(2)
    expect(g[1].codePoints.map((c) => c.label)).toEqual(['U+1F44D', 'U+1F3FD'])
    expect(g[1].codePoints[0].utf8).toBe('F0 9F 91 8D')
    expect(summarizeUnicode('é👍🏽')).toEqual({ graphemes: 2, codePoints: 3, utf16Units: 5, utf8Bytes: 10 })
  })
})

describe('whitespace', () => {
  it('finds and counts invisible characters', () => {
    const s = 'a \tb​\r\nc  '
    expect(countWhitespace(s)).toMatchObject({ space: 3, tab: 1, zero: 1, cr: 1, lf: 1 })
    expect(visualizeWhitespace('a b')).toEqual([{ text: 'a' }, { text: ' ', kind: 'space' }, { text: 'b' }])
    expect(trailingWhitespaceLines('a \nb\nc\t')).toEqual([1, 3])
  })
  it('cleans', () => {
    expect(cleanWhitespace('a​  b \r\n\tc', ['remove-invisible', 'collapse-spaces', 'trim-trailing', 'normalize-eol', 'tabs-to-spaces'])).toBe('a b\n  c')
  })
})

describe('lorem', () => {
  it('is deterministic and respects the unit', () => {
    const a = lorem({ count: 3, unit: 'paragraphs', classicStart: true, seed: 1 })
    expect(a).toBe(lorem({ count: 3, unit: 'paragraphs', classicStart: true, seed: 1 }))
    expect(a.split('\n\n')).toHaveLength(3)
    expect(a.startsWith('Lorem ipsum dolor sit amet')).toBe(true)
    expect(lorem({ count: 7, unit: 'words', classicStart: false, seed: 2 }).split(' ')).toHaveLength(7)
  })
})
