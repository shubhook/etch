import clsx from 'clsx'
import { animateView } from 'motion'
import { MotionConfig, motion } from 'motion/react'
import { flushSync } from 'react-dom'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { toast, Toaster } from 'sonner'
import { DEFAULTS } from '../core/defaults.ts'
import { copyTextToClipboard } from '../core/export.ts'
import { saveHistoryIfChanged } from '../core/history.ts'
import { permalinkUrl, readPermalinkFromLocation, writePermalinkToLocation } from '../core/permalink.ts'
import type { Permalink, ToolId, ToolStateMap } from '../core/types.ts'
import { IconButton } from './components/controls.tsx'
import { ArrowLeftIcon, LinkIcon, MoonIcon, SunIcon } from './components/icons.tsx'
import { Mark, Wordmark } from './components/Logo.tsx'
import { Home } from './Home.tsx'
import { EASE_OUT, TAP, TAP_TRANSITION } from './motion.ts'
import { ShellContext, useNarrow } from './shell.ts'
import { useTheme } from './theme.ts'
import { getTool, shareableState } from './tools/registry.ts'

const HASH_WRITE_DELAY = 250

/** A permalink with the tool's secret fields reset (see ToolDef.transient). */
const shareable = (link: Permalink) => ({ tool: link.tool, state: shareableState(link.tool, link.state) }) as Permalink

/** Floating control group, the same surface as the panels. */
export const PILL =
  'flex h-13 min-w-0 items-center gap-1 rounded-pill border border-line bg-panel p-2 shadow-panel'

