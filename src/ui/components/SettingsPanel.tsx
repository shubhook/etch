import clsx from 'clsx'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'
import { ActivePill, IconButton, segmentClass, segmentedClass } from './controls.tsx'
import { ChevronIcon, CloseIcon, SidebarIcon } from './icons.tsx'

export interface PanelSection {
  id: string
  title: string
  /** How many controls the section holds. The panel uses the total to decide on sub-tabs. */
  controls: number
  /** Sub-tab this section belongs to when the panel switches to tabs. */
  tab?: string
  /** Optional header button, e.g. a "+" that adds an item. */
  action?: ReactNode
  /** Optional icon for the section. */
  icon?: ComponentType<{ size?: number }>
  content: ReactNode
}

/** Above this many controls in total, sections are grouped into sub-tabs. */
const TAB_THRESHOLD = 8
/** Above this many sections in view, only the first OPEN_BY_DEFAULT start expanded. */
const COLLAPSE_THRESHOLD = 4
const OPEN_BY_DEFAULT = 2
const DEFAULT_TAB = 'Settings'
const PRESETS_TAB = 'Presets'

/**
 * The tool's one settings panel, beside the canvas. Knows nothing about any
 * tool: it lays out the ordered sections it is given. Presets, when the tool
 * has them, are the first tab; the tool's own sections follow, in one
 * "Settings" tab or in their own sub-tabs when there are many controls.
 * The parent positions it. Mount it with a `key` per tool so open/closed
 * state resets between tools.
 */
