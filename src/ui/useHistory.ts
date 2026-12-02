import { useCallback, useEffect, useState } from 'react'
import { deleteHistory, listHistory, saveHistory } from '../core/history.ts'
import type { HistoryItem, ToolId, ToolStateMap } from '../core/types.ts'

export interface HistoryApi<T extends ToolId = ToolId> {
  items: HistoryItem<T>[]
  error: string | null
  save: (state: ToolStateMap[T], label: string) => Promise<void>
  remove: (id: string) => Promise<void>
}

export function useHistory<T extends ToolId>(tool: T): HistoryApi<T> {
  const [items, setItems] = useState<HistoryItem<T>[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setItems(await listHistory(tool))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [tool])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const save = useCallback(
    async (state: ToolStateMap[T], label: string) => {
      await saveHistory(tool, state, label)
      await refresh()
    },
    [tool, refresh],
  )

  const remove = useCallback(
    async (id: string) => {
      await deleteHistory(id)
      await refresh()
    },
    [refresh],
  )

  return { items, error, save, remove }
}
