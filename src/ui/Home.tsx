import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { HISTORY_LIMIT } from '../core/history.ts'
import type { HistoryItem, ToolId, ToolStateMap } from '../core/types.ts'
import { BounceScroll } from './components/BounceScroll.tsx'
import { BrushUnderline, ScribbleRing } from './components/Doodle.tsx'
import { IconButton, Toggle } from './components/controls.tsx'
import { ArrowUpRightIcon, ChevronIcon, CloseIcon, SettingsIcon, TrashIcon } from './components/icons.tsx'
import { Mark, Wordmark } from './components/Logo.tsx'
import { Catalog, CatalogSearchBar, useCatalogFilter } from './Catalog.tsx'
import { toolRequestUrl } from './toolRequest.ts'
import { BentoArt } from './tools/bento.tsx'
import { getTool, preloadTool, TOOLS } from './tools/registry.ts'
import { useNarrow } from './shell.ts'
import { useAllHistory, type HistoryApi } from './useHistory.ts'
import { useDismiss } from './useDismiss.ts'
import { EASE_IN_OUT, ENTER, EXIT, LIFT, TAP, TAP_LG, TAP_TRANSITION } from './motion.ts'

type OpenTool = (tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) => void

const CARD_SPAN = {
  lg: 'col-span-2 row-span-2',
  wide: 'col-span-2',
  sm: '',
} as const

/** Grid cells the tools fill. The "Request a tool" card takes what's left of the last row. */
const COLUMNS = 4
const CELLS = { lg: 4, wide: 2, sm: 1 } as const
/** Desktop span for the request card, by cells left in the last row (a full last row gets a half-row card). */
const REQUEST_SPAN = {
  1: 'min-[960px]:col-span-1',
  2: 'min-[960px]:col-span-2',
  3: 'min-[960px]:col-span-3',
  4: 'min-[960px]:col-span-2',
} as const

/**
 * The tools page, full width. The header spans the window; below it the bento
 * grid of flagship tools takes the left 60% and the list of every tool the
 * right 40%, each scrolling on its own. Below 960px the two stack.
 * History lives behind the Settings button, not on the page.
 */
export function Home({
  states,
  onOpen,
  dark,
  onToggleTheme,
}: {
  states: ToolStateMap
  onOpen: OpenTool
  dark: boolean
  /** `from` is the switch, where the theme spread starts. */
  onToggleTheme: (from: HTMLElement) => void
}) {
  // Mounted each time the tools page shows, so the count includes recent exports.
  const history = useAllHistory()
  const [historyOpen, setHistoryOpen] = useState(false)
  const filter = useCatalogFilter(states, onOpen)
  const narrow = useNarrow()
  // On phones, searching or picking a category swaps the bento grid for the
  // matching list, right under the search bar.
  const filtering = narrow && (filter.query.trim() !== '' || filter.tab !== 'all')
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (filtering) page.current?.scrollTo({ top: 0 })
  }, [filtering])

  return (
    <div ref={page} className="home-backdrop absolute inset-0 overflow-y-auto min-[960px]:overflow-hidden">
      <div className="grid min-h-full grid-cols-1 grid-rows-[56px_auto_auto_auto] content-start gap-x-4 gap-y-4 px-4 pb-4 min-[960px]:h-full min-[960px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] min-[960px]:grid-rows-[56px_minmax(0,1fr)] min-[960px]:gap-y-0">
        <header className="col-span-full flex items-center justify-between px-1">
          <h1 className="m-0 flex items-center gap-2 text-[14px] font-normal">
            <Mark size={18} />
            <Wordmark size={18} />
          </h1>
          <SettingsMenu
            dark={dark}
            onToggleTheme={onToggleTheme}
            historyCount={history.items.length}
            onOpenHistory={() => setHistoryOpen(true)}
          />
        </header>

        {narrow && (
          // Pinned to the top of the page as it scrolls; the bar's glass blurs
          // the cards passing underneath.
          <div className="sticky top-2 z-20 -mt-2">
            <CatalogSearchBar filter={filter} />
          </div>
        )}
        {!filtering && <Bento states={states} onOpen={onOpen} />}
        <Catalog filter={filter} header={!narrow} />
      </div>

      <AnimatePresence>
        {historyOpen && <HistoryDialog history={history} onOpen={onOpen} onClose={() => setHistoryOpen(false)} />}
      </AnimatePresence>
    </div>
  )
}

