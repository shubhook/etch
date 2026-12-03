import { useCallback, useEffect, useState } from 'react'
import { deleteHistory, listAllHistory } from '../core/history.ts'
import type { HistoryItem } from '../core/types.ts'

export interface HistoryApi {
  items: HistoryItem[]
  error: string | null
  remove: (id: string) => Promise<void>
}

/** Every saved document across tools, newest first. Reloads on mount. */
export function useAllHistory(): HistoryApi {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setItems(await listAllHistory())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const remove = useCallback(
    async (id: string) => {
      await deleteHistory(id)
      await refresh()
    },
    [refresh],
  )

  return { items, error, remove }
}
