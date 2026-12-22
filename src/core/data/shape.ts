// Structural type inference over parsed JSON. Both the JSON Schema and the
// TypeScript generators read from this, so they agree on what a sample means.

export type Shape =
  | { kind: 'null' }
  | { kind: 'boolean' }
  | { kind: 'integer' }
  | { kind: 'number' }
  | { kind: 'string'; samples: string[] }
  | { kind: 'array'; items: Shape | null }
  | { kind: 'object'; fields: Map<string, Field> }
  | { kind: 'union'; options: Shape[] }

export interface Field {
  shape: Shape
  /** Missing from at least one object in the sample. */
  optional: boolean
}

export function inferShape(value: unknown): Shape {
  if (value === null) return { kind: 'null' }
  if (typeof value === 'boolean') return { kind: 'boolean' }
  if (typeof value === 'number') return Number.isInteger(value) ? { kind: 'integer' } : { kind: 'number' }
  if (typeof value === 'string') return { kind: 'string', samples: [value] }
  if (Array.isArray(value)) {
    return { kind: 'array', items: value.reduce<Shape | null>((acc, v) => (acc ? mergeShapes(acc, inferShape(v)) : inferShape(v)), null) }
  }
  if (typeof value === 'object') {
    const fields = new Map<string, Field>()
    for (const [k, v] of Object.entries(value)) fields.set(k, { shape: inferShape(v), optional: false })
    return { kind: 'object', fields }
  }
  return { kind: 'null' }
}

function options(s: Shape): Shape[] {
  return s.kind === 'union' ? s.options : [s]
}

/** The shape that describes values of either shape. */
export function mergeShapes(a: Shape, b: Shape): Shape {
  const out: Shape[] = []
  for (const s of [...options(a), ...options(b)]) {
    const i = out.findIndex((o) => sameKind(o, s))
    if (i < 0) out.push(s)
    else out[i] = mergeSame(out[i], s)
  }
  return out.length === 1 ? out[0] : { kind: 'union', options: out }
}

// integer and number merge into number.
function sameKind(a: Shape, b: Shape): boolean {
  const k = (s: Shape) => (s.kind === 'integer' ? 'number' : s.kind)
  return k(a) === k(b)
}

function mergeSame(a: Shape, b: Shape): Shape {
  if (a.kind === 'integer' && b.kind === 'integer') return a
  if ((a.kind === 'integer' || a.kind === 'number') && (b.kind === 'integer' || b.kind === 'number')) return { kind: 'number' }
  if (a.kind === 'string' && b.kind === 'string') {
    b.samples.forEach((sample) => a.samples.push(sample))
    return a
  }
  if (a.kind === 'array' && b.kind === 'array') {
    return { kind: 'array', items: a.items && b.items ? mergeShapes(a.items, b.items) : (a.items ?? b.items) }
  }
  if (a.kind === 'object' && b.kind === 'object') {
    const fields = new Map<string, Field>()
    for (const [k, f] of a.fields) {
      const other = b.fields.get(k)
      fields.set(k, other ? { shape: mergeShapes(f.shape, other.shape), optional: f.optional || other.optional } : { ...f, optional: true })
    }
    for (const [k, f] of b.fields) if (!a.fields.has(k)) fields.set(k, { ...f, optional: true })
    return { kind: 'object', fields }
  }
  return a
}

/** A JSON Schema string format the samples all match, if any. */
export function detectFormat(samples: string[]): string | undefined {
  if (!samples.length) return undefined
  const tests: [string, RegExp][] = [
    ['date-time', /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i],
    ['date', /^\d{4}-\d{2}-\d{2}$/],
    ['time', /^\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/i],
    ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
    ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
    ['uri', /^[a-z][a-z0-9+.-]*:\/\/\S+$/i],
    ['ipv4', /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/],
  ]
  return tests.find(([format, re]) => samples.every((s) => {
    if (!re.test(s)) return false
    if (!format.startsWith('date')) return true
    const day = s.slice(0, 10)
    const date = new Date(day)
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day)
  }))?.[0]
}
