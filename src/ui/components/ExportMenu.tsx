import clsx from 'clsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MOD_KEY } from '../shell.ts'
import { ChevronIcon, PIXEL_EXPORT, PixelIcon } from './icons.tsx'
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

export function useRunAction() {
  const toast = useToast()
  return (action: ExportAction) => {
    let result: void | Promise<void>
    try {
      result = action.run()
    } catch (err) {
      result = Promise.reject(err)
    }
    Promise.resolve(result).then(
      () => toast(action.done),
      (err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error'),
    )
  }
}

/**
 * The top bar's primary button. Opens a menu of the active tool's exports;
 * Mod+E runs the first one directly.
 */
export function ExportMenu({ actions }: { actions: ExportAction[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const run = useRunAction()
  const latest = useRef(actions)
  useLayoutEffect(() => {
    latest.current = actions
  })

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        const first = latest.current.find((a) => !a.disabled)
        if (first) run(first)
      }
    }
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
    // run is recreated each render but only reads the toast function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-ink pr-2.5 pl-3 text-[13px] font-medium text-on-ink hover:opacity-90"
      >
        <PixelIcon rows={PIXEL_EXPORT} size={13} />
        Export
        <ChevronIcon className={clsx('transition-transform', open ? '-rotate-90' : 'rotate-90')} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-[calc(100%+6px)] right-0 z-40 w-60 rounded-[4px] border border-line bg-panel p-1 shadow-hard"
        >
          {actions.map((action, i) => (
            <button
              key={action.id}
              role="menuitem"
              type="button"
              disabled={action.disabled}
              onClick={() => {
                setOpen(false)
                run(action)
              }}
              className="flex h-9 w-full items-center justify-between rounded-[2px] px-2.5 text-left text-[13px] hover:bg-sunken disabled:opacity-40"
            >
              {action.label}
              {i === 0 && <span className="text-xs text-mute">{MOD_KEY}E</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
