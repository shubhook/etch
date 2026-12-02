import clsx from 'clsx'
import { useRef, useState } from 'react'

export interface ExportAction {
  id: string
  label: string
  /** Runs inside the click handler. Start clipboard writes synchronously (see copyBlobToClipboard). */
  run: () => void | Promise<void>
  disabled?: boolean
  /** Text shown briefly after success. Defaults to "Done". */
  doneLabel?: string
}

type Status = { id: string; kind: 'busy' | 'done' | 'error'; message?: string }

export function ExportBar({ actions }: { actions: ExportAction[] }) {
  const [status, setStatus] = useState<Status | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  function handle(action: ExportAction) {
    clearTimeout(timer.current)
    setStatus({ id: action.id, kind: 'busy' })
    // Call run() synchronously so clipboard writes keep the user-gesture permission.
    let result: void | Promise<void>
    try {
      result = action.run()
    } catch (err) {
      result = Promise.reject(err)
    }
    Promise.resolve(result)
      .then(
        () => setStatus({ id: action.id, kind: 'done' }),
        (err: unknown) =>
          setStatus({
            id: action.id,
            kind: 'error',
            message: err instanceof Error ? err.message : String(err),
          }),
      )
      .finally(() => {
        timer.current = setTimeout(() => setStatus(null), 2500)
      })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.map((action) => {
        const s = status?.id === action.id ? status : null
        return (
          <button
            key={action.id}
            type="button"
            disabled={action.disabled || s?.kind === 'busy'}
            onClick={() => handle(action)}
            className={clsx(
              'rounded-md border px-3 py-1.5 text-sm disabled:opacity-50',
              s?.kind === 'error'
                ? 'border-red-300 text-red-700'
                : 'border-zinc-300 text-zinc-800 hover:bg-zinc-100',
            )}
          >
            {s?.kind === 'busy'
              ? 'Working…'
              : s?.kind === 'done'
                ? (action.doneLabel ?? 'Done')
                : s?.kind === 'error'
                  ? 'Failed'
                  : action.label}
          </button>
        )
      })}
      {status?.kind === 'error' && status.message && (
        <span className="text-xs text-red-700">{status.message}</span>
      )}
    </div>
  )
}
