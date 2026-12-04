import clsx from 'clsx'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from '../motion.ts'
import { ActivePill, IconButton } from './controls.tsx'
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
  /** Icon for the collapsed left rail. */
  icon?: ComponentType<{ size?: number }>
  content: ReactNode
}

/** Above this many controls in total, sections are grouped into sub-tabs. */
const TAB_THRESHOLD = 8
/** Above this many sections in view, only the first OPEN_BY_DEFAULT start expanded. */
const COLLAPSE_THRESHOLD = 4
const OPEN_BY_DEFAULT = 2
const DEFAULT_TAB = 'Settings'

/**
 * A floating settings panel. Knows nothing about any tool: it lays out the
 * ordered sections it is given. Both sides use it; the parent positions it.
 * Mount it with a `key` per tool so open/closed state resets between tools.
 */
export function SettingsPanel({
  label,
  title,
  side,
  onCollapse,
  closeMode = false,
  sections,
  header,
  className,
}: {
  label: string
  /** Heading in the panel header, e.g. "Presets". */
  title: string
  /** Replaces the heading, e.g. the tool name and Export in the right panel. */
  header?: ReactNode
  side: 'left' | 'right'
  onCollapse: () => void
  /** Narrow layout: the header button closes the overlay (X) instead of collapsing to a pill. */
  closeMode?: boolean
  sections: PanelSection[]
  className?: string
}) {
  const total = sections.reduce((n, s) => n + s.controls, 0)
  const tabs = [...new Set(sections.map((s) => s.tab ?? DEFAULT_TAB))]
  const useTabs = total > TAB_THRESHOLD && tabs.length > 1

  const [tab, setTab] = useState(tabs[0])
  const [openState, setOpenState] = useState<Record<string, boolean>>({})
  const reduce = useReducedMotion()
  const pillGroup = useId()

  const visible = useTabs ? sections.filter((s) => (s.tab ?? DEFAULT_TAB) === tab) : sections
  const collapseMost = visible.length > COLLAPSE_THRESHOLD

  return (
    <aside
      aria-label={label}
      className={clsx(
        'flex h-full min-h-0 flex-col overflow-hidden rounded-shell border border-line bg-panel shadow-panel',
        className,
      )}
    >
      <div className={clsx('flex shrink-0 items-center justify-between gap-1 pt-2 pr-2', header ? 'pl-2' : 'pl-4')}>
        {header ?? <h2 className="m-0 text-[15px] leading-5 font-semibold tracking-[-0.01em]">{title}</h2>}
        <IconButton
          label={closeMode ? `Close ${title.toLowerCase()} panel` : `Hide ${title.toLowerCase()} panel`}
          onClick={onCollapse}
        >
          {closeMode ? <CloseIcon size={18} /> : <SidebarIcon side={side} />}
        </IconButton>
      </div>

      {useTabs && (
        <div role="tablist" className="mx-4 mt-3 flex shrink-0 gap-1 rounded-float bg-sunken p-1">
          {tabs.map((t) => (
            <motion.button
              whileTap={TAP}
              transition={TAP_TRANSITION}
              key={t}
              role="tab"
              type="button"
              aria-selected={t === tab}
              onClick={() => setTab(t)}
              className={clsx(
                'group relative h-9 flex-1 rounded-control text-[13px] font-medium',
              )}
            >
              {t === tab && <ActivePill group={pillGroup} />}
              <span className={clsx('relative transition-colors duration-200 ease-in-out', t === tab ? 'text-on-primary' : 'text-mute group-hover:text-ink')}>
                {t}
              </span>
            </motion.button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-4 pt-3 pb-4">
        {visible.map((section, i) => {
          const open = openState[section.id] ?? (!collapseMost || i < OPEN_BY_DEFAULT)
          const bodyId = `section-${section.id}`
          return (
            <section key={section.id}>
              <h3 className="m-0 flex h-8 items-center gap-1">
                {/* The chevron sits right after the title, not in the far corner. */}
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  onClick={() => setOpenState((s) => ({ ...s, [section.id]: !open }))}
                  className="group flex h-8 min-w-0 items-center gap-1 text-left text-[13px] font-semibold"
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
      </div>
    </aside>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <motion.span
      className="flex text-mute/60 group-hover:text-mute"
      initial={false}
      animate={{ rotate: open ? 90 : 0 }}
      transition={MOVE}
    >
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
      animate={{ height: 'auto', opacity: 1, transition: reduce ? { duration: 0 } : ENTER }}
      exit={{ height: 0, opacity: 0, transition: reduce ? { duration: 0 } : EXIT }}
      onAnimationStart={() => setOverflow('hidden')}
      onAnimationComplete={() => setOverflow('visible')}
    >
      <div className="flex flex-col gap-2 pt-1">{children}</div>
    </motion.div>
  )
}
