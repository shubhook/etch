import { AnimatePresence, MotionConfig } from 'motion/react'
import { Suspense, useEffect, useState } from 'react'
import { toast, Toaster } from 'sonner'
import { DEFAULTS } from '../core/defaults.ts'
import { copyTextToClipboard } from '../core/export.ts'
import { saveHistoryIfChanged } from '../core/history.ts'
import { permalinkUrl, readPermalinkFromLocation, writePermalinkToLocation } from '../core/permalink.ts'
import type { Permalink, ToolId, ToolStateMap } from '../core/types.ts'
import { HistoryDialog } from './components/HistoryDialog.tsx'
import { ToolSkeleton } from './components/ToolLayout.tsx'
import { Home } from './Home.tsx'
import { ShellContext } from './shell.ts'
import { getTool, shareableState } from './tools/registry.ts'

const HASH_WRITE_DELAY = 250

/** A permalink without the tool's secrets (see `transient` and `scrub` in the registry). */
const shareable = (link: Permalink) => ({ tool: link.tool, state: shareableState(link.tool, link.state) }) as Permalink

/** Tools whose `input` holds the same format. */
const SAME_INPUT: ToolId[][] = [
  ['json', 'jsonts', 'jsonschema'],
  ['svgo', 'svgpng'],
]

/** No hash means the home page; a permalink hash means that tool, with that state. */
type View = 'home' | ToolId

interface AppState {
  view: View
  states: ToolStateMap
}

function fromLocation(states: ToolStateMap): AppState {
  const link = readPermalinkFromLocation()
  if (!link) return { view: 'home', states }
  return { view: link.tool, states: { ...states, [link.tool]: link.state } }
}

/**
 * Screenshot images, by the key kept in each browser history entry. They are
 * too big for the state or a link, so Back and Forward find them here.
 */
const images = new Map<number, Blob>()
let nextImage = 1

/** Stores the image for one browser history entry and returns that entry's state. */
function imageEntry(image: Blob | null, key = nextImage++) {
  images.delete(key)
  if (image) images.set(key, image)
  // The oldest go first, so a long session doesn't fill the memory.
  if (images.size > 20) images.delete(images.keys().next().value!)
  return { image: key }
}

const currentImageKey = () => (window.history.state as { image?: number } | null)?.image

export default function App() {
  return (
    // Honor the OS reduce-motion setting for every motion component.
    <MotionConfig reducedMotion="user">
      <Shell />
    </MotionConfig>
  )
}