function Bento({ states, onOpen }: { states: ToolStateMap; onOpen: OpenTool }) {
  const used = TOOLS.reduce((n, t) => n + CELLS[t.size ?? 'sm'], 0)
  const left = (COLUMNS - (used % COLUMNS)) as keyof typeof REQUEST_SPAN

  return (
    // The 4px padding (cancelled by the negative margin) keeps the hover lift
    // and the card shadows from being clipped by the scroll box.
    <BounceScroll className="-m-1 min-h-0 overscroll-contain p-1 min-[960px]:overflow-y-auto min-[960px]:[scrollbar-width:none]">
      <section
        aria-label="Tools"
        // Three rows fill the window height on desktop (56px header, 16px bottom
        // padding, two 12px gaps), but never shorter than 196px.
        className="grid auto-rows-[172px] grid-cols-2 gap-3 min-[960px]:auto-rows-[max(196px,calc((100dvh-96px)/3))] min-[960px]:grid-cols-4"
      >
        {TOOLS.map((tool) => {
          const lg = tool.size === 'lg'
          return (
            <motion.button
              // Hover lifts the card 4px so it reads as clickable; pressing settles
              // it slightly. Motion only fires hover for mouse, not touch. The
              // "rest" / "hover" variants also drive the art and icon inside.
              initial="rest"
              animate="rest"
              whileHover="hover"
              whileFocus="hover"
              variants={{ rest: { y: 0, transition: LIFT }, hover: { y: -4, transition: LIFT } }}
              whileTap={{ ...TAP_LG, y: -2 }}
              transition={TAP_TRANSITION}
              key={tool.id}
              type="button"
              onClick={() => onOpen(tool.id)}
              onPointerEnter={() => preloadTool(tool.id)}
              onFocus={() => preloadTool(tool.id)}
              className={clsx(
                'glass group relative min-w-0 cursor-pointer overflow-hidden rounded-shell text-left',
                CARD_SPAN[tool.size ?? 'sm'],
              )}
            >
              {/* The live art floats on the glass and fades out above the label. */}
              <div className="preview-fade pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                {/* On hover the whole preview shifts up and turns slightly. */}
                <motion.div
                  className="absolute inset-0"
                  variants={{ rest: { y: 0, rotate: 0, scale: 1 }, hover: { y: -6, rotate: -1.5, scale: 1.02 } }}
                  transition={{ duration: 0.5, ease: EASE_IN_OUT }}
                >
                  <BentoArt id={tool.id} state={states[tool.id]} />
                </motion.div>
              </div>
              <ArrowUpRightIcon className="absolute top-4 right-4 text-mute transition-colors duration-150 group-hover:text-ink" />
              <ScribbleRing className="pointer-events-none absolute top-1.5 right-1.5 size-9 text-ink" />
              <span className="absolute inset-x-4 bottom-4 block">
                <span
                  className={clsx(
                    'block truncate text-[16px] leading-6 font-semibold tracking-[-0.01em]',
                    lg && 'text-[20px] leading-[26px] min-[960px]:text-[26px] min-[960px]:leading-8 min-[960px]:tracking-[-0.02em]',
                  )}
                >
                  {/* A brush stroke draws under the name on hover. */}
                  <span className="relative inline-block max-w-full truncate align-top">
                    {tool.name}
                    <BrushUnderline />
                  </span>
                </span>
                <span
                  className={clsx(
                    // Phone-sized cards are too short for a second line over the preview.
                    'mt-0.5 block truncate text-[12px] text-mute max-[959px]:hidden',
                    lg && 'min-[960px]:mt-1 min-[960px]:text-[13px]',
                  )}
                >
                  {tool.description}
                </span>
              </span>
            </motion.button>
          )
        })}
        <RequestCard className={REQUEST_SPAN[left]} />
      </section>
    </BounceScroll>
  )
}

/** The draw-on-hover strokes of the request card's sketch, staggered in order. */
const sketch = (i: number) => ({
  rest: { pathLength: 0, opacity: 0, transition: { duration: 0.2, ease: EASE_IN_OUT } },
  hover: { pathLength: 1, opacity: 1, transition: { duration: 0.4, ease: EASE_IN_OUT, delay: i * 0.08 } },
})

