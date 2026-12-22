// Local history in IndexedDB. One database, one store, capped per tool.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { normalizeState } from './permalink.ts'
import { isToolId, type HistoryItem, type ToolId, type ToolStateMap } from './types.ts'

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
  asset?: Blob,
): Promise<HistoryItem<T>> {
  const item: HistoryItem<T> = {
    id: crypto.randomUUID(),
    tool,
    label: label.trim() || defaultLabel(),
    createdAt: Date.now(),
    state: structuredClone(state),
    ...(asset ? { asset } : {}),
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

/** All tools, newest first. */
export async function listAllHistory(): Promise<HistoryItem[]> {
  const database = await db()
  const items = await database.getAllFromIndex('history', 'createdAt')
  // Entries of tools that no longer exist stay in the database but are not listed.
  return items.reverse().filter((item) => isToolId(item.tool)).map((item) => ({ ...item, state: normalizeState(item.tool, item.state) }) as HistoryItem)
}

/**
 * Save unless the tool's newest entry already holds the same state, so
 * exporting the same thing twice does not fill history with copies.
 * Returns whether anything was written.
 */
export async function saveHistoryIfChanged<T extends ToolId>(
  tool: T,
  state: ToolStateMap[T],
  asset?: Blob,
): Promise<boolean> {
  const database = await db()
  const cursor = await database
    .transaction('history')
    .store.index('tool_createdAt')
    .openCursor(toolRange(tool), 'prev')
  if (cursor && JSON.stringify(cursor.value.state) === JSON.stringify(state)) {
    const previous = cursor.value.asset
    if (!previous && !asset) return false
    if (previous && asset && previous.size === asset.size && previous.type === asset.type) {
      const [a, b] = await Promise.all([previous.arrayBuffer(), asset.arrayBuffer()])
      const bytes = new Uint8Array(b)
      if (new Uint8Array(a).every((byte, i) => byte === bytes[i])) return false
    }
  }
  await saveHistory(tool, state, '', asset)
  return true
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
