import { describe, expect, it } from 'vitest'
import { CRON_PRESETS, describeCron, explainField, nextRuns, parseCron } from './cron.ts'

const at = (iso: string) => new Date(iso)
const iso = (d: Date[]) => d.map((x) => x.toISOString().slice(0, 16))

describe('cron', () => {
  it('parses lists, ranges, steps and names', () => {
    const p = parseCron('*/15 9-17 * JAN,jul MON-FRI')
    expect(p.fields.map((f) => f.values)).toEqual([[0, 15, 30, 45], [9, 10, 11, 12, 13, 14, 15, 16, 17], Array.from({ length: 31 }, (_, i) => i + 1), [1, 7], [1, 2, 3, 4, 5]])
    expect(parseCron('0 0 * * 7').fields[4].values).toEqual([0])
    expect(parseCron('@daily').expression).toBe('0 0 * * *')
    expect(parseCron('5/20 * * * *').fields[0].values).toEqual([5, 25, 45])
  })
  it('rejects bad input clearly', () => {
    expect(() => parseCron('* * *')).toThrow(/Expected 5 fields/)
    expect(() => parseCron('60 * * * *')).toThrow(/outside 0–59/)
    expect(() => parseCron('0 0 L * *')).toThrow(/Quartz/)
    expect(() => parseCron('0 0 * * 5-1')).toThrow(/backwards/)
  })
  it('describes in English', () => {
    expect(describeCron('0 9 * * 1-5', true)).toBe('At 09:00, Monday through Friday')
    for (const p of CRON_PRESETS) expect(describeCron(p.expression, false)).toBeTruthy()
  })
  it('computes next runs in UTC', () => {
    expect(iso(nextRuns('*/15 * * * *', at('2025-01-01T10:07:30Z'), 3, true))).toEqual(['2025-01-01T10:15', '2025-01-01T10:30', '2025-01-01T10:45'])
    expect(iso(nextRuns('0 9 * * 1-5', at('2025-01-03T12:00:00Z'), 2, true))).toEqual(['2025-01-06T09:00', '2025-01-07T09:00'])
    expect(iso(nextRuns('0 0 29 2 *', at('2025-01-01T00:00:00Z'), 1, true))).toEqual(['2028-02-29T00:00'])
    // Day of month OR day of week when both are set.
    expect(iso(nextRuns('0 0 1 * 1', at('2025-01-01T00:00:00Z'), 3, true))).toEqual(['2025-01-06T00:00', '2025-01-13T00:00', '2025-01-20T00:00'])
    expect(nextRuns('*/30 * * * * *', at('2025-01-01T00:00:10Z'), 2, true).map((d) => d.toISOString())).toEqual(['2025-01-01T00:00:30.000Z', '2025-01-01T00:01:00.000Z'])
    expect(nextRuns('0 0 31 2 *', at('2025-01-01T00:00:00Z'), 1, true)).toEqual([])
  })
  it('explains fields', () => {
    const p = parseCron('0 9 * 1,6 1-5')
    expect(p.fields.map(explainField)).toEqual(['0', '9', 'every day of month', 'Jan, Jun', 'Mon, Tue, Wed, Thu, Fri'])
  })
})
