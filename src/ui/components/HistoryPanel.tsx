import { useCallback, useEffect, useState } from 'react'
import { deleteHistory, HISTORY_LIMIT, listHistory, saveHistory } from '../../core/history.ts'
import type { HistoryItem, ToolId, ToolStateMap } from '../../core/types.ts'

export function HistoryPanel<T extends ToolId>({
  tool,
  current,
  onRestore,
  describe,
}: {
  tool: T
  current: ToolStateMap[T]
  onRestore: (state: ToolStateMap[T]) => void
  /** One-line summary of a saved state, shown under its label. */
  describe?: (state: ToolStateMap[T]) => string
}) {
  const [items, setItems] = useState<HistoryItem<T>[]>([])
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    listHistory(tool).then(setItems, (err: unknown) => setError(String(err)))
  }, [tool])

  useEffect(refresh, [refresh])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await saveHistory(tool, current, label)
      setLabel('')
      refresh()
    } catch (err) {
      setError(String(err))
    }
  }

  async function remove(id: string) {
    await deleteHistory(id)
    refresh()
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium">History</h2>
        <span className="text-xs text-zinc-500">
          {items.length}/{HISTORY_LIMIT}
        </span>
      </div>

      <form onSubmit={save} className="flex gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (optional)"
          className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
        />
        <button type="submit" className="rounded-md bg-zinc-900 px-3 py-1 text-sm text-white">
          Save
        </button>
      </form>

      {error && <p className="text-xs text-red-700">{error}</p>}

      {items.length === 0 ? (
        <p className="text-xs text-zinc-500">Nothing saved yet. Saved states stay in this browser.</p>
      ) : (
        <ul className="flex max-h-80 flex-col divide-y divide-zinc-200 overflow-y-auto rounded-md border border-zinc-200">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 px-2 py-1.5">
              <button
                type="button"
                onClick={() => onRestore(item.state)}
                className="min-w-0 flex-1 text-left"
                title="Restore"
              >
                <div className="truncate text-sm">{item.label}</div>
                <div className="truncate text-xs text-zinc-500">
                  {formatTime(item.createdAt)}
                  {describe && ` · ${describe(item.state)}`}
                </div>
              </button>
              <button
                type="button"
                onClick={() => remove(item.id)}
                className="px-1 text-xs text-zinc-400 hover:text-red-700"
                aria-label={`Delete ${item.label}`}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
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
