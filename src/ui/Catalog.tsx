import clsx from 'clsx'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import type { ToolId, ToolStateMap } from '../core/types.ts'
import { SearchIcon } from './components/icons.tsx'
import { LIFT, TAP, TAP_TRANSITION } from './motion.ts'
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

/**
 * The tool catalog below the bento grid: a search field, then the Developer
 * and Design tools grouped by section. Searching lists matching tools and
 * jellykit-style names, each opening the right tool and mode.
 */
export function Catalog({
  states,
  onOpen,
}: {
  states: ToolStateMap
  onOpen: (tool: ToolId, state?: ToolStateMap[ToolId]) => void
}) {
  const [query, setQuery] = useState('')
  const index = useMemo(() => buildIndex(), [])
  const results = useMemo(() => search(index, query), [index, query])
  const open = (e: Entry) =>
    onOpen(e.tool.id, e.preset ? ({ ...states[e.tool.id], ...e.preset } as ToolStateMap[ToolId]) : undefined)
  const total = TOOLS.length + CATALOG.length

  return (
    <section aria-label="All tools" className="flex flex-col gap-6">
      <label className="flex h-12 items-center gap-3 rounded-pill border border-line bg-panel px-4 shadow-panel focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
        <SearchIcon className="shrink-0 text-mute" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) open(results[0])
            if (e.key === 'Escape') setQuery('')
          }}
          placeholder={`Search ${total} tools`}
          aria-label="Search tools"
          spellCheck={false}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-mute"
        />
      </label>

      {query.trim() ? (
        results.length ? (
          <CardGrid entries={results} onOpen={open} />
        ) : (
          <p className="m-0 px-1 text-[13px] text-mute">No tool matches "{query.trim()}".</p>
        )
      ) : (
        CATEGORIES.map((cat) => {
          const tools = CATALOG.filter((t) => t.catalog?.category === cat.id)
          if (!tools.length) return null
          const sections = [...new Set(tools.map((t) => t.catalog!.section))]
          return (
            <div key={cat.id} className="flex flex-col gap-4">
              <h2 className="m-0 px-1 text-[15px] font-semibold">
                {cat.title} <span className="font-normal text-mute">{tools.length}</span>
              </h2>
              {sections.map((section) => (
                <div key={section} className="flex flex-col gap-2">
                  <h3 className="m-0 px-1 text-[13px] font-medium text-mute">{section}</h3>
                  <CardGrid
                    entries={tools
                      .filter((t) => t.catalog!.section === section)
                      .map((tool) => ({ tool, title: tool.name, subtitle: tool.description, haystack: '' }))}
                    onOpen={open}
                  />
                </div>
              ))}
            </div>
          )
        })
      )}
    </section>
  )
}

function CardGrid({ entries, onOpen }: { entries: Entry[]; onOpen: (e: Entry) => void }) {
  return (
    <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2 min-[960px]:grid-cols-3">
      {entries.map((e) => (
        <motion.button
          key={`${e.tool.id}:${e.title}`}
          type="button"
          onClick={() => onOpen(e)}
          onPointerEnter={() => preloadTool(e.tool.id)}
          onFocus={() => preloadTool(e.tool.id)}
          whileHover={{ y: -2, transition: LIFT }}
          whileTap={TAP}
          transition={TAP_TRANSITION}
          className={clsx(
            'group flex h-16 min-w-0 cursor-pointer items-center gap-3 rounded-pill border border-line bg-panel px-3 text-left shadow-panel',
            'transition-[box-shadow,border-color] duration-200 ease-out hover:border-mute/40 hover:shadow-lift',
          )}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-sunken text-ink">
            <e.tool.Icon size={20} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] leading-5 font-semibold">{e.title}</span>
            <span className="block truncate text-[12px] text-mute">{e.subtitle}</span>
          </span>
        </motion.button>
      ))}
    </div>
  )
}
