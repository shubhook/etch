import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import type { ToolId, ToolStateMap } from '../core/types.ts'
import { SearchIcon } from './components/icons.tsx'
import { Select } from './components/Select.tsx'
import { toolRequestUrl } from './toolRequest.ts'
import { BounceScroll } from './components/BounceScroll.tsx'
import { ENTER, EXIT, MOVE, TAP, TAP_TRANSITION } from './motion.ts'
import { CATALOG, preloadTool, TOOLS, type ToolDef } from './tools/registry.ts'

const CATEGORIES = [
  { id: 'developer', title: 'Developer' },
  { id: 'design', title: 'Design' },
] as const

interface Entry {
  tool: ToolDef
  title: string
  subtitle: string
  preset?: Partial<ToolStateMap[ToolId]>
  /** Lower-cased text the search matches against. */
  haystack: string
}

/**
 * Search index: one entry per tool plus one per alias (the jellykit names each
 * tool covers), so "JSON Minifier" finds the JSON tool and opens it in Minify.
 */
function buildIndex(): Entry[] {
  const entries: Entry[] = []
  for (const tool of [...TOOLS, ...CATALOG]) {
    const section = tool.catalog?.section ?? ''
    entries.push({
      tool,
      title: tool.name,
      subtitle: tool.description,
      haystack: [tool.name, tool.description, section, ...(tool.catalog?.aliases ?? []).map((a) => a.name)].join(' ').toLowerCase(),
    })
    for (const alias of tool.catalog?.aliases ?? []) {
      if (alias.name.toLowerCase() === tool.name.toLowerCase()) continue
      entries.push({
        tool,
        title: alias.name,
        subtitle: `Opens ${tool.name}`,
        preset: alias.preset as Partial<ToolStateMap[ToolId]> | undefined,
        haystack: [alias.name, tool.name, section].join(' ').toLowerCase(),
      })
    }
  }
  return entries
}

/** Score: every query word must appear; title matches and prefix matches rank first. */
function search(index: Entry[], query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return index
    .filter((e) => words.every((w) => e.haystack.includes(w)))
    .map((e) => {
      const title = e.title.toLowerCase()
      const score = (title.startsWith(words[0]) ? 4 : 0) + (words.every((w) => title.includes(w)) ? 2 : 0) + (e.preset ? 0 : 1)
      return { e, score }
    })
    .sort((a, b) => b.score - a.score || a.e.title.localeCompare(b.e.title))
    .map((x) => x.e)
    // A tool and several of its aliases can all match; keep it readable.
    .slice(0, 24)
}

export type Tab = 'all' | (typeof CATEGORIES)[number]['id']

type OpenTool = (tool: ToolId, state?: ToolStateMap[ToolId]) => void

/**
 * The tools page's search and category filter. The tools page owns it so the
 * same filter can drive the catalog column on desktop and a sticky bar on
 * phones.
 */
export function useCatalogFilter(states: ToolStateMap, onOpen: OpenTool) {
  const [query, setQuery] = useState('')
  const [tab, setTabState] = useState<Tab>('all')
  // +1 when the new tab is to the right of the old one, -1 to the left.
  const [direction, setDirection] = useState(1)
  const index = useMemo(() => buildIndex(), [])
  const results = useMemo(() => search(index, query), [index, query])
  const open = (e: Entry) =>
    onOpen(e.tool.id, e.preset ? ({ ...states[e.tool.id], ...e.preset } as ToolStateMap[ToolId]) : undefined)
  const tabs: { id: Tab; title: string; count: number }[] = [
    { id: 'all', title: 'All', count: CATALOG.length },
    ...CATEGORIES.map((c) => ({ ...c, count: CATALOG.filter((t) => t.catalog?.category === c.id).length })),
  ]
  const setTab = (next: Tab) => {
    setDirection(tabs.findIndex((x) => x.id === next) >= tabs.findIndex((x) => x.id === tab) ? 1 : -1)
    setTabState(next)
  }
  return { query, setQuery, tab, setTab, tabs, direction, results, open }
}

export type CatalogFilter = ReturnType<typeof useCatalogFilter>

/** The search field. Enter opens the top result; Escape clears. */
function SearchField({ filter, className }: { filter: CatalogFilter; className?: string }) {
  const { query, setQuery, results, open } = filter
  return (
    <label
      className={clsx(
        'flex items-center gap-2 rounded-control border border-glass-line bg-hush px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
        className,
      )}
    >
      <SearchIcon className="shrink-0 text-mute" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) open(results[0])
          if (e.key === 'Escape') setQuery('')
        }}
        placeholder={`Search ${TOOLS.length + CATALOG.length} tools`}
        aria-label="Search tools"
        spellCheck={false}
        autoComplete="off"
        enterKeyHint="go"
        // 16px on phones so iOS doesn't zoom the page when the field takes focus.
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute min-[960px]:text-[13px]"
      />
    </label>
  )
}

/**
 * The phone version of the catalog's header: search and a category dropdown in
 * one row, pinned to the top of the tools page so finding a tool never means
 * scrolling past the bento grid.
 */
