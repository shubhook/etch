import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { CRON_PRESETS, describeCron, explainField, nextRuns, parseCron } from '../../../core/cron/cron.ts'
import type { CronState } from '../../../core/types.ts'
import { Row, Segmented, Slider, SwatchList, Toggle } from '../../components/controls.tsx'
import { TextTool } from '../../components/TextTool.tsx'
import type { ToolProps } from '../types.ts'
import { Glyph } from '../text/kit.tsx'
import { attempt, Help, LineInput, NumberedList } from '../data/kit.tsx'

const FIELD_HELP = [
  ['*', 'every value'],
  ['5', 'exactly 5'],
  ['1,15', 'a list'],
  ['9-17', 'a range'],
  ['*/10', 'every 10th'],
  ['MON-FRI', 'names for months and weekdays'],
]

/** The current time, refreshed each minute so the next runs stay current. */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/** Cron expressions in plain English, field by field, with the next run times. */
export function CronTool({ state, onChange }: ToolProps<'cron'>) {
  const set = <K extends keyof CronState>(k: K, v: CronState[K]) => onChange({ ...state, [k]: v })
  const now = useMinute()
  const result = useMemo(
    () =>
      attempt(() => {
        const parsed = parseCron(state.expression)
        return { parsed, description: describeCron(state.expression, state.use24Hour), runs: nextRuns(state.expression, now, state.count, state.utc) }
      }),
    [state.expression, state.use24Hour, state.count, state.utc, now],
  )
  const r = result.value
  const tz = state.utc ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone
  const fmt = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: r?.parsed.hasSeconds ? '2-digit' : undefined,
        hour12: !state.use24Hour,
        timeZone: state.utc ? 'UTC' : undefined,
      }),
    [state.use24Hour, state.utc, r?.parsed.hasSeconds],
  )
  const runs = r?.runs.map((d) => fmt.format(d)) ?? []

  const input = (
    <div className="flex min-h-64 flex-1 flex-col gap-4 bg-sunken p-4">
      <LineInput label="Cron expression" value={state.expression} onChange={(v) => set('expression', v)} placeholder="*/15 * * * *" invalid={!!result.error} />
      {r && <p className="m-0 text-[15px] leading-relaxed font-medium">{r.description}</p>}
      {r && (
        <div className={clsx('grid gap-2', r.parsed.hasSeconds ? 'grid-cols-3 @lg:grid-cols-6' : 'grid-cols-3 @lg:grid-cols-5')}>
          {r.parsed.fields.map((f) => (
            <div key={f.field.name} className="flex min-w-0 flex-col gap-1 rounded-float border border-line bg-panel p-2">
              <code className="truncate font-mono text-[15px]">{f.raw}</code>
              <span className="text-[12px] text-mute">{f.field.name}</span>
              <span className="text-[12px] [overflow-wrap:anywhere]">{explainField(f)}</span>
            </div>
          ))}
        </div>
      )}
      <Help>
        Five fields: minute, hour, day of month, month, day of week. Add a sixth at the start for seconds. Macros such as @daily and @hourly work too. When both day fields
        are set, a day matching either one runs, as in standard cron.
      </Help>
    </div>
  )

  return (
    <TextTool
      toolId="cron"
      docName={state.name}
      fallbackName="cron-schedule"
      extension="txt"
      inputView={input}
      inputLabel="Expression"
      outputLabel="Next runs"
      outputMeta={r ? tz : undefined}
      outputText={r ? [r.description, '', ...runs].join('\n') : ''}
      error={result.error}
      output={<NumberedList items={runs} empty="No run in the next four years." />}
      left={[
        {
          id: 'presets',
          title: 'Presets',
          controls: 1,
          content: (
            <SwatchList
              label="Presets"
              value={state.expression.trim()}
              onChange={(v) => set('expression', v)}
              options={CRON_PRESETS.map((p) => ({ value: p.expression, name: p.name, swatch: <Glyph text="⏱" />, hint: p.expression }))}
            />
          ),
        },
      ]}
      right={[
        {
          id: 'options',
          title: 'Options',
          controls: 3,
          content: (
            <>
              <Row label="Time zone">
                <Segmented
                  label="Time zone"
                  value={state.utc ? 'utc' : 'local'}
                  options={[
                    { value: 'local', label: 'Local' },
                    { value: 'utc', label: 'UTC' },
                  ]}
                  onChange={(v) => set('utc', v === 'utc')}
                />
              </Row>
              <Toggle label="24-hour clock" checked={state.use24Hour} onChange={(v) => set('use24Hour', v)} />
              <Slider id="cron-count" label="Runs to show" value={state.count} min={1} max={50} onChange={(v) => set('count', v)} />
            </>
          ),
        },
        {
          id: 'syntax',
          title: 'Syntax',
          controls: 0,
          content: (
            <dl className="m-0 flex flex-col gap-2 text-[12px]">
              {FIELD_HELP.map(([token, meaning]) => (
                <div key={token} className="flex items-baseline gap-3">
                  <dt className="w-16 shrink-0 font-mono text-ink">{token}</dt>
                  <dd className="m-0 text-mute">{meaning}</dd>
                </div>
              ))}
            </dl>
          ),
        },
      ]}
    />
  )
}