/**
 * "Request a tool": opens the tool-request issue form on GitHub in a new tab.
 * At rest it shows a faint issue form; on hover a pencil fills it in and a
 * hand-drawn plus appears.
 */
function RequestCard({ className }: { className: string }) {
  return (
    <motion.a
      initial="rest"
      animate="rest"
      whileHover="hover"
      whileFocus="hover"
      variants={{ rest: { y: 0, transition: LIFT }, hover: { y: -4, transition: LIFT } }}
      whileTap={{ ...TAP_LG, y: -2 }}
      transition={TAP_TRANSITION}
      href={toolRequestUrl()}
      target="_blank"
      rel="noreferrer"
      className={clsx('glass group relative col-span-2 min-w-0 overflow-hidden rounded-shell text-left', className)}
    >
      <div className="preview-fade pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          className="absolute inset-0 flex items-center justify-center pb-10 text-ink"
          variants={{ rest: { y: 0, rotate: 0, scale: 1 }, hover: { y: -6, rotate: -1.5, scale: 1.02 } }}
          transition={{ duration: 0.5, ease: EASE_IN_OUT }}
        >
          <svg viewBox="0 0 200 120" className="h-[72%] max-h-40 w-auto overflow-visible" fill="none" strokeLinecap="round">
            {/* The form at rest: a title field and three text lines, faint. */}
            <rect x="20" y="14" width="124" height="18" rx="6" className="fill-chip stroke-chip-line" />
            {[46, 60, 74].map((y, i) => (
              <rect key={y} x="20" y={y} width={[124, 108, 72][i]} height="6" rx="3" className="fill-chip" />
            ))}
            <rect x="20" y="92" width="44" height="16" rx="6" className="fill-chip stroke-chip-line" />
            {/* Filled in on hover, as if written by hand. */}
            <motion.path d="M28 23.5c8-3 14 2 22-1s12-2 18 0" stroke="currentColor" strokeWidth={2} variants={sketch(0)} />
            <motion.path d="M24 49c18-2 40 1 60-1s22 0 34-1" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} variants={sketch(1)} />
            <motion.path d="M24 63c14 1 30-2 48 0s14 1 20-1" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} variants={sketch(2)} />
            <motion.path d="M26 100h20" stroke="currentColor" strokeWidth={2} variants={sketch(3)} />
            {/* A loose plus beside the form. */}
            <motion.path d="M172 40c1 10 0 24 1 36" stroke="currentColor" strokeWidth={2.5} variants={sketch(1)} />
            <motion.path d="M154 59c12-1 24 1 36-1" stroke="currentColor" strokeWidth={2.5} variants={sketch(2)} />
          </svg>
        </motion.div>
      </div>
      <ArrowUpRightIcon className="absolute top-4 right-4 text-mute transition-colors duration-150 group-hover:text-ink" />
      <ScribbleRing className="pointer-events-none absolute top-1.5 right-1.5 size-9 text-ink" />
      <span className="absolute inset-x-4 bottom-4 block">
        <span className="block truncate text-[16px] leading-6 font-semibold tracking-[-0.01em]">
          <span className="relative inline-block max-w-full truncate align-top">
            Request a tool
            <BrushUnderline />
          </span>
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-mute max-[959px]:hidden">
          Missing something? Open a feature request on GitHub.
        </span>
      </span>
    </motion.a>
  )
}

/** The header's Settings button: a small popover with the theme switch and the way into History. */
function SettingsMenu({
  dark,
  onToggleTheme,
  historyCount,
  onOpenHistory,
}: {
  dark: boolean
  onToggleTheme: (from: HTMLElement) => void
  historyCount: number
  onOpenHistory: () => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, root, () => setOpen(false))

  return (
    <div ref={root} className="relative">
      <IconButton
        label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={clsx('glass-chip size-8 text-ink hover:bg-chip', open && 'bg-sunken')}
      >
        <SettingsIcon />
      </IconButton>

      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Settings"
            // Grows out of the button's corner; leaves faster than it arrives.
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: EXIT }}
            className="absolute top-[calc(100%+8px)] right-0 z-40 flex w-64 origin-top-right flex-col rounded-float border border-line bg-panel px-3 py-2 shadow-frame"
          >
            <Toggle label="Dark mode" checked={dark} onChange={(_, track) => onToggleTheme(track)} />
            <div className="my-1 border-t border-line" />
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenHistory()
              }}
              className="flex h-control w-full items-center justify-between rounded-control text-left text-[13px] text-mute hover:text-ink"
            >
              History
              <span className="flex items-center gap-1 text-[12px] tabular-nums">
                {historyCount ? `${historyCount} export${historyCount === 1 ? '' : 's'}` : 'Empty'}
                <ChevronIcon />
              </span>
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}

