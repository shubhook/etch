// A small JSONPath evaluator following RFC 9535: names, wildcards, indexes,
// slices, unions, descendants (..) and filters with comparisons, && || !,
// and the length(), count(), match(), search() and value() functions.
// Each match carries its normalized path, e.g. $['store']['book'][0].

export interface PathMatch {
  path: string
  value: unknown
}

type Key = string | number
interface Node {
  value: unknown
  keys: Key[]
}

type Selector =
  | { t: 'name'; name: string }
  | { t: 'wild' }
  | { t: 'index'; index: number }
  | { t: 'slice'; start?: number; end?: number; step?: number }
  | { t: 'filter'; expr: Expr }

interface Segment {
  descendant: boolean
  selectors: Selector[]
}

interface Query {
  root: '$' | '@'
  segments: Segment[]
}

type Expr =
  | { t: 'or' | 'and'; a: Expr; b: Expr }
  | { t: 'not'; a: Expr }
  | { t: 'cmp'; op: string; a: Expr; b: Expr }
  | { t: 'lit'; value: unknown }
  | { t: 'query'; q: Query }
  | { t: 'fn'; name: string; args: Expr[] }

/** Thrown for malformed expressions; `position` is the 0-based offset. */
export class JsonPathError extends Error {
  position: number
  constructor(message: string, position: number) {
    super(message)
    this.position = position
  }
}

const FUNCTIONS = ['length', 'count', 'match', 'search', 'value'] as const

class Parser {
  i = 0
  readonly s: string
  constructor(s: string) {
    this.s = s
  }

  fail(msg: string): never {
    throw new JsonPathError(`${msg} at position ${this.i + 1}`, this.i)
  }
  ws() {
    while (/\s/.test(this.s[this.i] ?? '')) this.i++
  }
  peek(str: string) {
    return this.s.startsWith(str, this.i)
  }
  eat(str: string) {
    if (!this.peek(str)) return false
    this.i += str.length
    return true
  }
  expect(str: string) {
    this.ws()
    if (!this.eat(str)) this.fail(`Expected "${str}"`)
  }

  query(root: '$' | '@'): Query {
    const segments: Segment[] = []
    for (;;) {
      if (this.eat('..')) {
        if (this.peek('[')) segments.push({ descendant: true, selectors: this.bracket() })
        else segments.push({ descendant: true, selectors: [this.dotSelector()] })
      } else if (this.eat('.')) segments.push({ descendant: false, selectors: [this.dotSelector()] })
      else if (this.peek('[')) segments.push({ descendant: false, selectors: this.bracket() })
      else break
    }
    return { root, segments }
  }

  dotSelector(): Selector {
    if (this.eat('*')) return { t: 'wild' }
    const m = /^[A-Za-z_\u0080-￿][\w\u0080-￿-]*/.exec(this.s.slice(this.i))
    if (!m) this.fail('Expected a member name or *')
    this.i += m[0].length
    return { t: 'name', name: m[0] }
  }

  bracket(): Selector[] {
    this.expect('[')
    const out: Selector[] = []
    do {
      this.ws()
      out.push(this.selector())
      this.ws()
    } while (this.eat(','))
    this.expect(']')
    return out
  }

  int(): number | undefined {
    const m = /^-?\d+/.exec(this.s.slice(this.i))
    if (!m) return undefined
    this.i += m[0].length
    return Number(m[0])
  }

  selector(): Selector {
    if (this.eat('*')) return { t: 'wild' }
    if (this.peek("'") || this.peek('"')) return { t: 'name', name: this.string() }
    if (this.eat('?')) {
      this.ws()
      return { t: 'filter', expr: this.or() }
    }
    const start = this.int()
    this.ws()
    if (this.peek(':')) {
      this.eat(':')
      this.ws()
      const end = this.int()
      this.ws()
      let step: number | undefined
      if (this.eat(':')) {
        this.ws()
        step = this.int()
      }
      return { t: 'slice', start, end, step }
    }
    if (start === undefined) this.fail('Expected a name, index, slice, * or filter')
    return { t: 'index', index: start }
  }

  string(): string {
    const q = this.s[this.i++]
    let out = ''
    while (this.i < this.s.length && this.s[this.i] !== q) {
      const c = this.s[this.i++]
      if (c !== '\\') {
        out += c
        continue
      }
      const e = this.s[this.i++]
      const map: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', '/': '/', '\\': '\\', "'": "'", '"': '"' }
      if (e === 'u') {
        const hex = this.s.slice(this.i, this.i + 4)
        if (!/^[0-9a-f]{4}$/i.test(hex)) this.fail('Bad \\u escape')
        out += String.fromCharCode(parseInt(hex, 16))
        this.i += 4
      } else if (e in map) out += map[e]
      else this.fail('Bad escape')
    }
    if (!this.eat(q)) this.fail('Unclosed string')
    return out
  }

