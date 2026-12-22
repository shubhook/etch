import { AnimatePresence, motion } from 'motion/react'
import { useRef } from 'react'
import { HISTORY_LIMIT } from '../../core/history.ts'
import type { HistoryItem, ToolId, ToolStateMap } from '../../core/types.ts'
import { ENTER, EXIT, TAP, TAP_TRANSITION } from '../motion.ts'
import { getTool, preloadTool } from '../tools/registry.ts'
import { useDismiss } from '../useDismiss.ts'
import { useAllHistory } from '../useHistory.ts'
import { useModalFocus } from '../useModalFocus.ts'
import { BounceScroll } from './BounceScroll.tsx'
import { IconButton } from './controls.tsx'
import { CloseIcon, Icon, TrashIcon } from './icons.tsx'

type OpenTool = (tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) => void

/** Every saved export, newest first. */
export function HistoryDialog({ onOpen, onClose }: { onOpen: OpenTool; onClose: () => void }) {
  const history = useAllHistory()
  const panel = useRef<HTMLElement>(null)
  useDismiss(true, panel, onClose)
  useModalFocus(true, panel)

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
        className="flex max-h-[70dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-[12px] border border-line-strong bg-pop shadow-pop"
      >
        <div className="flex h-header shrink-0 items-center justify-between pr-3 pl-5">
          <h2 id="history-heading" className="m-0 text-[14px] font-semibold">
            History <span className="ml-2 text-[12px] font-normal text-mute">{history.items.length} saved</span>
          </h2>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>

        {history.error && <p className="m-0 px-4 pt-3 text-[13px] text-del-ink">{history.error}</p>}

        {history.items.length === 0 ? (
          <p className="m-0 px-5 pb-2 text-[13px] text-mute">Nothing yet. Export from any tool and it shows up here.</p>
        ) : (
          <BounceScroll className="min-h-0 overflow-y-auto">
            <ul className="m-0 list-none px-2">
              {/* A deleted row fades and folds away; the rows below slide up into its place. */}
              <AnimatePresence initial={false}>
                {history.items.map((item) => (
                  <HistoryRow key={item.id} item={item} onOpen={onOpen} onDelete={() => void history.remove(item.id)} />
                ))}
              </AnimatePresence>
            </ul>
          </BounceScroll>
        )}

        <p className="m-0 shrink-0 px-5 py-4 text-[12px] text-mute">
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
      className="group flex items-center overflow-hidden rounded-inner hover:bg-hover"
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
        className="grid h-bar min-w-0 flex-1 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-inner px-3 text-left"
      >
        <Icon name={tool.icon} size={18} className="text-mute" />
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