/** No hash means the tools page; a permalink hash means that tool, with that state. */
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
  const [theme, toggleTheme] = useTheme()
  const [exportSlot, setExportSlot] = useState<HTMLElement | null>(null)
  const [panelTabsSlot, setPanelTabsSlot] = useState<HTMLElement | null>(null)
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const narrow = useNarrow()

  const current: Permalink | null = view === 'home' ? null : ({ tool: view, state: states[view] } as Permalink)

  // Navigation pushes a browser history entry so Back returns to the tools page.
  // The screenshot image: too big for the state or a link, so it's held here
  // for the session and saved with history entries.
  const [shotImage, setShotImage] = useState<Blob | null>(null)

  function open(tool: ToolId, state?: ToolStateMap[ToolId], asset?: Blob) {
    const next = state ?? states[tool]
    // Restoring a history entry brings its image back with it.
    if (tool === 'shot' && state) setShotImage(asset ?? null)
    setApp((prev) => ({ view: tool, states: { ...prev.states, [tool]: next } }))
    window.history.pushState(null, '', permalinkUrl({ tool, state: shareableState(tool, next) } as Permalink))
  }

  const goHome = useCallback(() => {
    setApp((prev) => ({ ...prev, view: 'home' }))
    window.history.pushState(null, '', location.pathname + location.search)
  }, [])

  function update<T extends ToolId>(id: T, state: ToolStateMap[T]) {
    setApp((prev) => ({ ...prev, states: { ...prev.states, [id]: state } }))
  }

  // Exports save the open document to history (skipped when nothing changed).
  const latest = useRef({ link: current, shotImage })
  useLayoutEffect(() => {
    latest.current = { link: current, shotImage }
  })
  const onExported = useCallback(() => {
    const { link, shotImage: image } = latest.current
    if (!link) return
    saveHistoryIfChanged(link.tool, shareableState(link.tool, link.state), link.tool === 'shot' ? (image ?? undefined) : undefined).catch((err: unknown) =>
      toast.error(`Not saved to history: ${err instanceof Error ? err.message : String(err)}`),
    )
  }, [])

  function copyLink() {
    if (!current) return
    copyTextToClipboard(permalinkUrl(shareable(current))).then(
      () => {
        toast.success('Link copied')
        onExported()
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
    const sync = () => setApp((prev) => fromLocation(prev.states))
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const tool = view === 'home' ? null : getTool(view)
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
        exportSlot,
        panelTabsSlot,
        titleSlot,
        onExported,
        toolName: tool?.name ?? '',
        docName: tool ? states[tool.id].name : '',
        setDocName: (name) => tool && update(tool.id, { ...states[tool.id], name } as never),
        goHome,
      }}
    >
      {/* Rows size to content: one row of pills on wide screens; on narrow screens a
          second row holds the Presets / Properties tabs. No minimum width, so the
          shell never scrolls sideways. */}
      <div className="grid h-full grid-rows-[auto_minmax(0,1fr)]">
        {/* No bar: floating pills on the app background, like sombra.design's toolbars. */}
        <header className={clsx('z-30 flex min-w-0 flex-col gap-2 pt-3 pb-3', tool && 'px-3')}>
          <div
            className={clsx(
              'grid items-center gap-2',
              narrow ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-[1fr_auto_1fr]',
              // Tools page: no pills; the row lines up with the bento grid's edges.
              !tool && 'mx-auto w-full max-w-[1120px] px-3',
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              {tool ? (
                <motion.button
                  whileTap={TAP}
                  transition={TAP_TRANSITION}
                  type="button"
                  onClick={goHome}
                  aria-label="Back to tools"
                  title="Back to tools"
                  className="flex size-13 shrink-0 items-center justify-center rounded-pill border border-line bg-panel text-mute shadow-panel hover:bg-sunken hover:text-ink"
                >
                  <ArrowLeftIcon />
                </motion.button>
              ) : (
                <h1 className="m-0 flex h-13 items-center gap-2 text-[14px] font-normal">
                  <Mark size={18} />
                  <Wordmark size={18} />
                </h1>
              )}
              {narrow && <div ref={setTitleSlot} className="flex min-w-0" />}
            </div>

            {!narrow && <div ref={setTitleSlot} className="flex justify-center" />}

            <div className="flex justify-end">
              <div className={tool ? PILL : 'flex h-13 items-center'}>
                {tool && (
                  <IconButton label="Copy share link" onClick={copyLink}>
                    <LinkIcon />
                  </IconButton>
                )}
                <IconButton label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={(e) => switchTheme(e.currentTarget, toggleTheme)}>
                  {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
                </IconButton>
                {tool && <div ref={setExportSlot} className="ml-1" />}
              </div>
            </div>
          </div>

          <div ref={setPanelTabsSlot} className="flex justify-center empty:hidden" />
        </header>

        <div className="relative min-h-0">
          {tool && View ? (
            // Tool views load on first open; the shell stays up meanwhile.
            <Suspense fallback={null}>
              <View
                key={view}
                state={states[tool.id]}
                onChange={(s) => update(tool.id, s as never)}
                asset={tool.id === 'shot' ? shotImage : undefined}
                onAssetChange={tool.id === 'shot' ? setShotImage : undefined}
              />
            </Suspense>
          ) : (
            <Home states={states} onOpen={open} />
          )}
        </div>
      </div>
      <Toaster
        theme={theme}
        position="bottom-right"
        offset={16}
        // Sonner's own success/error/warning/info colors; only shape and type are ours.
        richColors
        toastOptions={{
          style: {
            borderRadius: 12,
            boxShadow: 'var(--frame-shadow)',
            fontSize: 13,
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
    </ShellContext.Provider>
  )
}

/**
 * Theme switch as a spread: the new theme is revealed by a circle growing from
 * the toggle button until it covers the window (Motion drives the browser's
 * view transition). The old theme stays fully opaque underneath, so nothing
 * dissolves. Falls back to an instant switch without View Transitions or with
 * reduced motion.
 */
function switchTheme(button: HTMLElement, toggle: () => void) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || typeof document.startViewTransition !== 'function') return toggle()
  const r = button.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  animateView(() => flushSync(toggle))
    .new({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, { duration: 0.5, ease: EASE_OUT })
    .old({ opacity: [1, 1] }, { duration: 0.5 })
}