  or(): Expr {
    let a = this.and()
    for (this.ws(); this.eat('||'); this.ws()) a = { t: 'or', a, b: this.and() }
    return a
  }
  and(): Expr {
    let a = this.unary()
    for (this.ws(); this.eat('&&'); this.ws()) a = { t: 'and', a, b: this.unary() }
    return a
  }
  unary(): Expr {
    this.ws()
    if (this.eat('!') && !this.peek('=')) return { t: 'not', a: this.unary() }
    const a = this.primary()
    this.ws()
    const op = ['==', '!=', '<=', '>=', '<', '>'].find((o) => this.peek(o))
    if (!op) return a
    this.i += op.length
    this.ws()
    return { t: 'cmp', op, a, b: this.primary() }
  }
  primary(): Expr {
    this.ws()
    if (this.eat('(')) {
      const e = this.or()
      this.expect(')')
      return e
    }
    if (this.eat('$')) return { t: 'query', q: this.query('$') }
    if (this.eat('@')) return { t: 'query', q: this.query('@') }
    if (this.peek("'") || this.peek('"')) return { t: 'lit', value: this.string() }
    const num = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(this.s.slice(this.i))
    if (num) {
      this.i += num[0].length
      return { t: 'lit', value: Number(num[0]) }
    }
    for (const [word, value] of [['true', true], ['false', false], ['null', null]] as const) {
      if (this.peek(word) && !/\w/.test(this.s[this.i + word.length] ?? '')) {
        this.i += word.length
        return { t: 'lit', value }
      }
    }
    const fn = /^([a-z][a-z0-9_]*)\s*\(/.exec(this.s.slice(this.i))
    if (fn) {
      if (!(FUNCTIONS as readonly string[]).includes(fn[1])) this.fail(`Unknown function ${fn[1]}()`)
      this.i += fn[0].length
      const args: Expr[] = []
      this.ws()
      if (!this.peek(')')) {
        do args.push(this.or())
        while ((this.ws(), this.eat(',')))
      }
      this.expect(')')
      return { t: 'fn', name: fn[1], args }
    }
    this.fail('Expected a value, @ or $')
  }
}

export function parseJsonPath(path: string): Query {
  const p = new Parser(path.trim())
  if (!p.eat('$')) p.fail('A path starts with $')
  const q = p.query('$')
  p.ws()
  if (p.i < p.s.length) p.fail(`Unexpected "${p.s[p.i]}"`)
  return q
}

// ---- evaluation ----

const NOTHING = Symbol('nothing')

function children(node: Node): Node[] {
  const v = node.value
  if (Array.isArray(v)) return v.map((x, i) => ({ value: x, keys: [...node.keys, i] }))
  if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => ({ value: x, keys: [...node.keys, k] }))
  return []
}

function descendants(node: Node, out: Node[] = []): Node[] {
  out.push(node)
  for (const c of children(node)) descendants(c, out)
  return out
}

function slice(len: number, s: Extract<Selector, { t: 'slice' }>): number[] {
  const step = s.step ?? 1
  if (step === 0) return []
  const norm = (n: number) => (n >= 0 ? n : len + n)
  const out: number[] = []
  if (step > 0) {
    const lo = Math.min(Math.max(norm(s.start ?? 0), 0), len)
    const hi = Math.min(Math.max(norm(s.end ?? len), 0), len)
    for (let i = lo; i < hi; i += step) out.push(i)
  } else {
    const hi = Math.min(Math.max(norm(s.start ?? len - 1), -1), len - 1)
    const lo = Math.min(Math.max(s.end === undefined ? -1 : norm(s.end), -1), len - 1)
    for (let i = hi; i > lo; i += step) out.push(i)
  }
  return out
}

function select(node: Node, sel: Selector, root: unknown): Node[] {
  const v = node.value
  switch (sel.t) {
    case 'name':
      return v && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, sel.name)
        ? [{ value: (v as Record<string, unknown>)[sel.name], keys: [...node.keys, sel.name] }]
        : []
    case 'wild':
      return children(node)
    case 'index': {
      if (!Array.isArray(v)) return []
      const i = sel.index < 0 ? v.length + sel.index : sel.index
      return i >= 0 && i < v.length ? [{ value: v[i], keys: [...node.keys, i] }] : []
    }
    case 'slice':
      return Array.isArray(v) ? slice(v.length, sel).map((i) => ({ value: v[i], keys: [...node.keys, i] })) : []
    case 'filter':
      return children(node).filter((c) => truthy(evalExpr(sel.expr, c.value, root)))
  }
}