export function SettingsPanel({
  label,
  title,
  onCollapse,
  closeMode = false,
  sections,
  presets = [],
  startTab,
  header,
  footer,
  className,
}: {
  label: string
  /** Heading in the panel header, when there's no `header`. */
  title: string
  /** Replaces the heading, e.g. the tool name and Export. */
  header?: ReactNode
  /** A row pinned under the sections, e.g. the dark mode switch. */
  footer?: ReactNode
  onCollapse: () => void
  /** Narrow layout: the header button closes the overlay (X) instead of collapsing to a pill. */
  closeMode?: boolean
  sections: PanelSection[]
  /** Starting points for the document, shown as the first tab. */
  presets?: PanelSection[]
  /** The tab shown first, when it exists. */
  startTab?: string
  className?: string
}) {
  const total = sections.reduce((n, s) => n + s.controls, 0)
  const ownTabs = [...new Set(sections.map((s) => s.tab ?? DEFAULT_TAB))]
  const useOwnTabs = total > TAB_THRESHOLD && ownTabs.length > 1
  const tabs = [...(presets.length > 0 ? [PRESETS_TAB] : []), ...(sections.length === 0 ? [] : useOwnTabs ? ownTabs : [DEFAULT_TAB])]

  const [tab, setTab] = useState(startTab && tabs.includes(startTab) ? startTab : tabs[0])
  // +1 when the new tab is to the right of the old one, so the content slides that way.
  const [direction, setDirection] = useState(1)
  const [openState, setOpenState] = useState<Record<string, boolean>>({})
  const reduce = useReducedMotion()
  const pillGroup = useId()

  const visible = tab === PRESETS_TAB && presets.length > 0 ? presets : useOwnTabs ? sections.filter((s) => (s.tab ?? DEFAULT_TAB) === tab) : sections
  const collapseMost = visible.length > COLLAPSE_THRESHOLD
  const pick = (t: string) => {
    setDirection(tabs.indexOf(t) > tabs.indexOf(tab) ? 1 : -1)
    setTab(t)
  }

  return (
    <aside
      aria-label={label}
      className={clsx('flex h-full min-h-0 flex-col overflow-hidden rounded-shell border border-line bg-panel shadow-panel', className)}
    >
      <div className={clsx('flex h-header shrink-0 items-center justify-between gap-1 pr-1.5', header ? 'pl-2' : 'pl-4')}>
        {header ?? <h2 className="m-0 text-[14px] leading-5 font-semibold tracking-[-0.01em]">{title}</h2>}
        <IconButton label={closeMode ? `Close ${title.toLowerCase()} panel` : `Hide ${title.toLowerCase()} panel`} onClick={onCollapse}>
          {closeMode ? <CloseIcon size={18} /> : <SidebarIcon side="right" />}
        </IconButton>
      </div>

      {tabs.length > 1 && (
        <div role="tablist" className={clsx(segmentedClass, 'mx-4 mt-2 shrink-0')}>
          {tabs.map((t) => (
            <motion.button
              whileTap={TAP}
              transition={TAP_TRANSITION}
              key={t}
              role="tab"
              type="button"
              aria-selected={t === tab}
              onClick={() => pick(t)}
              className={segmentClass}
            >
              {t === tab && <ActivePill group={pillGroup} />}
              <span className={clsx('relative transition-colors duration-200 ease-in-out', t === tab ? 'text-on-primary' : 'text-mute group-hover:text-ink')}>
                {t}
              </span>
            </motion.button>
          ))}
        </div>
      )}

      <div className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {/* Switching tabs slides the old sections out and the new ones in, toward the picked tab. */}
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={tab}
            custom={direction}
            variants={TAB_SLIDE}
            initial="enter"
            animate="shown"
            exit="leave"
            className="flex flex-col gap-6 px-4 pt-3 pb-4"
          >
            {visible.map((section, i) => {
              const open = openState[section.id] ?? (!collapseMost || i < OPEN_BY_DEFAULT)
              const bodyId = `section-${section.id}`
              return (
                <section key={section.id}>
                  <h3 className="m-0 flex h-control items-center gap-1">
                    {/* The chevron sits right after the title, not in the far corner. */}
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={bodyId}
                      onClick={() => setOpenState((s) => ({ ...s, [section.id]: !open }))}
                      className="group flex h-control min-w-0 items-center gap-1 text-left text-[13px] font-semibold"
                    >
                      <span className="truncate">{section.title}</span>
                      <Chevron open={open} />
                    </button>
                    {section.action && <span className="ml-auto flex">{section.action}</span>}
                  </h3>
                  {/* Height + opacity: ease-out open, shorter ease-in close. Clipped only while
                  moving, so focus rings aren't cut off once it settles. */}
                  <AnimatePresence initial={false}>
                    {open && (
                      <SectionBody key="body" id={bodyId} reduce={!!reduce}>
                        {section.content}
                      </SectionBody>
                    )}
                  </AnimatePresence>
                </section>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>
      {footer && <div className="flex shrink-0 flex-col border-t border-line px-4 py-1">{footer}</div>}
    </aside>
  )
}

const TAB_SLIDE = {
  enter: (d: number) => ({ opacity: 0, x: 16 * d }),
  shown: { opacity: 1, x: 0, transition: ENTER },
  leave: (d: number) => ({ opacity: 0, x: -16 * d, transition: EXIT }),
}

function Chevron({ open }: { open: boolean }) {
  return (
    <motion.span className="flex text-mute/60 group-hover:text-mute" initial={false} animate={{ rotate: open ? 90 : 0 }} transition={MOVE}>
      <ChevronIcon />
    </motion.span>
  )
}

/**
 * Disclosure body. Animates height + opacity (ease-out open, ease-in close)
 * and clips only while moving, so focus rings show once it settles.
 */
function SectionBody({ id, reduce, children }: { id: string; reduce: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const setOverflow = (value: string) => ref.current && (ref.current.style.overflow = value)
  return (
    <motion.div
      ref={ref}
      id={id}
      style={{ overflow: 'hidden' }}
      initial={{ height: 0, opacity: 0 }}
      animate={{
        height: 'auto',
        opacity: 1,
        transition: reduce ? { duration: 0 } : ENTER,
      }}
      exit={{
        height: 0,
        opacity: 0,
        transition: reduce ? { duration: 0 } : EXIT,
      }}
      onAnimationStart={() => setOverflow('hidden')}
      onAnimationComplete={() => setOverflow('visible')}
    >
      <div className="flex flex-col gap-2 pt-1">{children}</div>
    </motion.div>
  )
}
