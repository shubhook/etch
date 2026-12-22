import { useEffect, useState } from 'react'
import { inZone, parseTime, relative, TIME_ZONES } from '../../../core/dev/timestamp.ts'
import { Button } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import { attempt, Help, LineInput } from '../data/kit.tsx'
import { GroupHeading, rowsText, ValueRows, type ValueRow } from '../net/ValueRows.tsx'
import type { ToolProps } from '../types.ts'

const zoneName = (z: string) => (z === 'local' ? `Here (${Intl.DateTimeFormat().resolvedOptions().timeZone})` : (z.split('/')[1]?.replace('_', ' ') ?? z))

/** Unix time to dates and back. With no input it follows the clock. */
export function TimestampTool({ state, onChange }: ToolProps<'timestamp'>) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const set = (input: string) => onChange({ ...state, input })
  const live = !state.input.trim()
  const { value: time, error } = attempt(() => (live ? { ms: now, kind: 'date' as const } : parseTime(state.input)))

  const values: ValueRow[] = time
    ? [
        { label: 'Seconds', value: String(Math.floor(time.ms / 1000)) },
        { label: 'Milliseconds', value: String(time.ms) },
        { label: 'ISO 8601', value: new Date(time.ms).toISOString() },
        { label: 'HTTP date', value: new Date(time.ms).toUTCString() },
        { label: 'Relative', value: live ? 'now' : relative(time.ms, now) },
      ]
    : []
  const zones: ValueRow[] = time ? TIME_ZONES.map((z) => ({ label: zoneName(z), value: inZone(time.ms, z) })) : []

  return (
    <TextTool
      toolId="timestamp"
      docName={state.name}
      fallbackName="timestamp"
      extension="txt"
      inputLabel="Time"
      stacked
      inputMeta={live ? 'Following the clock' : time?.kind === 'date' ? 'Read as a date' : time ? `Read as Unix ${time.kind}` : null}
      inputView={
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-5 pt-1 pb-5">
          <LineInput label="Unix time or date" value={state.input} onChange={set} placeholder={String(Math.floor(now / 1000))} invalid={!!error} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => set(String(Math.floor(Date.now() / 1000)))}>Set to now</Button>
            <Button onClick={() => set(new Date(new Date().setHours(0, 0, 0, 0)).toISOString())}>Start of today</Button>
            {!live && (
              <Button variant="ghost" onClick={() => set('')}>
                Follow the clock
              </Button>
            )}
          </div>
          <Help>Unix time in seconds, milliseconds, microseconds or nanoseconds, told apart by length. Dates such as 2026-01-01T00:00:00Z or 1 Jan 2026 work too. A date without a zone is read in yours.</Help>
        </div>
      }
      outputLabel="Same moment"
      outputText={time ? rowsText([...values, ...zones]) : ''}
      outputMeta={null}
      error={error}
      output={
        <div className="@container">
          <div className="grid gap-4 @3xl:grid-cols-2">
            <ValueRows rows={values} />
            <div>
              <GroupHeading>Time zones</GroupHeading>
              <ValueRows rows={zones} />
            </div>
          </div>
        </div>
      }
    />
  )
}
