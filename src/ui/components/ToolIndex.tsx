import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { anyText, detect } from '../../core/detect.ts'
import type { ToolId, ToolStateMap } from '../../core/types.ts'
import { MOVE } from '../motion.ts'
import { searchTools } from '../search.ts'
import { useShell } from '../shell.ts'
import { toolRequestUrl } from '../toolRequest.ts'
import { family, getTool, GROUPS, LISTED, preloadTool, type ToolDef } from '../tools/registry.ts'
import { CloseIcon, Icon, SearchIcon } from './icons.tsx'

/** The groups per column: the two makers' groups, then the two for text and the web. */
const COLUMNS = [
  [GROUPS[0], GROUPS[3]],
  [GROUPS[1], GROUPS[2]],
]

/** The largest file read as text. */
const MAX_TEXT = 5e6
/** Search results shown, few enough to need no scrolling. */
const SHOWN = 12

type Preset = Partial<ToolStateMap[ToolId]>

/**
 * Every tool on one screen, with a search field. The home page and the tool
 * menu both show it. Text pasted into the field lists the tools that take it;
 * on the home page, pasting or dropping anywhere does too.
 */
export function ToolIndex({
  current,
  onPoint,
  onPick,
}: {
  current?: ToolId
  /** `preset` is set when the tool would open with pasted text in it. */
  onPoint?: (tool: ToolId, preset?: Preset) => void
  /** Called as a tool opens, e.g. to close the menu. */
  onPick?: () => void
}) {
  const { openTool, openImage } = useShell()
  const [query, setQuery] = useState('')
  const [pasted, setPasted] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const [at, setAt] = useState(0)
  const [pointed, setPointed] = useState<ToolId>(current ?? 'video')
  const groove = useId()
  const searching = pasted !== null || query.trim() !== ''
  const results = resultsFor(query, pasted)

  function point(tool: ToolId, preset?: Preset) {
    setPointed(tool)
    preloadTool(tool)
    onPoint?.(tool, preset)
  }
  function change(nextQuery: string, nextPasted: string | null) {
    setQuery(nextQuery)
    setPasted(nextPasted)
    setAt(0)
    const first = resultsFor(nextQuery, nextPasted)[0]
    if (first) point(first.tool.id, first.preset)
  }

  /** Lists the tools for what was pasted. False when it reads as a search, which the field handles. */
  function take(text: string): boolean {
    if (!text.trim() || (!text.trim().includes('\n') && !detect(text).length)) return false
    change('', text)
    field.current?.focus()
    return true
  }
  function takeFile(file: File) {
    const picture = file.type.startsWith('image/') && file.type !== 'image/svg+xml'
    if (picture) return openImage(file)
    if (file.size > MAX_TEXT) return toast.error('That file is too big to open as text')
    void file.text().then((text) => {
      if (text.includes('\0')) toast.error("That file isn't text or an image")
      else if (text.trim()) change('', text)
    })
  }

  // On the home page the whole window takes a paste or a file.
  const latest = useRef({ take, takeFile, change })
  useEffect(() => {
    latest.current = { take, takeFile, change }
  })
  const home = !current
  useEffect(() => {
    if (!home) return
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files[0]
      const text = e.clipboardData?.getData('text/plain') ?? ''
      if (file && !text) latest.current.takeFile(file)
      else if (!latest.current.take(text)) {
        if (e.target === field.current) return
        latest.current.change(text.trim(), null)
        field.current?.focus()
      }
      e.preventDefault()
    }
    const onDragOver = (e: DragEvent) => e.dataTransfer?.types.includes('Files') && e.preventDefault()
    const onDrop = (e: DragEvent) => {
      const file = e.dataTransfer?.files[0]
      if (!file) return
      e.preventDefault()
      latest.current.takeFile(file)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [home])

  function move(to: number) {
    const next = Math.max(0, Math.min(to, results.length - 1))
    setAt(next)
    if (results[next]) point(results[next].tool.id, results[next].preset)
  }
  function open(tool: ToolId, preset?: Preset) {
    openTool(tool, preset)
    onPick?.()
  }
  const pick = (e: Result) => open(e.tool.id, e.preset)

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
          ref={field}
          type="search"
          // The field shows one line, so a long paste needs only its start.
          value={pasted?.trim().slice(0, 200) ?? query}
          onChange={(e) => change(e.target.value, null)}
          onPaste={(e) => {
            if (!home && take(e.clipboardData.getData('text/plain'))) e.preventDefault()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[at]) pick(results[at])
            else if (e.key === 'Escape' && searching) {
              e.stopPropagation()
              change('', null)
            } else if (e.key === 'ArrowDown') move(at + 1)
            else if (e.key === 'ArrowUp') move(at - 1)
            else return
            e.preventDefault()
          }}
          placeholder={home ? 'Search, or paste anything' : 'Search tools'}
          aria-label="Search tools"
          spellCheck={false}
          autoComplete="off"
          enterKeyHint="go"
          // 16px on phones so iOS doesn't zoom the page when the field takes focus.
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none lg:text-[14px] [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && (
          <button type="button" aria-label="Clear search" onClick={() => change('', null)} className="hit text-faint hover:text-ink">
            <CloseIcon size={14} />
          </button>
        )}
      </label>

      {searching ? (
        <div className="mt-5">
          {results[0]?.given && <h2 className="m-0 mb-1 pl-4 text-[13px] leading-6 font-normal text-faint">Open it in</h2>}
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

interface Result {
  tool: ToolDef
  title: string
  preset?: Preset
  /** The tool opens with the pasted or typed text in it. */
  given?: boolean
}

function resultsFor(query: string, pasted: string | null): Result[] {
  const text = pasted ?? query
  const known = detect(text)
  const given = (known.length || pasted === null ? known : anyText(text)).map(({ tool, preset }) => ({ tool: getTool(tool) as ToolDef, title: getTool(tool).name, preset, given: true }))
  return given.length ? given : searchTools(query).slice(0, SHOWN)
}

/** The cut from the etch mark, beside whatever is selected. */
export function Groove({ id }: { id: string }) {
  return (
    <motion.svg layoutId={`groove-${id}`} transition={MOVE} aria-hidden="true" viewBox="0 0 12 4" className="absolute top-1/2 left-0 -mt-0.5 h-1 w-3 fill-ink">
      <path d="M0 0h7l5 2-5 2H0z" />
    </motion.svg>
  )
}