function Shell() {
  const [{ view, states }, setApp] = useState(() => fromLocation(structuredClone(DEFAULTS)))
  const [shotImage, setShotImage] = useState<Blob | null>(null)
  // Goes up when the open document is replaced, so its tool starts afresh.
  const [opened, setOpened] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(false)

  const current: Permalink | null = view === 'home' ? null : ({ tool: view, state: states[view] } as Permalink)

  /** Writes edits still waiting for the debounce, so Back returns to them. */
  function flushLink() {
    if (current) writePermalinkToLocation(shareable(current))
  }

  function open(tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) {
    flushLink()
    const next = state ?? states[tool]
    if (state) setOpened((n) => n + 1)
    // Restoring a saved screenshot brings its image back with it.
    const image = tool === 'shot' && state ? (asset ?? null) : shotImage
    setShotImage(image)
    setApp((prev) => ({ view: tool, states: { ...prev.states, [tool]: next } }))
    setHistoryOpen(false)
    window.history.pushState(tool === 'shot' ? imageEntry(image) : null, '', permalinkUrl(shareable({ tool, state: next } as Permalink)))
  }

  /** Tabs that read the same kind of text carry it over, so JSON pasted into Format is there in TypeScript. */
  function openTool(tool: ToolId, preset?: Partial<ToolStateMap[ToolId]>) {
    if (tool === view && !preset) return
    const carried = view !== 'home' && view !== tool && SAME_INPUT.some((g) => g.includes(view) && g.includes(tool)) && { input: (states[view] as { input: string }).input }
    open(tool, preset || carried ? ({ ...states[tool], ...carried, ...preset } as ToolStateMap[ToolId]) : undefined)
  }

  function goHome() {
    flushLink()
    setApp((prev) => ({ ...prev, view: 'home' }))
    window.history.pushState(null, '', location.pathname + location.search)
  }

  function changeShotImage(image: Blob | null) {
    setShotImage(image)
    window.history.replaceState(imageEntry(image, currentImageKey()), '')
  }

  function update<T extends ToolId>(id: T, state: ToolStateMap[T]) {
    setApp((prev) => ({ ...prev, states: { ...prev.states, [id]: state } }))
  }

  /** Takes the open document now; the returned function saves it to history (skipped when nothing changed). */
  function beginExport() {
    if (!current) return () => {}
    const { tool, state } = shareable(current)
    const image = tool === 'shot' ? (shotImage ?? undefined) : undefined
    return () => {
      saveHistoryIfChanged(tool, state, image).catch((err: unknown) =>
        toast.error(`Not saved to history: ${err instanceof Error ? err.message : String(err)}`),
      )
    }
  }

  function copyLink() {
    if (!current) return
    const save = beginExport()
    copyTextToClipboard(permalinkUrl(shareable(current))).then(
      () => {
        toast.success('Link copied')
        save()
      },
      (err: unknown) => toast.error(err instanceof Error ? err.message : String(err)),
    )
  }

  // Keep the hash in sync with the open tool's state (debounced; replaceState, no history spam).
  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => writePermalinkToLocation(shareable(current)), HASH_WRITE_DELAY)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, view === 'home' ? null : states[view]])

  // Back/Forward, and links pasted into the address bar of an open tab.
  useEffect(() => {
    const sync = () => {
      setApp((prev) => fromLocation(prev.states))
      setOpened((n) => n + 1)
      setHistoryOpen(false)
      if (readPermalinkFromLocation()?.tool !== 'shot') return
      const key = currentImageKey()
      setShotImage((key !== undefined && images.get(key)) || null)
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const tool = view === 'home' ? null : getTool(view)
  useEffect(() => {
    document.title = tool ? `${tool.name} · etch` : 'etch'
  }, [tool])

  const View = tool?.View as
    | React.ComponentType<{
        state: unknown
        onChange: (s: unknown) => void
        asset?: Blob | null
        onAssetChange?: (asset: Blob | null) => void
      }>
    | undefined

  return (
    <ShellContext.Provider
      value={{
        copyLink,
        beginExport,
        docName: tool ? states[tool.id].name : '',
        setDocName: (name) => tool && update(tool.id, { ...states[tool.id], name } as never),
        goHome,
        openTool,
        openImage: (image) => open('shot', states.shot, image),
        openHistory: () => setHistoryOpen(true),
      }}
    >
      <div className="h-full">
          {tool && View ? (
            // Tool views load on first open; until then the tool's own top bar shows.
            <Suspense fallback={<ToolSkeleton toolId={tool.id} />}>
              <View
                key={`${view} ${opened}`}
                state={states[tool.id]}
                onChange={(s) => update(tool.id, s as never)}
                asset={tool.id === 'shot' ? shotImage : undefined}
                onAssetChange={tool.id === 'shot' ? changeShotImage : undefined}
              />
            </Suspense>
          ) : (
            <Home />
          )}
      </div>

      <AnimatePresence>
        {historyOpen && <HistoryDialog onOpen={open} onClose={() => setHistoryOpen(false)} />}
      </AnimatePresence>
      <Toaster
        theme="dark"
        position="bottom-right"
        offset={16}
        // Sonner's own success/error/warning/info colors; only shape and type are ours.
        richColors
        toastOptions={{
          style: { borderRadius: 10, boxShadow: 'var(--pop-shadow)', fontSize: 13, fontFamily: 'var(--font-sans)' },
        }}
      />
    </ShellContext.Provider>
  )
}
