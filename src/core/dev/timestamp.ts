// Unix time in seconds, milliseconds, microseconds or nanoseconds, and dates.

export const TIME_ZONES = ['local', 'UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'] as const

export interface ParsedTime {
  /** Milliseconds since 1970 in UTC. */
  ms: number
  /** What the input was read as. */
  kind: 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds' | 'date'
}

const UNITS = [
  { below: 1e11, kind: 'seconds', toMs: 1000 },
  { below: 1e14, kind: 'milliseconds', toMs: 1 },
  { below: 1e17, kind: 'microseconds', toMs: 1e-3 },
  { below: Infinity, kind: 'nanoseconds', toMs: 1e-6 },
] as const

/** A number is Unix time, its unit told by its size. Anything else is read as a date. */
export function parseTime(input: string): ParsedTime {
  const text = input.trim()
  let ms: number
  let kind: ParsedTime['kind'] = 'date'
  if (/^[+-]?\d+(\.\d+)?$/.test(text)) {
    const n = Number(text)
    const unit = UNITS.find((u) => Math.abs(n) < u.below)!
    kind = unit.kind
    // Micro- and nanoseconds have more digits than a number holds, so whole ones divide as BigInt.
    const per = kind === 'nanoseconds' ? 1_000_000n : kind === 'microseconds' ? 1000n : 0n
    if (per && !text.includes('.')) {
      const big = BigInt(text)
      ms = Number(big / per - (big % per < 0n ? 1n : 0n))
    } else ms = Math.floor(n * unit.toMs)
  } else ms = Date.parse(text)
  // The range Date can hold.
  if (!(Math.abs(ms) <= 8.64e15)) throw new Error('Not a Unix time or a date. Try 1767225600 or 2026-01-01T00:00:00Z.')
  return { ms, kind }
}

/** The date in one time zone, e.g. "Thu, 1 Jan 2026, 05:30:00 GMT+5:30". */
export function inZone(ms: number, zone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'shortOffset',
    timeZone: zone === 'local' ? undefined : zone,
  }).format(ms)
}

const STEPS = [
  ['year', 31_557_600],
  ['month', 2_629_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
] as const

/** "3 days ago", "in 2 hours". */
export function relative(ms: number, now: number): string {
  const seconds = Math.round((ms - now) / 1000)
  const [unit, size] = STEPS.find(([, s]) => Math.abs(seconds) >= s) ?? STEPS[5]
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.trunc(seconds / size), unit)
}
