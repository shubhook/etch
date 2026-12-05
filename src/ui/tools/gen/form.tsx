import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Inputs inside a canvas pane: the pane is sunken, so fields sit on the panel
 * color. Same 32px height and radius as panel fields; `paneInput` caps the
 * width at 480px, `paneInputWide` is for a field that shares its row.
 */
export const paneInputWide =
  'h-control w-full shrink-0 rounded-control border border-line bg-panel px-3 text-[13px] outline-none placeholder:text-mute focus:border-mute/50'

export const paneInput = `${paneInputWide} max-w-[480px]`

export const paneTextarea =
  'min-h-24 w-full resize-y rounded-control border border-line bg-panel px-3 py-2 text-[13px] leading-relaxed outline-none placeholder:text-mute focus:border-mute/50'

/** The input pane body for form-style tools. */
export function FormPane({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('flex min-h-64 flex-1 flex-col gap-4 overflow-y-auto bg-sunken p-4', className)}>{children}</div>
}

/** A label above its control, with an optional note on the right (e.g. a character count). */
export function Field({ label, htmlFor, note, children }: { label: string; htmlFor?: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[12px] font-medium text-mute">
          {label}
        </label>
        {note && <span className="text-[12px] text-mute tabular-nums">{note}</span>}
      </div>
      {children}
    </div>
  )
}

/** Soft notes under an output, e.g. lint warnings. */
export function Notes({ items, tone = 'warn' }: { items: string[]; tone?: 'warn' | 'mute' }) {
  if (!items.length) return null
  return (
    <ul className={clsx('m-0 flex list-none flex-col gap-1 border-t border-line px-4 py-3 text-[12px]', tone === 'warn' ? 'text-warn' : 'text-mute')}>
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  )
}
