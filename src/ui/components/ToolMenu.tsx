import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import { ENTER, EXIT, MOVE } from '../motion.ts'
import { useNarrow, useShell } from '../shell.ts'
import { useDismiss } from '../useDismiss.ts'
import { useModalFocus } from '../useModalFocus.ts'
import { family, type ToolDef } from '../tools/registry.ts'
import { IconButton } from './controls.tsx'
import { CloseIcon, Icon } from './icons.tsx'
import { ToolIndex } from './ToolIndex.tsx'

/** The open tool's name. Click it for the list of every tool. */
export function ToolMenu({ tool }: { tool: ToolDef }) {
  const [open, setOpen] = useState(false)
  const { openHistory } = useShell()
  const narrow = useNarrow()
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useDismiss(open, root, () => setOpen(false))
  useModalFocus(open, panel)

  return (
    <div ref={root} className="min-w-0 lg:relative">
      <h1 className="m-0 min-w-0">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="hit flex h-control max-w-full items-center gap-2 rounded-control px-2.5 text-[14px] font-medium tracking-[-0.01em] hover:bg-hover"
        >
          <span className="truncate">{family(tool.id)[0]?.name ?? tool.name}</span>
          <motion.span className="flex shrink-0 text-mute" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={MOVE}>
            <Icon name="caret-down" size={12} />
          </motion.span>
        </button>
      </h1>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Tools"
            initial={{ opacity: 0, scale: narrow ? 1 : 0.98, y: narrow ? 12 : 0 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: ENTER }}
            exit={{ opacity: 0, scale: narrow ? 1 : 0.98, y: narrow ? 12 : 0, transition: EXIT }}
            className={clsx(
              'pane z-50 overflow-y-auto',
              narrow
                ? 'fixed inset-0 rounded-none px-3 pt-2 pb-6'
                : 'absolute top-[calc(100%+6px)] left-0 max-h-[calc(100dvh-72px)] w-[560px] origin-top-left border border-line-strong p-3 shadow-pop',
            )}
          >
            {narrow && (
              <div className="mb-2 flex items-center justify-between pl-4">
                <h2 className="m-0 text-[14px] font-medium">Tools</h2>
                <IconButton label="Close" onClick={() => setOpen(false)}>
                  <CloseIcon />
                </IconButton>
              </div>
            )}
            <ToolIndex current={tool.id} onPick={() => setOpen(false)} />
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                openHistory()
              }}
              className="mt-4 flex h-bar w-full items-center gap-3 rounded-control pl-4 text-[14px] text-mute outline-offset-0 hover:text-ink"
            >
              <Icon name="clock-counter-clockwise" size={18} />
              History
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
