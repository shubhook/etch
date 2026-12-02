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
 * Right-hand settings panel. Knows nothing about any tool: it lays out whatever
 * ordered sections it is given. Mount it with a `key` per tool so open/closed
 * state resets when the tool changes.
 */
export function SettingsPanel({ sections }: { sections: PanelSection[] }) {
  const total = sections.reduce((n, s) => n + s.controls, 0)
  const tabs = [...new Set(sections.map((s) => s.tab ?? DEFAULT_TAB))]
  const useTabs = total > TAB_THRESHOLD && tabs.length > 1

  const [tab, setTab] = useState(tabs[0])
  const [openState, setOpenState] = useState<Record<string, boolean>>({})

  const visible = useTabs ? sections.filter((s) => (s.tab ?? DEFAULT_TAB) === tab) : sections
  const collapseMost = visible.length > COLLAPSE_THRESHOLD

  return (
    <aside
      aria-label="Settings"
      className="absolute top-5 right-5 z-10 flex max-h-[calc(100%-40px)] w-[300px] flex-col overflow-hidden rounded-frame border border-line bg-panel shadow-hard"
    >
      {useTabs && (
        <div role="tablist" className="flex shrink-0 gap-1 border-b border-line p-1.5">
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={t === tab}
              onClick={() => setTab(t)}
              className={clsx(
                'h-9 flex-1 rounded-[4px] text-[13px]',
                t === tab ? 'bg-ink text-on-ink' : 'text-mute hover:bg-sunken hover:text-ink',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 overflow-y-auto">
        {visible.map((section, i) => {
          const open = openState[section.id] ?? (!collapseMost || i < OPEN_BY_DEFAULT)
          const bodyId = `section-${section.id}`
          return (
            <section key={section.id} className="border-b border-line last:border-b-0">
              <h3 className="m-0">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  onClick={() => setOpenState((s) => ({ ...s, [section.id]: !open }))}
                  className="flex h-11 w-full items-center gap-1.5 px-4 text-left text-[13px] font-semibold hover:bg-sunken"
                >
                  <ChevronIcon className={clsx('text-mute transition-transform', open && 'rotate-90')} />
                  {section.title}
                </button>
              </h3>
              {open && (
                <div id={bodyId} className="flex flex-col gap-1 px-4 pt-1 pb-4">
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
