import { useEffect, useState } from 'react'
import { DEFAULTS } from '../core/defaults.ts'
import { copyTextToClipboard } from '../core/export.ts'
import {
  permalinkUrl,
  readPermalinkFromLocation,
  writePermalinkToLocation,
} from '../core/permalink.ts'
import type { Permalink, ToolId, ToolStateMap } from '../core/types.ts'
import { ExportBar } from './components/ExportBar.tsx'
import { Tabs } from './components/Tabs.tsx'
import { BadgeGen } from './tools/BadgeGen.tsx'
import { CodeToImage } from './tools/CodeToImage.tsx'
import { DiffJson } from './tools/DiffJson.tsx'

const TABS: { id: ToolId; label: string }[] = [
  { id: 'code', label: 'Code to image' },
  { id: 'diff', label: 'Diff' },
  { id: 'badge', label: 'Badge' },
]

const HASH_WRITE_DELAY = 250

interface AppState {
  active: ToolId
  states: ToolStateMap
}

function initialState(): AppState {
  const link = readPermalinkFromLocation()
  const states = structuredClone(DEFAULTS)
  if (!link) return { active: 'code', states }
  return { active: link.tool, states: { ...states, [link.tool]: link.state } }
}

export default function App() {
  const [{ active, states }, setApp] = useState(initialState)
  const current = { tool: active, state: states[active] } as Permalink

  // Keep the hash in sync with the active tool's state (debounced; replaceState, no history spam).
  useEffect(() => {
    const t = setTimeout(() => writePermalinkToLocation(current), HASH_WRITE_DELAY)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, states[active]])

  // Pasting a link into the address bar of an open tab fires hashchange.
  useEffect(() => {
    const onHashChange = () => {
      const link = readPermalinkFromLocation()
      if (!link) return
      setApp((prev) => ({
        active: link.tool,
        states: { ...prev.states, [link.tool]: link.state },
      }))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function update<T extends ToolId>(tool: T, state: ToolStateMap[T]) {
    setApp((prev) => ({ ...prev, states: { ...prev.states, [tool]: state } }))
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <h1 className="font-mono text-lg font-semibold">etch</h1>
          <Tabs items={TABS} value={active} onChange={(id) => setApp((p) => ({ ...p, active: id }))} />
        </div>
        <ExportBar
          actions={[
            {
              id: 'link',
              label: 'Copy link',
              doneLabel: 'Link copied',
              run: () => copyTextToClipboard(permalinkUrl(current)),
            },
          ]}
        />
      </header>

      <main>
        {active === 'code' && <CodeToImage state={states.code} onChange={(s) => update('code', s)} />}
        {active === 'diff' && <DiffJson state={states.diff} onChange={(s) => update('diff', s)} />}
        {active === 'badge' && <BadgeGen state={states.badge} onChange={(s) => update('badge', s)} />}
      </main>
    </div>
  )
}
