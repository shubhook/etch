// Cron expressions: validation, a field-by-field breakdown and the next run
// times, computed here. cronstrue writes the English description.

import cronstrue from 'cronstrue'

export interface CronField {
  name: 'second' | 'minute' | 'hour' | 'day of month' | 'month' | 'day of week'
  min: number
  max: number
  names?: string[]
}

const FIELDS: CronField[] = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] },
  // 7 is also Sunday.
  { name: 'day of week', min: 0, max: 7, names: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
]
const SECONDS: CronField = { name: 'second', min: 0, max: 59 }

export const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

export interface ParsedField {
  field: CronField
  raw: string
  values: number[]
  /** `*` (or `?`): every value. */
  any: boolean
}

export interface ParsedCron {
  /** After expanding a macro like @daily. */
  expression: string
  hasSeconds: boolean
  fields: ParsedField[]
}

function parseField(raw: string, field: CronField): ParsedField {
  const values = new Set<number>()
  const any = raw === '*' || raw === '?'
  const num = (s: string): number => {
    const named = field.names?.indexOf(s.toLowerCase()) ?? -1
    if (named >= 0) return field.name === 'month' ? named + 1 : named
    if (!/^\d+$/.test(s)) throw new Error(`"${s}" is not a valid ${field.name}`)
    const n = Number(s)
    if (n < field.min || n > field.max) throw new Error(`${field.name[0].toUpperCase()}${field.name.slice(1)} ${n} is outside ${field.min}–${field.max}`)
    return n
  }
  for (const part of raw.split(',')) {
    if (/[LW#]/i.test(part) && !field.names?.some((n) => part.toLowerCase().includes(n))) {
      throw new Error(`"${part}" uses L, W or #, which only Quartz-style schedulers support`)
    }
    const [range, stepRaw] = part.split('/')
    if (stepRaw !== undefined && !/^\d+$/.test(stepRaw)) throw new Error(`"${part}" has an invalid step`)
    const step = stepRaw === undefined ? 1 : Number(stepRaw)
    if (step < 1) throw new Error(`"${part}" has a step of 0`)
    let lo: number
    let hi: number
    if (range === '*' || range === '?') [lo, hi] = [field.min, field.max]
    else if (range.includes('-')) {
      const [a, b] = range.split('-')
      ;[lo, hi] = [num(a), num(b)]
      if (lo > hi) throw new Error(`"${range}" runs backwards`)
    } else {
      lo = num(range)
      // "5/15" means from 5 to the end, every 15.
      hi = stepRaw === undefined ? lo : field.max
    }
    for (let v = lo; v <= hi; v += step) values.add(v)
  }
  // Sunday is 0 or 7.
  if (field.name === 'day of week' && values.has(7)) {
    values.delete(7)
    values.add(0)
  }
  return { field, raw, values: [...values].sort((a, b) => a - b), any }
}

export function parseCron(input: string): ParsedCron {
  const trimmed = input.trim().replace(/\s+/g, ' ')
  if (!trimmed) throw new Error('Enter a cron expression, e.g. */15 * * * *')
  if (trimmed.toLowerCase() === '@reboot') throw new Error('@reboot runs once at startup, so it has no schedule to show')
  const expression = CRON_MACROS[trimmed.toLowerCase()] ?? trimmed
  const parts = expression.split(' ')
  if (parts.length !== 5 && parts.length !== 6) {
    throw new Error(`Expected 5 fields (minute hour day month weekday) or 6 with seconds first; found ${parts.length}`)
  }
  const hasSeconds = parts.length === 6
  const defs = hasSeconds ? [SECONDS, ...FIELDS] : FIELDS
  return { expression, hasSeconds, fields: parts.map((p, i) => parseField(p, defs[i])) }
}

/** English description, e.g. "At 09:00 AM, Monday through Friday". */
export function describeCron(expression: string, use24Hour: boolean): string {
  const parsed = parseCron(expression)
  return cronstrue.toString(parsed.expression, { use24HourTimeFormat: use24Hour, verbose: false, throwExceptionOnParseError: true })
}

/**
 * The next `count` times the schedule fires after `from`, in UTC or local
 * time. Day of month and day of week combine with OR when both are
 * restricted, as in Vixie cron.
 */
export function nextRuns(expression: string, from: Date, count: number, utc: boolean): Date[] {
  const { fields, hasSeconds } = parseCron(expression)
  const f = hasSeconds ? fields : [{ ...fields[0], values: [0], any: false, raw: '0' } as ParsedField, ...fields]
  const [sec, min, hour, dom, mon, dow] = f.map((x) => new Set(x.values))
  const domAny = f[3].any
  const dowAny = f[5].any

  const get = (d: Date) =>
    utc
      ? { Y: d.getUTCFullYear(), M: d.getUTCMonth() + 1, D: d.getUTCDate(), h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds(), w: d.getUTCDay() }
      : { Y: d.getFullYear(), M: d.getMonth() + 1, D: d.getDate(), h: d.getHours(), m: d.getMinutes(), s: d.getSeconds(), w: d.getDay() }
  const make = (Y: number, M: number, D: number, h = 0, m = 0, s = 0) =>
    utc ? new Date(Date.UTC(Y, M - 1, D, h, m, s)) : new Date(Y, M - 1, D, h, m, s)

  const dayMatches = (t: ReturnType<typeof get>) => {
    const byDom = dom.has(t.D)
    const byDow = dow.has(t.w)
    if (domAny && dowAny) return true
    if (domAny) return byDow
    if (dowAny) return byDom
    return byDom || byDow
  }

  const out: Date[] = []
  let d = new Date(Math.floor(from.getTime() / 1000) * 1000 + 1000)
  // Four years covers every Feb 29 schedule; stop there if nothing matches.
  const limit = from.getTime() + 4 * 366 * 86_400_000
  while (out.length < count && d.getTime() <= limit) {
    const t = get(d)
    if (!mon.has(t.M)) {
      d = make(t.Y, t.M + 1, 1)
      continue
    }
    if (!dayMatches(t)) {
      d = make(t.Y, t.M, t.D + 1)
      continue
    }
    if (!hour.has(t.h)) {
      const next = make(t.Y, t.M, t.D, t.h + 1)
      // A DST jump can land on the same hour; always move forward.
      d = next.getTime() > d.getTime() ? next : new Date(d.getTime() + 3_600_000)
      continue
    }
    if (!min.has(t.m)) {
      d = make(t.Y, t.M, t.D, t.h, t.m + 1)
      continue
    }
    if (!sec.has(t.s)) {
      d = new Date(d.getTime() + 1000)
      continue
    }
    out.push(d)
    d = new Date(d.getTime() + 1000)
  }
  return out
}

/** One line per field: what it allows, in words. */
export function explainField(f: ParsedField): string {
  if (f.any) return `every ${f.field.name}`
  const label = (v: number) => {
    if (f.field.name === 'month') return f.field.names![v - 1].replace(/^./, (c) => c.toUpperCase())
    if (f.field.name === 'day of week') return f.field.names![v].replace(/^./, (c) => c.toUpperCase())
    return String(v)
  }
  const vals = f.values
  if (vals.length > 12) return `${vals.length} values: ${vals.slice(0, 6).map(label).join(', ')}, …`
  return vals.map(label).join(', ')
}

export const CRON_PRESETS: { name: string; expression: string }[] = [
  { name: 'Every minute', expression: '* * * * *' },
  { name: 'Every 5 minutes', expression: '*/5 * * * *' },
  { name: 'Every 15 minutes', expression: '*/15 * * * *' },
  { name: 'Every hour', expression: '0 * * * *' },
  { name: 'Every 6 hours', expression: '0 */6 * * *' },
  { name: 'Daily at midnight', expression: '0 0 * * *' },
  { name: 'Daily at 9:00', expression: '0 9 * * *' },
  { name: 'Weekdays at 9:00', expression: '0 9 * * 1-5' },
  { name: 'Every Monday', expression: '0 0 * * 1' },
  { name: 'First of the month', expression: '0 0 1 * *' },
  { name: 'Every quarter', expression: '0 0 1 */3 *' },
  { name: 'Every year', expression: '0 0 1 1 *' },
]
