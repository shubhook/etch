// Pieces shared by the parser tools (group B).

import clsx from 'clsx'
import type { ReactNode } from 'react'
import { mainFieldClass } from '../../components/controls.tsx'
import type { TextToolError } from '../../components/TextTool.tsx'

/** Run a computation that may throw; the error becomes the output pane's message. */
export function attempt<T>(fn: () => T): { value: T; error: null } | { value: null; error: TextToolError } {
  try {
    return { value: fn(), error: null }
  } catch (err) {
    const e = err as { message?: string; line?: number; column?: number }
    return { value: null, error: { message: e?.message ?? String(err), line: e?.line, column: e?.column } }
  }
}

/** A large single-line mono field at the top of an input pane (URL, cron expression, version). */
export function LineInput({
  label,
  value,
  onChange,
  placeholder,
  invalid,
  wide = false,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  invalid?: boolean
  /** Fills the pane, for long values. */
  wide?: boolean
}) {
  return (
    <input
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      className={clsx(
        mainFieldClass,
        'outline-none hover:border-line-strong focus:border-mute',
        invalid ? 'border-del-ink/50' : 'border-line',
        wide && 'max-w-none!',
      )}
    />
  )
}

/** A mono textarea that fills the rest of an input pane, edge to edge. */
export function FillTextarea({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <textarea
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      autoComplete="off"
      wrap="off"
      className="min-h-40 w-full flex-1 resize-none bg-transparent px-5 py-3 font-mono text-[13px] leading-[22px] outline-none"
    />
  )
}

/** Plain help text under an input. */
export function Help({ children }: { children: ReactNode }) {
  return <p className="m-0 text-[12px] leading-relaxed text-mute">{children}</p>
}

/** "Valid" / "Invalid" for a validation readout. */
export function Status({ empty, ok, label }: { empty: boolean; ok: boolean; label: string }) {
  if (empty) return <>—</>
  return ok ? <span className="text-add-ink">{label}</span> : <span className="text-del-ink">Invalid</span>
}

/** A numbered list of short mono lines in an output pane. */
export function NumberedList({ items, empty = 'Nothing to show yet.' }: { items: ReactNode[]; empty?: string }) {
  if (!items.length) return <p className="m-0 px-5 py-3 text-[13px] text-mute">{empty}</p>
  return (
    <ol className="m-0 list-none p-0 font-mono text-[13px] leading-relaxed">
      {items.map((item, i) => (
        <li key={i} className="flex gap-4 px-5 py-1.5">
          <span className="w-6 shrink-0 text-right text-faint tabular-nums select-none">{i + 1}</span>
          <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] select-text">{item}</span>
        </li>
      ))}
    </ol>
  )
}
