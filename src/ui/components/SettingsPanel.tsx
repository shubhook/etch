import clsx from 'clsx'
import { useState, type ReactNode } from 'react'
import { ChevronIcon } from './icons.tsx'

export interface PanelSection {
  id: string
  title: string
  /** How many controls the section holds. The panel uses the total to decide on sub-tabs. */
  controls: number
  /** Sub-tab this section belongs to when the panel switches to tabs. */
  tab?: string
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
  header,
  sections,
  className,
  style,
}: {
  label: string
  header?: ReactNode
  sections: PanelSection[]
  className?: string
  style?: React.CSSProperties
}) {
  const total = sections.reduce((n, s) => n + s.controls, 0)
  const tabs = [...new Set(sections.map((s) => s.tab ?? DEFAULT_TAB))]
  const useTabs = total > TAB_THRESHOLD && tabs.length > 1

  const [tab, setTab] = useState(tabs[0])
  const [openState, setOpenState] = useState<Record<string, boolean>>({})

  const visible = useTabs ? sections.filter((s) => (s.tab ?? DEFAULT_TAB) === tab) : sections
  const collapseMost = visible.length > COLLAPSE_THRESHOLD

  return (
    <aside
      aria-label={label}
      style={style}
      className={clsx(
        'flex flex-col overflow-hidden rounded-shell border border-line bg-panel shadow-panel',
        className,
      )}
    >
      {header}

      {useTabs && (
        <div role="tablist" className="mx-4 mt-3 flex shrink-0 gap-1 rounded-control bg-sunken p-[3px]">
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={t === tab}
              onClick={() => setTab(t)}
              className={clsx(
                'press h-9 flex-1 rounded-[6px] text-[13px]',
                t === tab ? 'bg-panel font-medium text-ink shadow-panel' : 'text-mute hover:text-ink',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-4">
        {visible.map((section, i) => {
          const open = openState[section.id] ?? (!collapseMost || i < OPEN_BY_DEFAULT)
          const bodyId = `section-${section.id}`
          return (
            <section key={section.id}>
              <h3 className="m-0">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  onClick={() => setOpenState((s) => ({ ...s, [section.id]: !open }))}
                  className="flex h-9 w-full items-center justify-between text-left text-[14px] font-semibold"
                >
                  {section.title}
                  <ChevronIcon
                    className={clsx(
                      'text-mute transition-transform duration-150 ease-out',
                      open ? 'rotate-90' : 'rotate-0',
                    )}
                  />
                </button>
              </h3>
              {open && (
                <div id={bodyId} className="flex flex-col gap-1.5 pt-1">
                  {section.content}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </aside>
  )
}
