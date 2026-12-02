import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEFAULTS } from '../core/defaults.ts'
import { copyTextToClipboard } from '../core/export.ts'
import { permalinkUrl, readPermalinkFromLocation, writePermalinkToLocation } from '../core/permalink.ts'
import type { Permalink, ToolId, ToolStateMap } from '../core/types.ts'
import { HistoryDisclosure } from './components/HistoryDisclosure.tsx'
import { LinkIcon, MoonIcon, SunIcon } from './components/icons.tsx'
import { IconButton } from './components/controls.tsx'
import { NavRail } from './components/NavRail.tsx'
import { ToastProvider, useToast } from './components/Toast.tsx'
import { isTypingTarget, MIN_APP_WIDTH, ShellContext } from './shell.ts'
import { useTheme } from './theme.ts'
import { getTool, TOOLS } from './tools/registry.ts'
import { useHistory } from './useHistory.ts'

const HASH_WRITE_DELAY = 250

interface AppState {
  active: ToolId
  states: ToolStateMap
}

function initialState(): AppState {
  const link = readPermalinkFromLocation()
  const states = structuredClone(DEFAULTS)
  if (!link) return { active: TOOLS[0].id, states }
  return { active: link.tool, states: { ...states, [link.tool]: link.state } }
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  )
}

function Shell() {
  const [{ active, states }, setApp] = useState(initialState)
  const [theme, toggleTheme] = useTheme()
  const [exportSlot, setExportSlot] = useState<HTMLElement | null>(null)
  const history = useHistory(active)
  const toast = useToast()

  const tool = getTool(active)
  const current = { tool: active, state: states[active] } as Permalink

  function update<T extends ToolId>(id: T, state: ToolStateMap[T]) {
    setApp((prev) => ({ ...prev, states: { ...prev.states, [id]: state } }))
  }
  const select = (id: ToolId) => setApp((prev) => ({ ...prev, active: id }))

  function copyLink() {
    copyTextToClipboard(permalinkUrl(current)).then(
      () => toast('Link copied'),
      (err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error'),
    )
  }

  function saveToHistory() {
    history.save(states[active] as never, '').then(
      () => toast('Saved to history'),
      (err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error'),
    )
  }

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
      setApp((prev) => ({ active: link.tool, states: { ...prev.states, [link.tool]: link.state } }))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Global shortcuts. Read the latest handlers through a ref so the listener is bound once.
  const handlers = useRef({ select, copyLink, saveToHistory })
  useLayoutEffect(() => {
    handlers.current = { select, copyLink, saveToHistory }
  })
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      const digit = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1
      // Mod+digit. Some browsers keep Mod+1..9 for their own tabs, so a bare
      // digit also works when focus is not in a text field.
      if (digit >= 0 && digit < TOOLS.length && !e.shiftKey && !e.altKey && (mod || !isTypingTarget(document.activeElement))) {
        e.preventDefault()
        handlers.current.select(TOOLS[digit].id)
      } else if (mod && !e.shiftKey && key === 's') {
        e.preventDefault()
        handlers.current.saveToHistory()
      } else if (mod && e.shiftKey && key === 'l') {
        e.preventDefault()
        handlers.current.copyLink()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const View = tool.View as React.ComponentType<{ state: unknown; onChange: (s: unknown) => void }>

  return (
    <ShellContext.Provider value={{ exportSlot }}>
      <div className="grid h-full grid-rows-[48px_minmax(0,1fr)]" style={{ minWidth: MIN_APP_WIDTH }}>
        <header className="z-30 flex items-center gap-4 border-b border-line bg-panel pr-3 pl-5">
          <div className="flex min-w-0 items-baseline gap-2 text-[14px]">
            <span className="font-semibold tracking-tight">etch</span>
            <span className="text-mute" aria-hidden="true">
              ·
            </span>
            <span className="truncate text-mute">{tool.name}</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <IconButton label="Copy share link" onClick={copyLink}>
              <LinkIcon />
            </IconButton>
            <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggleTheme}>
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </IconButton>
            <div ref={setExportSlot} className="ml-2" />
          </div>
        </header>

        <div className="relative min-h-0 bg-canvas">
          <View key={active} state={states[active]} onChange={(s) => update(active, s as never)} />
          <NavRail
            items={TOOLS}
            active={active}
            onSelect={select}
            footer={
              <HistoryDisclosure
                key={active}
                toolName={tool.name}
                history={history as never}
                current={states[active] as never}
                onRestore={(s) => update(active, s as never)}
                describe={tool.describe as (s: unknown) => string}
              />
            }
          />
        </div>
      </div>
    </ShellContext.Provider>
  )
}