function run(q: Query, current: unknown, root: unknown): Node[] {
  let nodes: Node[] = [{ value: q.root === '$' ? root : current, keys: [] }]
  for (const seg of q.segments) {
    const from = seg.descendant ? nodes.flatMap((n) => descendants(n)) : nodes
    nodes = from.flatMap((n) => seg.selectors.flatMap((s) => select(n, s, root)))
  }
  return nodes
}

type Val = unknown | typeof NOTHING
/** Inside a filter: a value, or a list of nodes from a query. */
type Result = { nodes: Node[] } | { value: Val }

function evalExpr(e: Expr, current: unknown, root: unknown): Result {
  switch (e.t) {
    case 'lit':
      return { value: e.value }
    case 'query':
      return { nodes: run(e.q, current, root) }
    case 'not':
      return { value: !truthy(evalExpr(e.a, current, root)) }
    case 'and':
      return { value: truthy(evalExpr(e.a, current, root)) && truthy(evalExpr(e.b, current, root)) }
    case 'or':
      return { value: truthy(evalExpr(e.a, current, root)) || truthy(evalExpr(e.b, current, root)) }
    case 'cmp':
      return { value: compare(e.op, single(evalExpr(e.a, current, root)), single(evalExpr(e.b, current, root))) }
    case 'fn':
      return { value: callFn(e.name, e.args.map((a) => evalExpr(a, current, root))) }
  }
}

/** A query used as a value: its only node's value, or nothing. */
function single(r: Result): Val {
  if ('value' in r) return r.value
  return r.nodes.length === 1 ? r.nodes[0].value : NOTHING
}

/** A query tests for existence; a value tests as true unless it is false or nothing. */
function truthy(r: Result): boolean {
  if ('nodes' in r) return r.nodes.length > 0
  return r.value !== false && r.value !== NOTHING
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && deepEqual((a as never)[k], (b as never)[k]))
}

function compare(op: string, a: Val, b: Val): boolean {
  if (op === '==') return deepEqual(a, b)
  if (op === '!=') return !deepEqual(a, b)
  const comparable = (typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string')
  if (!comparable) return op === '<=' || op === '>=' ? deepEqual(a, b) : false
  const x = a as number | string
  const y = b as number | string
  return op === '<' ? x < y : op === '<=' ? x <= y : op === '>' ? x > y : x >= y
}

/** I-Regexp is close to a JS regex with the u flag; cache compiled patterns. */
const regexCache = new Map<string, RegExp | null>()
function regex(pattern: string, full: boolean): RegExp | null {
  const key = `${full ? 'f' : 's'}${pattern}`
  if (!regexCache.has(key)) {
    try {
      regexCache.set(key, new RegExp(full ? `^(?:${pattern})$` : pattern, 'u'))
    } catch {
      regexCache.set(key, null)
    }
  }
  return regexCache.get(key)!
}

function callFn(name: string, args: Result[]): Val {
  const arg = (i: number) => (args[i] ? single(args[i]) : NOTHING)
  switch (name) {
    case 'length': {
      const v = arg(0)
      if (typeof v === 'string') return [...v].length
      if (Array.isArray(v)) return v.length
      if (v && typeof v === 'object') return Object.keys(v).length
      return NOTHING
    }
    case 'count': {
      const r = args[0]
      return r && 'nodes' in r ? r.nodes.length : NOTHING
    }
    case 'value':
      return arg(0)
    case 'match':
    case 'search': {
      const s = arg(0)
      const p = arg(1)
      if (typeof s !== 'string' || typeof p !== 'string') return false
      return regex(p, name === 'match')?.test(s) ?? false
    }
  }
  return NOTHING
}

export function normalizedPath(keys: Key[]): string {
  return '$' + keys.map((k) => (typeof k === 'number' ? `[${k}]` : `['${k.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`)).join('')
}

/** Every node the path selects, in document order. Throws JsonPathError on a bad path. */
export function queryJsonPath(data: unknown, path: string): PathMatch[] {
  const q = parseJsonPath(path)
  return run(q, data, data).map((n) => ({ path: normalizedPath(n.keys), value: n.value }))
}
