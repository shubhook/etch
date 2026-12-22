import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import { ENTER, EXIT } from '../motion.ts'
import { ActivePill, IconButton, segmentClass, segmentedClass } from './controls.tsx'
import { CloseIcon } from './icons.tsx'

export interface PanelSection {
  id: string
  title: string
  /** How many controls the section holds. 0 marks read-only facts, which the control bar leaves out. */
  controls: number
  /** The panel shows tabs when its sections name more than one. */
  tab?: string
  /** Optional header button, e.g. a "+" that adds an item. */
  action?: ReactNode
  /** The same control small enough for the control bar, e.g. a dropdown for a long list. */
  compact?: ReactNode
  content: ReactNode
}

/**
 * The tool's settings, right of the work area. Knows nothing about any tool:
 * it lays out the sections it is given, in tabs when they name more than one.
 * Mount it with a `key` per tool so the open tab resets between tools.
 */
export function SettingsPanel({
  label,
  sections,
  startTab,
  onClose,
}: {
  label: string
  sections: PanelSection[]
  /** The tab shown first, when it exists. */
  startTab?: string
  /** Narrow screens: adds a header with a close button. */
  onClose?: () => void
}) {
  const tabs = [...new Set(sections.map((s) => s.tab).filter((t) => t !== undefined))]
  const [picked, setPicked] = useState(startTab)
  const tab = picked && tabs.includes(picked) ? picked : tabs[0]
  // +1 when the new tab is to the right of the old one, so the content slides that way.
  const [direction, setDirection] = useState(1)
  const pillGroup = useId()
  const tabbed = tabs.length > 1
  const visible = tabbed ? sections.filter((s) => (s.tab ?? tabs[0]) === tab) : sections

  return (
    <aside aria-label={label} className="flex h-full min-h-0 flex-col">
      {onClose && (
        <div className="flex h-pane shrink-0 items-center justify-between pr-2 pl-4">
          <h2 className="m-0 text-[14px] font-semibold">Settings</h2>
          <IconButton label="Close settings" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>
      )}
      {tabbed && (
        <div role="tablist" className={clsx(segmentedClass, 'mx-4 shrink-0', onClose ? 'mt-0' : 'mt-4')}>
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={t === tab}
              onClick={() => {
                setDirection(tabs.indexOf(t) > tabs.indexOf(tab) ? 1 : -1)
                setPicked(t)
              }}
              className={segmentClass}
            >
              {t === tab && <ActivePill group={pillGroup} />}
              <span className={clsx('relative', t === tab ? 'text-ink' : 'text-mute group-hover:text-ink')}>{t}</span>
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div key={tab ?? ''} custom={direction} variants={TAB_SLIDE} initial="enter" animate="shown" exit="leave" className="flex flex-col pb-4">
            {visible.map((section) => (
              <section key={section.id} aria-label={section.title} className="px-4 pt-4">
                <h3 className="m-0 flex h-inner items-center justify-between text-[13px] font-medium text-ink">
                  {section.title}
                  {section.action}
                </h3>
                <div className="flex flex-col gap-2 pt-1">{section.content}</div>
              </section>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </aside>
  )
}

const TAB_SLIDE = {
  enter: (d: number) => ({ opacity: 0, x: 16 * d }),
  shown: { opacity: 1, x: 0, transition: ENTER },
  leave: (d: number) => ({ opacity: 0, x: -16 * d, transition: EXIT }),
}