function HistoryDialog({ history, onOpen, onClose }: { history: HistoryApi; onOpen: OpenTool; onClose: () => void }) {
  const panel = useRef<HTMLElement>(null)
  useDismiss(true, panel, onClose)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => closeButton.current?.focus(), [])

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-scrim p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ENTER }}
      exit={{ opacity: 0, transition: EXIT }}
    >
      <motion.section
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-heading"
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: ENTER }}
        exit={{ opacity: 0, y: 8, scale: 0.98, transition: EXIT }}
        className="flex max-h-[70dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-shell border border-line bg-panel shadow-frame"
      >
        <div className="flex h-header shrink-0 items-center justify-between border-b border-line pr-2 pl-4">
          <h2 id="history-heading" className="m-0 text-[14px] font-semibold">
            History <span className="ml-2 text-[12px] font-normal text-mute">{history.items.length} saved</span>
          </h2>
          <IconButton ref={closeButton} label="Close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>

        {history.error && <p className="m-0 px-4 pt-3 text-[13px] text-del-ink">{history.error}</p>}

        {history.items.length === 0 ? (
          <p className="m-0 px-4 py-6 text-[13px] text-mute">Nothing yet. Export from any tool and it shows up here.</p>
        ) : (
          <BounceScroll className="min-h-0 overflow-y-auto overscroll-contain">
            <ul className="m-0 list-none p-2">
              {/* A deleted row fades and folds away; the rows below slide up into its place. */}
              <AnimatePresence initial={false}>
                {history.items.map((item) => (
                  <HistoryRow key={item.id} item={item} onOpen={onOpen} onDelete={() => void history.remove(item.id)} />
                ))}
              </AnimatePresence>
            </ul>
          </BounceScroll>
        )}

        <p className="m-0 shrink-0 border-t border-line px-4 py-2.5 text-[12px] text-mute">
          Saved on export, in this browser only. Up to {HISTORY_LIMIT} per tool.
        </p>
      </motion.section>
    </motion.div>
  )
}

function HistoryRow({ item, onOpen, onDelete }: { item: HistoryItem; onOpen: OpenTool; onDelete: () => void }) {
  const tool = getTool(item.tool)
  const summary = item.state.name.trim() || (tool.describe as (s: unknown) => string)(item.state)
  return (
    <motion.li
      layout
      className="group flex items-center overflow-hidden rounded-float hover:bg-sunken"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto', transition: ENTER }}
      exit={{ opacity: 0, height: 0, transition: EXIT }}
    >
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        onClick={() => onOpen(item.tool, item.state, item.asset)}
        onPointerEnter={() => preloadTool(item.tool)}
        className="grid h-bar min-w-0 flex-1 cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-float px-3 text-left"
      >
        <tool.Icon size={18} />
        <span className="min-w-0 truncate text-[13px]">
          {summary} <span className="text-mute">· {tool.name}</span>
        </span>
        <time dateTime={new Date(item.createdAt).toISOString()} className="text-[12px] text-mute tabular-nums">
          {relativeTime(item.createdAt)}
        </time>
      </motion.button>
      <motion.button
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        aria-label={`Delete ${summary}`}
        title="Delete"
        onClick={onDelete}
        className="hit mr-0.5 flex size-control shrink-0 items-center justify-center rounded-control text-mute opacity-0 group-hover:opacity-100 hover:bg-del-bg hover:text-del-ink focus-visible:opacity-100"
      >
        <TrashIcon />
      </motion.button>
    </motion.li>
  )
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

function relativeTime(ms: number): string {
  const seconds = Math.round((ms - Date.now()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(seconds / 86400), 'day')
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
