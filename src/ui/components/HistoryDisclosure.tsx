import clsx from 'clsx'
import { useEffect, useId, useRef, useState } from 'react'
import { HISTORY_LIMIT } from '../../core/history.ts'
import type { ToolId, ToolStateMap } from '../../core/types.ts'
import type { HistoryApi } from '../useHistory.ts'
import { MOD_KEY } from '../shell.ts'
import { Button } from './controls.tsx'
import { CloseIcon, PIXEL_HISTORY, PixelIcon } from './icons.tsx'
import { useToast } from './Toast.tsx'

/**
 * Collapsed by default at the bottom of the nav. The rail is too narrow for a
 * list, so the expanded section opens beside it, attached to the toggle.
 */
export function HistoryDisclosure<T extends ToolId>({
  toolName,
  history,
  current,
  onRestore,
  describe,
}: {
  toolName: string
  history: HistoryApi<T>
  current: ToolStateMap[T]
  onRestore: (state: ToolStateMap[T]) => void
  describe: (state: ToolStateMap[T]) => string
}) {
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState('')
  const toast = useToast()
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await history.save(current, label)
      setLabel('')
      toast('Saved to history')
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="History"
        title="History"
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          'flex size-11 items-center justify-center rounded-[6px]',
          open ? 'bg-sunken text-ink' : 'text-mute hover:bg-sunken hover:text-ink',
        )}
      >
        <PixelIcon rows={PIXEL_HISTORY} size={16} />
      </button>

      {open && (
        <section
          id={panelId}
          aria-label="History"
          className="absolute bottom-0 left-[calc(100%+20px)] flex max-h-[min(480px,calc(100vh-120px))] w-[300px] flex-col rounded-frame border border-line bg-panel shadow-hard"
        >
          <header className="flex h-11 shrink-0 items-center justify-between border-b border-line pr-1 pl-4">
            <h2 className="m-0 text-[13px] font-semibold">
              History <span className="font-normal text-mute">· {toolName}</span>
            </h2>
            <div className="flex items-center gap-1">
              <span className="font-mono text-xs text-mute tabular-nums">
                {history.items.length}/{HISTORY_LIMIT}
              </span>
              <button
                type="button"
                aria-label="Close history"
                onClick={() => setOpen(false)}
                className="flex size-9 items-center justify-center rounded-[4px] text-mute hover:bg-sunken hover:text-ink"
              >
                <CloseIcon />
              </button>
            </div>
          </header>

          <form onSubmit={save} className="flex shrink-0 gap-2 border-b border-line p-3">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label for this state"
              spellCheck={false}
              aria-label="History label"
              className="h-9 min-w-0 flex-1 rounded-[4px] border border-line bg-sunken px-2.5 text-[13px] outline-none focus:border-accent"
            />
            <Button type="submit" variant="primary" title={`Save (${MOD_KEY}S)`}>
              Save
            </Button>
          </form>

          {history.error && <p className="m-0 px-4 py-2 text-xs text-del-ink">{history.error}</p>}

          {history.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-[13px] text-mute">
              <PixelIcon rows={PIXEL_HISTORY} size={27} className="opacity-40" />
              Nothing saved for this tool yet. Saved states stay in this browser.
            </div>
          ) : (
            <ul className="m-0 min-h-0 list-none overflow-y-auto p-1">
              {history.items.map((item) => (
                <li key={item.id} className="group flex items-center rounded-[4px] hover:bg-sunken">
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(item.state)
                      toast(`Restored "${item.label}"`)
                    }}
                    className="min-w-0 flex-1 px-3 py-2 text-left"
                  >
                    <div className="truncate text-[13px]">{item.label}</div>
                    <div className="truncate text-xs text-mute">
                      {formatTime(item.createdAt)} · {describe(item.state)}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${item.label}`}
                    onClick={() => void history.remove(item.id)}
                    className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-[4px] text-mute opacity-0 group-hover:opacity-100 hover:text-del-ink focus-visible:opacity-100"
                  >
                    <CloseIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
