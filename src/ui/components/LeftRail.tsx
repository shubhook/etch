import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ENTER, EXIT, TAP, TAP_TRANSITION } from '../motion.ts'
import { IconButton } from './controls.tsx'
import { SidebarIcon } from './icons.tsx'
import type { PanelSection } from './SettingsPanel.tsx'

/** Width of the collapsed rail: one 36px square button plus 8px padding each side. */
export const RAIL_WIDTH = 52

/** The first hover waits this long before a flyout opens (so passing the mouse over the rail does nothing). */
const FIRST_HOVER_DELAY = 2000
/** Grace period for moving between an icon and its flyout without closing it. */
const CLOSE_DELAY = 200
/** After the last flyout closes, hovers stay instant for this long. */
const WARM_FOR = 800

/**
 * The left panel when collapsed: a narrow, full-height bar of square section
 * buttons. Hovering a button opens that section in a flyout beside the bar.
 * The first hover waits FIRST_HOVER_DELAY; once a flyout has opened, moving to
 * another button switches instantly, with no animation, until the pointer has
 * been away for WARM_FOR. Clicking or pressing Enter opens a flyout at once.
 */
export function LeftRail({
  sections,
  label,
  onExpand,
  inset,
}: {
  sections: PanelSection[]
  label: string
  onExpand: () => void
  inset: number
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [top, setTop] = useState(0)
  // Whether the current flyout appeared from the "warm" state (switch without animation).
  const [instant, setInstant] = useState(false)
  const warm = useRef(false)
  const openTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const coolTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const root = useRef<HTMLDivElement>(null)

  const clear = () => {
    clearTimeout(openTimer.current)
    clearTimeout(closeTimer.current)
    clearTimeout(coolTimer.current)
  }
  useEffect(() => clear, [])

  function open(id: string, button: HTMLElement, wasWarm: boolean) {
    clear()
    const railTop = root.current?.getBoundingClientRect().top ?? 0
    setTop(button.getBoundingClientRect().top - railTop)
    setInstant(wasWarm && openId !== null)
    setOpenId(id)
    warm.current = true
  }

  function close() {
    setOpenId(null)
    clearTimeout(coolTimer.current)
    coolTimer.current = setTimeout(() => (warm.current = false), WARM_FOR)
  }

  function scheduleClose() {
    clearTimeout(openTimer.current)
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(close, CLOSE_DELAY)
  }

  function onIconEnter(id: string, button: HTMLElement) {
    clearTimeout(closeTimer.current)
    clearTimeout(coolTimer.current)
    if (warm.current) open(id, button, true)
    else {
      clearTimeout(openTimer.current)
      openTimer.current = setTimeout(() => open(id, button, false), FIRST_HOVER_DELAY)
    }
  }

  // Escape or a click outside the rail and flyout closes it.
  useEffect(() => {
    if (!openId) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [openId])

  const section = sections.find((s) => s.id === openId)

  return (
    <motion.div
      ref={root}
      aria-label={label}
      role="toolbar"
      aria-orientation="vertical"
      className="absolute top-0 z-20"
      style={{ left: inset, bottom: inset, width: RAIL_WIDTH }}
      initial={{ opacity: 0, x: -4 }}
      animate={{ opacity: 1, x: 0, transition: { ...ENTER, delay: 0.06 } }}
      exit={{ opacity: 0, transition: { duration: 0 } }}
    >
      <div className="flex h-full flex-col items-center gap-1 rounded-shell border border-line bg-panel p-2 shadow-panel">
        <IconButton label="Show presets panel" onClick={onExpand}>
          <SidebarIcon side="left" />
        </IconButton>
        <div className="my-1 h-px w-6 bg-line" aria-hidden="true" />
        {sections.map((s) => {
          const Icon = s.icon
          const active = s.id === openId
          return (
            <motion.button
              whileTap={TAP}
              transition={TAP_TRANSITION}
              key={s.id}
              type="button"
              aria-label={s.title}
              aria-haspopup="dialog"
              aria-expanded={active}
              onPointerEnter={(e) => onIconEnter(s.id, e.currentTarget)}
              onPointerLeave={scheduleClose}
              onClick={(e) => (active ? close() : open(s.id, e.currentTarget, warm.current))}
              className={clsx(
                'flex size-9 items-center justify-center rounded-control',
                active ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken hover:text-ink',
              )}
            >
              {Icon ? <Icon size={18} /> : <span className="text-[13px] font-semibold">{s.title[0]}</span>}
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence>
        {section && (
          <motion.section
            key="flyout"
            role="dialog"
            aria-label={section.title}
            onPointerEnter={() => clearTimeout(closeTimer.current)}
            onPointerLeave={scheduleClose}
            className="absolute flex max-h-[calc(100%-8px)] flex-col overflow-hidden rounded-shell border border-line bg-panel shadow-frame"
            style={{ left: RAIL_WIDTH + 8, top, width: 256, transformOrigin: 'top left' }}
            // First open: grow out from the rail. Switching while warm: no animation.
            initial={instant ? false : { opacity: 0, x: -4, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, x: -4, scale: 0.98, transition: EXIT }}
          >
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
              <h3 className="m-0 text-[13px] font-semibold">{section.title}</h3>
              {section.action}
            </div>
            <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-4 pb-4">{section.content}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
