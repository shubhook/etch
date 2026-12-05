import { useRef, useState } from 'react'
import { useShell } from '../shell.ts'
import { useDismiss } from '../useDismiss.ts'
import { ChevronIcon } from './icons.tsx'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'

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
        // Every export is a download or a copy that finished: a success toast.
        toast.success(action.done)
        onExported()
      },
      (err: unknown) => toast.error(err instanceof Error ? err.message : String(err)),
    )
  }
}

const ITEM =
  'flex h-control w-full items-center rounded-inner px-3 text-left text-[13px] hover:bg-sunken disabled:opacity-40'

/**
 * The primary button over the canvas's top-right corner. Opens a menu of the
 * active tool's exports, then "Copy link" for the share link.
 */
export function ExportMenu({ actions }: { actions: ExportAction[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const run = useRunAction()
  const { copyLink } = useShell()
  useDismiss(open, root, () => setOpen(false))

  return (
    <div ref={root} className="relative">
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="hit raised-primary inline-flex h-control items-center gap-1 rounded-control bg-primary pr-3 pl-4 text-[13px] font-medium text-on-primary hover:bg-primary-hover"
      >
        Export
        <motion.span
          className="flex"
          initial={false}
          animate={{ rotate: open ? -90 : 90 }}
          transition={MOVE}
        >
          <ChevronIcon />
        </motion.span>
      </motion.button>

      <AnimatePresence>
      {open && (
        <motion.div
          role="menu"
          // Grows from the button's corner; leaves faster than it arrives.
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1, transition: ENTER }}
          exit={{ opacity: 0, scale: 0.97, transition: EXIT }}
          className="absolute top-[calc(100%+12px)] right-0 z-40 w-56 origin-top-right rounded-float border border-line bg-panel p-1 shadow-frame"
        >
          {actions.map((action) => (
            <motion.button
              whileTap={TAP}
              transition={TAP_TRANSITION}
              key={action.id}
              role="menuitem"
              type="button"
              disabled={action.disabled}
              onClick={() => {
                setOpen(false)
                run(action)
              }}
              className={ITEM}
            >
              {action.label}
            </motion.button>
          ))}
          <div role="separator" className="mx-3 my-1 h-px bg-line" />
          <motion.button
            whileTap={TAP}
            transition={TAP_TRANSITION}
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false)
              copyLink()
            }}
            className={ITEM}
          >
            Copy link
          </motion.button>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}
