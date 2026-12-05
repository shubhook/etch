import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type ReactNode, type Ref } from 'react'
import { ENTER, EXIT } from '../motion.ts'
import { INSET, RAIL_WIDTH } from '../shell.ts'
import { useDismiss } from '../useDismiss.ts'
import { IconButton } from './controls.tsx'
import { SettingsIcon } from './icons.tsx'

/**
 * A tool's only chrome: a full-height rail on the left edge (the tools page
 * has none). `top` is the back button. The middle is a slot the open tool
 * fills with its own rail buttons. Settings is pinned to the bottom
 * and opens a small panel beside the rail; `settings` is its list of rows, so
 * a new setting is one more row, not one more rail button.
 */
export function AppRail({
  top,
  slotRef,
  settings,
}: {
  top: ReactNode
  slotRef: Ref<HTMLDivElement>
  settings: ReactNode
}) {
  return (
    <nav
      aria-label="App"
      className="relative z-40 flex shrink-0 py-3 pl-3"
      style={{ width: INSET + RAIL_WIDTH }}
    >
      <div
        data-rail
        className="flex w-full flex-col items-center gap-1 rounded-shell bg-panel p-1.5 shadow-panel ring-1 ring-line ring-inset"
      >
        {top}
        <div ref={slotRef} className="flex flex-col items-center" />
        <div className="mt-auto">
          <SettingsMenu>{settings}</SettingsMenu>
        </div>
      </div>
    </nav>
  )
}

function SettingsMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, root, () => setOpen(false))

  return (
    <div ref={root} className="relative">
      <IconButton
        label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={open ? 'bg-sunken text-ink' : undefined}
      >
        <SettingsIcon />
      </IconButton>

      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Settings"
            // Grows out of the button's corner; leaves faster than it arrives.
            initial={{ opacity: 0, x: -4, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, x: -4, scale: 0.98, transition: EXIT }}
            // Bottom-aligned with the rail's bottom edge (6px under the button),
            // 8px right of the rail (6px rail padding + 8px gap).
            className="absolute -bottom-1.5 left-[calc(100%+14px)] flex w-64 origin-bottom-left flex-col rounded-float border border-line bg-panel shadow-frame"
          >
            <h2 className="m-0 flex h-header shrink-0 items-center px-4 text-[13px] font-semibold">Settings</h2>
            <div className="flex flex-col gap-1 px-4 pb-3">{children}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
