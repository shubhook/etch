import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { useShell } from '../shell.ts'
import { ChevronIcon } from './icons.tsx'
import { useToast } from './Toast.tsx'

export interface ExportAction {
  id: string
  label: string
  /** Called synchronously inside the click/key handler so clipboard writes keep user-gesture permission. */
  run: () => void | Promise<void>
  /** Shorter label for buttons in the settings panel. */
  short?: string
  /** Toast shown on success. */
  done: string
  disabled?: boolean
}

/** Runs an export, toasts the result, and on success lets the shell save the state to history. */
export function useRunAction() {
  const toast = useToast()
  const { onExported } = useShell()
  return (action: ExportAction) => {
    let result: void | Promise<void>
    try {
      result = action.run()
    } catch (err) {
      result = Promise.reject(err)
    }
    Promise.resolve(result).then(
      () => {
        toast(action.done)
        onExported()
      },
      (err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error'),
    )
  }
}

/** The top bar's primary button. Opens a menu of the active tool's exports. */
export function ExportMenu({ actions }: { actions: ExportAction[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const run = useRunAction()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press inline-flex h-9 items-center gap-1.5 rounded-control bg-ink pr-2.5 pl-3.5 text-[13px] font-medium text-on-ink hover:opacity-90"
      >
        Export
        <ChevronIcon className={clsx('transition-transform duration-150 ease-out', open ? '-rotate-90' : 'rotate-90')} />
      </button>

      {open && (
        <div
          role="menu"
          className="enter-menu absolute top-[calc(100%+6px)] right-0 z-40 w-56 origin-top-right rounded-[12px] border border-line bg-panel p-1 shadow-frame"
        >
          {actions.map((action) => (
            <button
              key={action.id}
              role="menuitem"
              type="button"
              disabled={action.disabled}
              onClick={() => {
                setOpen(false)
                run(action)
              }}
              className="press flex h-9 w-full items-center rounded-control px-2.5 text-left text-[13px] hover:bg-sunken disabled:opacity-40"
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