export function CatalogSearchBar({ filter }: { filter: CatalogFilter }) {
  const labels = Object.fromEntries(filter.tabs.map((t) => [t.id, `${t.title} · ${t.count}`])) as Record<Tab, string>
  return (
    // More opaque than the cards' glass: list rows scroll right under it.
    <div className="glass flex items-center gap-2 rounded-shell p-2" style={{ background: 'color-mix(in srgb, var(--panel) 88%, transparent)' }}>
      <SearchField filter={filter} className="h-control min-w-0 flex-1" />
      {/* While searching the results span every category, so the filter steps aside. */}
      {!filter.query.trim() && (
        <div className="w-36 shrink-0">
          <Select value={filter.tab} options={filter.tabs.map((t) => t.id)} labels={labels} onChange={filter.setTab} />
        </div>
      )}
    </div>
  )
}

/**
 * The right column of the tools page: a search field and category tabs pinned
 * at the top, then every Developer and Design tool as a compact row, grouped
 * by section. Searching lists matching tools and jellykit-style names, each
 * opening the right tool and mode. With `header={false}` (phones) the search
 * lives in CatalogSearchBar instead.
 */
export function Catalog({ filter, header = true }: { filter: CatalogFilter; header?: boolean }) {
  const { query, tab, setTab, tabs, direction, results, open } = filter

  return (
    <section aria-label="All tools" className="glass flex min-h-0 flex-col overflow-hidden rounded-shell">
      {header && (
        <div className="shrink-0 border-b border-glass-line px-3 pt-3 pb-2">
          <SearchField filter={filter} className="h-bar" />
          {!query.trim() && (
            <div role="tablist" aria-label="Category" className="mt-2 flex gap-0.5">
              {tabs.map((t) => (
                <motion.button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  whileTap={TAP}
                  transition={TAP_TRANSITION}
                  className={clsx(
                    'relative flex h-7 items-center gap-1.5 rounded-small px-2.5 text-[13px]',
                    tab === t.id ? 'text-ink' : 'text-mute hover:text-ink',
                  )}
                >
                  {/* One highlight, shared by the tabs, sweeps to the clicked tab. */}
                  {tab === t.id && (
                    <motion.span
                      layoutId="catalog-tab"
                      transition={MOVE}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-small bg-hush shadow-[inset_0_0_0_1px_var(--glass-line)]"
                    />
                  )}
                  <span className="relative">{t.title}</span>
                  <small className="relative font-mono text-[11px] text-mute">{t.count}</small>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      )}

      <BounceScroll className="min-h-0 flex-1 overscroll-contain min-[960px]:overflow-y-auto" contentClassName="px-2 pt-1 pb-3">
        {query.trim() ? (
          results.length ? (
            <div className="pt-2">
              <RowList entries={results} onOpen={open} />
            </div>
          ) : (
            <p className="m-0 px-2 pt-3 text-[13px] text-mute">
              No tool matches "{query.trim()}".{' '}
              <a href={toolRequestUrl(query)} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-2">
                Request it
              </a>
            </p>
          )
        ) : (
          // Switching tabs slides the old list out and the new one in, toward the
          // side of the clicked tab.
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={tab}
              custom={direction}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 24 }),
                shown: { opacity: 1, x: 0, transition: ENTER },
                leave: (d: number) => ({ opacity: 0, x: d * -24, transition: EXIT }),
              }}
              initial="enter"
              animate="shown"
              exit="leave"
            >
              {CATEGORIES.filter((c) => tab === 'all' || tab === c.id).map((cat) => {
                const tools = CATALOG.filter((t) => t.catalog?.category === cat.id)
                const sections = [...new Set(tools.map((t) => t.catalog!.section))]
                return sections.map((section) => {
                  const inSection = tools.filter((t) => t.catalog!.section === section)
                  return (
                    <div key={section}>
                      <h3 className="m-0 flex justify-between px-2 pt-3.5 pb-1 text-[12px] font-semibold text-mute">
                        {section}
                        <span className="font-mono font-normal">{inSection.length}</span>
                      </h3>
                      <RowList
                        entries={inSection.map((tool) => ({ tool, title: tool.name, subtitle: tool.description, haystack: '' }))}
                        onOpen={open}
                      />
                    </div>
                  )
                })
              })}
            </motion.div>
          </AnimatePresence>
        )}
      </BounceScroll>
    </section>
  )
}

function RowList({ entries, onOpen }: { entries: Entry[]; onOpen: (e: Entry) => void }) {
  return (
    <ul className="m-0 list-none p-0">
      {entries.map((e) => (
        <li key={`${e.tool.id}:${e.title}`}>
          <motion.button
            type="button"
            onClick={() => onOpen(e)}
            onPointerEnter={() => preloadTool(e.tool.id)}
            onFocus={() => preloadTool(e.tool.id)}
            whileTap={TAP}
            transition={TAP_TRANSITION}
            className="grid h-8 w-full cursor-pointer grid-cols-[22px_minmax(0,0.9fr)_minmax(0,1.4fr)] items-center gap-2.5 rounded-[10px] px-2 text-left hover:bg-hush"
          >
            <span className="glass-chip flex size-[22px] items-center justify-center rounded-[6px] text-mute">
              <e.tool.Icon size={14} />
            </span>
            <span className="truncate text-[13px] font-medium">{e.title}</span>
            <span className="truncate text-[12px] text-mute">{e.subtitle}</span>
          </motion.button>
        </li>
      ))}
    </ul>
  )
}
