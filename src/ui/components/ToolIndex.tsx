import clsx from 'clsx'
import { motion } from 'motion/react'
import { useId, useState } from 'react'
import type { ToolId } from '../../core/types.ts'
import { MOVE } from '../motion.ts'
import { searchTools, type SearchEntry } from '../search.ts'
import { useShell } from '../shell.ts'
import { toolRequestUrl } from '../toolRequest.ts'
import { family, GROUPS, LISTED, preloadTool, type ToolDef } from '../tools/registry.ts'
import { CloseIcon, Icon, SearchIcon } from './icons.tsx'

/** The groups per column: the two makers' groups, then the two for text and the web. */
const COLUMNS = [
  [GROUPS[0], GROUPS[3]],
  [GROUPS[1], GROUPS[2]],
]

/** Search results shown, few enough to need no scrolling. */
const SHOWN = 12

/** Every tool on one screen, with a search field. The home page and the tool menu both show it. */
export function ToolIndex({
  current,
  onPoint,
  onPick,
}: {
  current?: ToolId
  onPoint?: (tool: ToolId) => void
  /** Called as a tool opens, e.g. to close the menu. */
  onPick?: () => void
}) {
  const { openTool } = useShell()
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const [pointed, setPointed] = useState<ToolId>(current ?? 'video')
  const groove = useId()
  const searching = query.trim() !== ''
  const results = searchTools(query).slice(0, SHOWN)

  function point(tool: ToolId) {
    setPointed(tool)
    preloadTool(tool)
    onPoint?.(family(tool)[0]?.id ?? tool)
  }
  function move(to: number) {
    const next = Math.max(0, Math.min(to, results.length - 1))
    setAt(next)
    if (results[next]) point(results[next].tool.id)
  }
  function open(tool: ToolId, preset?: SearchEntry['preset']) {
    openTool(tool, preset)
    onPick?.()
  }
  const pick = (e: SearchEntry) => open(e.tool.id, e.preset)

  const row = (tool: ToolDef, title: string, active: boolean, onClick: () => void, key: string, onEnter: () => void) => (
    <button
      key={key}
      type="button"
      aria-current={tool.id === current ? 'page' : undefined}
      onClick={onClick}
      // A finger may be scrolling the list, so only a mouse points.
      onPointerEnter={(e) => e.pointerType === 'mouse' && onEnter()}
      onFocus={onEnter}
      className={clsx('group relative flex h-bar w-full items-center gap-3 rounded-control pl-4 text-left text-[14px] outline-offset-0', active ? 'text-ink' : 'text-mute hover:text-ink')}
    >
      {active && <Groove id={groove} />}
      <Icon name={tool.icon} size={18} className="shrink-0" />
      <span className="truncate">{title}</span>
    </button>
  )

  return (
    <div>
      <label className="flex h-pane items-center gap-3 rounded-float bg-field pr-3 pl-4 focus-within:outline-1 focus-within:outline-line-strong">
        <SearchIcon className="shrink-0 text-faint" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setAt(0)
            const first = searchTools(e.target.value)[0]
            if (first) point(first.tool.id)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[at]) pick(results[at])
            else if (e.key === 'Escape' && query) {
              e.stopPropagation()
              setQuery('')
            } else if (e.key === 'ArrowDown') move(at + 1)
            else if (e.key === 'ArrowUp') move(at - 1)
            else return
            e.preventDefault()
          }}
          placeholder="Search tools"
          aria-label="Search tools"
          spellCheck={false}
          autoComplete="off"
          enterKeyHint="go"
          // 16px on phones so iOS doesn't zoom the page when the field takes focus.
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none lg:text-[14px] [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="hit text-faint hover:text-ink">
            <CloseIcon size={14} />
          </button>
        )}
      </label>

      {searching ? (
        <div className="mt-5">
          {results.map((e, i) => row(e.tool, e.title, i === at, () => pick(e), e.title + e.tool.id, () => move(i)))}
          {results.length === 0 && (
            <p className="m-0 px-4 py-2 text-[14px] text-mute">
              No tool matches "{query.trim()}".{' '}
              <a href={toolRequestUrl(query)} target="_blank" rel="noreferrer" className="whitespace-nowrap text-ink underline underline-offset-4">
                Request it
              </a>
            </p>
          )}
        </div>
      ) : (
        <nav aria-label="Tools" className="mt-6 grid grid-cols-2 gap-x-6 max-sm:gap-x-2">
          {COLUMNS.map((groups) => (
            <div key={groups[0]} className="flex min-w-0 flex-col gap-6">
              {groups.map((group) => (
                <section key={group} aria-label={group}>
                  <h2 className="m-0 mb-1 pl-4 text-[13px] leading-6 font-normal text-faint">{group}</h2>
                  {LISTED.filter((t) => t.group === group).map((t) => {
                    const active = t.id === pointed || family(t.id).some((f) => f.id === pointed)
                    return row(t, t.name, active, () => open(t.id), t.id, () => point(t.id))
                  })}
                </section>
              ))}
            </div>
          ))}
        </nav>
      )}
    </div>
  )
}

/** The cut from the etch mark, beside whatever is selected. */
export function Groove({ id }: { id: string }) {
  return (
    <motion.svg layoutId={`groove-${id}`} transition={MOVE} aria-hidden="true" viewBox="0 0 12 4" className="absolute top-1/2 left-0 -mt-0.5 h-1 w-3 fill-ink">
      <path d="M0 0h7l5 2-5 2H0z" />
    </motion.svg>
  )
}
