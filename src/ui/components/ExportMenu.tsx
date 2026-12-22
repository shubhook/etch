import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { toast } from 'sonner'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'
import { useShell } from '../shell.ts'
import { useDismiss } from '../useDismiss.ts'
import { Icon } from './icons.tsx'

export interface ExportAction {
  id: string
  label: string
  /** Called synchronously inside the click/key handler so clipboard writes keep user-gesture permission. */
  run: () => void | Promise<void>
  /** Shorter label for the top bar's button. */
  short?: string
  /** Toast shown on success. */
  done: string
  disabled?: boolean
}

/** Runs an export and toasts the result. On success the shell saves the document as it was when the export started. */
export function useRunAction() {
  const { beginExport } = useShell()
  return (action: ExportAction) => {
    const save = beginExport()
    let result: void | Promise<void>
    try {
      result = action.run()
    } catch (err) {
      result = Promise.reject(err)
    }
    Promise.resolve(result).then(
      () => {
        toast.success(action.done)
        save()
      },
      (err: unknown) => toast.error(err instanceof Error ? err.message : String(err)),
    )
  }
}

const ITEM =
  'flex h-control w-full items-center gap-2.5 rounded-inner px-2.5 text-left text-[13px] text-mute outline-none hover:bg-hover hover:text-ink focus:bg-hover focus:text-ink disabled:pointer-events-none disabled:opacity-40'

const icon = (label: string) => (/^copy/i.test(label) ? 'copy' : 'download-simple')

/**
 * The tool's main export as one click, with the others and "Copy link" in a
 * menu beside it.
 */
export function ExportMenu({ actions }: { actions: ExportAction[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const run = useRunAction()
  const { copyLink, docName, setDocName } = useShell()
  useDismiss(open, root, () => setOpen(false))

  const main = actions[0]
  const rest = actions.slice(1)

  const items = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)') ?? [])]
  useEffect(() => {
    if (open) items()[0]?.focus()
  }, [open])

  function onKeyDown(e: KeyboardEvent) {
    const list = items()
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[e.key]
    if (go !== undefined) {
      e.preventDefault()
      list.at(go % list.length)?.focus()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
  }

  function pick(action: () => void) {
    setOpen(false)
    trigger.current?.focus()
    action()
  }

  return (
    <div ref={root} className="relative flex shrink-0">
      {main && (
        <button
          type="button"
          disabled={main.disabled}
          onClick={() => run(main)}
          className="hit inline-flex h-control items-center gap-2 rounded-l-control bg-primary pr-3 pl-2.5 text-[13px] font-medium whitespace-nowrap text-on-primary hover:bg-primary-hover disabled:bg-fill disabled:text-mute"
        >
          <Icon name={icon(main.label)} />
          {/* Phones only have room for the verb. */}
          <span className="max-sm:hidden">{main.short ?? main.label}</span>
          <span className="sm:hidden">{main.label.split(' ')[0]}</span>
        </button>
      )}
      <button
        ref={trigger}
        type="button"
        aria-label="More ways to export"
        title="More ways to export"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={
          main
            ? clsx(
                'ml-px inline-flex h-control w-7 items-center justify-center rounded-r-control',
                main.disabled ? 'bg-fill text-mute hover:text-ink' : 'bg-primary text-on-primary hover:bg-primary-hover',
              )
            : 'inline-flex size-control items-center justify-center rounded-control text-mute hover:bg-hover hover:text-ink'
        }
      >
        <motion.span className="flex" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={MOVE}>
          <Icon name="caret-down" size={12} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            onBlur={(e) => {
              if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false)
            }}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, scale: 0.97, transition: EXIT }}
            className="absolute top-[calc(100%+8px)] right-0 z-40 w-60 origin-top-right rounded-[12px] border border-line-strong bg-pop p-1.5 shadow-pop"
          >
            <label className="mb-1.5 flex h-control items-center gap-2 rounded-inner bg-hover px-2.5 text-[13px]">
              <span className="shrink-0 text-mute">Name</span>
              <input
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                onBlur={() => docName !== docName.trim() && setDocName(docName.trim())}
                onKeyDown={(e) => {
                  if (e.key === 'Tab' && !e.shiftKey) {
                    e.preventDefault()
                    items()[0]?.focus()
                  }
                  if (e.key !== 'Enter' && e.key !== 'Escape') return
                  e.stopPropagation()
                  setOpen(false)
                  trigger.current?.focus()
                }}
                placeholder="Untitled"
                maxLength={80}
                spellCheck={false}
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-right outline-none"
              />
            </label>
            <div ref={menu} id={menuId} role="menu" onKeyDown={onKeyDown}>
            {rest.map((action) => (
              <motion.button
                whileTap={TAP}
                transition={TAP_TRANSITION}
                key={action.id}
                role="menuitem"
                tabIndex={-1}
                type="button"
                disabled={action.disabled}
                onClick={() => pick(() => run(action))}
                className={ITEM}
              >
                <Icon name={icon(action.label)} />
                {action.label}
              </motion.button>
            ))}
            {rest.length > 0 && <div role="separator" className="h-1.5" />}
            <button role="menuitem" tabIndex={-1} type="button" onClick={() => pick(copyLink)} className={ITEM}>
              <Icon name="link" />
              Copy link to this
            </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
