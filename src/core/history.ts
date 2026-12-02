// Local history in IndexedDB. One database, one store, capped per tool.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { normalizeState } from './permalink.ts'
import type { HistoryItem, ToolId, ToolStateMap } from './types.ts'

export const HISTORY_LIMIT = 50

interface DevtoolsDB extends DBSchema {
  history: {
    key: string
    value: HistoryItem
    indexes: {
      tool: ToolId
      createdAt: number
      tool_createdAt: [ToolId, number]
    }
  }
}

let dbPromise: Promise<IDBPDatabase<DevtoolsDB>> | null = null

function db(): Promise<IDBPDatabase<DevtoolsDB>> {
  dbPromise ??= openDB<DevtoolsDB>('devtools', 1, {
    upgrade(database) {
      const store = database.createObjectStore('history', { keyPath: 'id' })
      store.createIndex('tool', 'tool')
      store.createIndex('createdAt', 'createdAt')
      store.createIndex('tool_createdAt', ['tool', 'createdAt'])
    },
  })
  return dbPromise
}

function toolRange(tool: ToolId): IDBKeyRange {
  return IDBKeyRange.bound([tool, -Infinity], [tool, Infinity])
}

export async function saveHistory<T extends ToolId>(
  tool: T,
  state: ToolStateMap[T],
  label: string,
): Promise<HistoryItem<T>> {
  const item: HistoryItem<T> = {
    id: crypto.randomUUID(),
    tool,
    label: label.trim() || defaultLabel(),
    createdAt: Date.now(),
    state: structuredClone(state),
  }

  const database = await db()
  const tx = database.transaction('history', 'readwrite')
  await tx.store.put(item as HistoryItem)

  // Prune oldest entries for this tool beyond the cap.
  const keys = await tx.store.index('tool_createdAt').getAllKeys(toolRange(tool))
  const excess = keys.length - HISTORY_LIMIT
  for (let i = 0; i < excess; i++) await tx.store.delete(keys[i])

  await tx.done
  return item
}

/** Newest first. States are normalized so old entries load with the current schema. */
export async function listHistory<T extends ToolId>(tool: T): Promise<HistoryItem<T>[]> {
  const database = await db()
  const items = await database.getAllFromIndex('history', 'tool_createdAt', toolRange(tool))
  return items.reverse().map((item) => ({
    ...item,
    state: normalizeState(tool, item.state),
  })) as HistoryItem<T>[]
}

export async function deleteHistory(id: string): Promise<void> {
  const database = await db()
  await database.delete('history', id)
}

export async function clearHistory(tool: ToolId): Promise<void> {
  const database = await db()
  const tx = database.transaction('history', 'readwrite')
  const keys = await tx.store.index('tool').getAllKeys(tool)
  for (const key of keys) await tx.store.delete(key)
  await tx.done
}

function defaultLabel(): string {
  return new Date().toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
