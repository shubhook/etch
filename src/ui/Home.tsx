import { AnimatePresence, motion } from 'motion/react'
import clsx from 'clsx'
import type { ComponentType } from 'react'
import { HISTORY_LIMIT } from '../core/history.ts'
import type { HistoryItem, ToolId, ToolStateMap } from '../core/types.ts'
import { TrashIcon } from './components/icons.tsx'
import { Catalog } from './Catalog.tsx'
import { getTool, preloadTool, TOOLS } from './tools/registry.ts'
import { useAllHistory, type HistoryApi } from './useHistory.ts'
import { ENTER, EXIT, LIFT, TAP, TAP_LG, TAP_TRANSITION } from './motion.ts'

const CARD_SPAN = {
  lg: 'col-span-2 row-span-2',
  wide: 'col-span-2',
  sm: '',
} as const

/** Grid cells the current tools fill; anything short of a full row gets a "more later" card. */
const COLUMNS = 4
const CELLS = { lg: 4, wide: 2, sm: 1 } as const

/**
 * The tools page: a bento grid of tool cards with live previews of each tool's
 * current state, and the local history list below it.
 */
export function Home({
  states,
  onOpen,
}: {
  states: ToolStateMap
  onOpen: (tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) => void
}) {
  // Mounted each time the tools page shows, so the list includes recent exports.
  const history = useAllHistory()
  const used = TOOLS.reduce((n, t) => n + CELLS[t.size ?? 'sm'], 0)
  const hasGap = used % COLUMNS !== 0

  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-3 pt-2 pb-12">
        <section aria-label="Tools" className="grid auto-rows-[200px] grid-cols-2 gap-3 min-[960px]:grid-cols-4">
          {TOOLS.map((tool) => {
            const Preview = tool.Preview as ComponentType<{ state: unknown }> | undefined
            return (
              <motion.button
                // Hover lifts the card 4px (and its shadow deepens) so it reads as clickable;
                // pressing settles it slightly. Motion only fires hover for mouse, not touch.
                whileHover={{ y: -4, transition: LIFT }}
                whileTap={{ ...TAP_LG, y: -2 }}
                transition={TAP_TRANSITION}
                key={tool.id}
                type="button"
                onClick={() => onOpen(tool.id)}
                onPointerEnter={() => preloadTool(tool.id)}
                onFocus={() => preloadTool(tool.id)}
                className={clsx(
                  'group flex min-w-0 cursor-pointer flex-col gap-1 rounded-shell border border-line bg-panel p-2 text-left shadow-panel transition-[box-shadow,border-color] duration-200 ease-out hover:border-mute/40 hover:shadow-lift',
                  CARD_SPAN[tool.size ?? 'sm'],
                )}
              >
                <div className="pointer-events-none min-h-0 flex-1 overflow-hidden rounded-pill bg-sunken" aria-hidden="true">
                  {Preview && <Preview state={states[tool.id]} />}
                </div>
                <div className="flex items-start gap-2 px-2 pt-2 pb-1">
                  <tool.Icon size={18} />
                  <div className="min-w-0">
                    <div className="text-[14px] leading-5 font-semibold">{tool.name}</div>
                    <div className="truncate text-[13px] text-mute">{tool.description}</div>
                  </div>
                </div>
              </motion.button>
            )
          })}
          {hasGap && (
            <div className="flex items-center justify-center rounded-shell border border-dashed border-line text-[13px] text-mute">
              More tools later
            </div>
          )}
        </section>

        <Catalog states={states} onOpen={onOpen} />

        <HistoryList history={history} onOpen={onOpen} />
      </div>
    </div>
  )
}

function HistoryList({
  history,
  onOpen,
}: {
  history: HistoryApi
  onOpen: (tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) => void
}) {
  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between px-1">
        <h2 id="history-heading" className="m-0 text-[14px] font-semibold">
          History
        </h2>
        <span className="text-[12px] text-mute">
          Saved on export, in this browser only. Up to {HISTORY_LIMIT} per tool.
        </span>
      </div>

      {history.error && <p className="m-0 px-1 text-[13px] text-del-ink">{history.error}</p>}

      {/* Deleting the last row folds the list away, then the empty note fades in. */}
      <AnimatePresence initial={false} mode="wait">
        {history.items.length === 0 ? (
          <motion.p
            key="empty"
            className="m-0 rounded-shell border border-line bg-panel px-4 py-6 text-[13px] text-mute shadow-panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: ENTER }}
            exit={{ opacity: 0, transition: EXIT }}
          >
            Nothing yet. Export from any tool and it shows up here.
          </motion.p>
        ) : (
          <motion.ul
            key="list"
            className="m-0 list-none overflow-hidden rounded-shell border border-line bg-panel p-2 shadow-panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto', transition: ENTER }}
            exit={{ opacity: 0, height: 0, transition: EXIT }}
          >
            {/* A deleted row fades and folds away; the rows below slide up into its place. */}
            <AnimatePresence initial={false}>
              {history.items.map((item) => (
                <HistoryRow key={item.id} item={item} onOpen={onOpen} onDelete={() => void history.remove(item.id)} />
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  )
}

function HistoryRow({
  item,
  onOpen,
  onDelete,
}: {
  item: HistoryItem
  onOpen: (tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) => void
  onDelete: () => void
}) {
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
        className="grid h-11 min-w-0 flex-1 cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-float px-3 text-left"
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
        initial="rest"
        animate="rest"
        whileHover="hover"
        whileFocus="hover"
        whileTap={TAP}
        transition={TAP_TRANSITION}
        type="button"
        aria-label={`Delete ${summary}`}
        title="Delete"
        onClick={onDelete}
        className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-control text-mute opacity-0 group-hover:opacity-100 hover:bg-del-bg hover:text-del-ink focus-visible:opacity-100"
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
