import type { ReactNode } from 'react'
import { CopyButton } from '../crypto/CopyButton.tsx'

export interface ValueRow {
  label: string
  value: string
  /** Shown instead of a Copy button, e.g. for counts. */
  noCopy?: boolean
  hint?: ReactNode
}

/**
 * Label / value / Copy rows for calculator output. On a narrow pane the value
 * drops under its label so long IPv6 values get the full width.
 */
export function ValueRows({ rows }: { rows: ValueRow[] }) {
  return (
    <dl className="@container m-0 flex flex-col px-2">
      {rows.map((r) => (
        <div
          key={r.label}
          className="grid min-h-bar grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control pr-1 pl-3 hover:bg-field @md:grid-cols-[128px_minmax(0,1fr)_auto]"
        >
          <dt className="col-start-1 row-start-1 text-[13px] text-mute">{r.label}</dt>
          <dd className="col-span-2 col-start-1 row-start-2 m-0 pr-3 pb-2 font-mono text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere] select-all @md:col-span-1 @md:col-start-2 @md:row-start-1 @md:py-2 @md:pr-0">
            {r.value}
            {r.hint && <span className="ml-2 font-sans text-[12px] text-mute select-none">{r.hint}</span>}
          </dd>
          <div className="col-start-2 row-start-1 flex h-control justify-end @md:col-start-3">{!r.noCopy && <CopyButton text={r.value} what={r.label} />}</div>
        </div>
      ))}
    </dl>
  )
}

/** The rows as "label: value" lines, for Copy output and Download. */
export function rowsText(rows: ValueRow[]): string {
  return rows.map((r) => `${r.label}: ${r.value}`).join('\n')
}

/** A heading between groups of rows in an output pane. */
export function GroupHeading({ children }: { children: ReactNode }) {
  return <h3 className="m-0 mt-4 flex h-bar items-center px-5 text-[13px] first:mt-0 font-medium">{children}</h3>
}
