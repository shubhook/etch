import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { INSET, PANEL_MIN_WIDTH, PANEL_SHARE, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ENTER, EXIT } from '../motion.ts'
import { IconButton, Toggle } from './controls.tsx'
import { ArrowLeftIcon, MoreIcon, SidebarIcon } from './icons.tsx'
import { useDismiss } from '../useDismiss.ts'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

/**
 * What each tool renders: the canvas, an optional canvas toolbar, settings
 * sections, presets and export actions. Two blocks: the canvas, and one
 * panel on the right holding the presets (first tab) and the settings.
 *
 * There is no top bar or rail. Back and the document name float over the
 * canvas's top left corner. The tool name and Export sit in the panel's
 * header, and the dark mode switch at its foot. Hiding the panel leaves a
 * small bar with the same header in its place, so the canvas keeps its width.
 *
 * A tool with only a couple of controls can skip the panel: it passes them
 * as `actions` and no sections. The canvas then takes the full width, and the
 * controls, Export and a "more" menu (with the dark mode switch) float over
 * the canvas's top right corner. On narrow screens the controls move to a
 * second row under that corner.
 *
 * Narrow viewports give the canvas the whole window. Export and a button that
 * opens the panel float over its top right corner; the panel opens over a
 * scrim.
 */
export function ToolLayout({
  toolId,
  canvas,
  toolbar,
  canvasTop,
  startTab,
  actions,
  left,
  right,
  exports,
}: {
  toolId: string
  canvas: ReactNode
  toolbar?: ReactNode
  /** Floats over the canvas's top center, e.g. a view switch. */
  canvasTop?: ReactNode
  /** The panel tab shown first (default: the first tab). */
  startTab?: string
  /** A few controls for a tool with no panel, shown beside Export. Ignored when there are sections. */
  actions?: ReactNode
  /** Presets: the panel's first tab. */
  left: PanelSection[]
  /** The tool's settings. */
  right: PanelSection[]
  exports: ExportAction[]
}) {
  const { toolName, docName, setDocName, goHome, dark, toggleTheme } = useShell()
  const narrow = useNarrow()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useCollapsed()

  const hasPanel = left.length > 0 || right.length > 0
  const compact = !hasPanel && actions !== undefined
  const showPanel = hasPanel && (narrow ? open : !collapsed)
  const [panelWidth, setShare, resetShare] = usePanelWidth()
  const canvasRight = narrow || compact ? INSET : INSET + panelWidth + INSET
  const darkToggle = <Toggle label="Dark mode" checked={dark} onChange={(_, track) => toggleTheme(track)} />
  const heading = <ToolName name={toolName} />

  useEffect(() => {
    if (!narrow || !open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [narrow, open])

  return (
    <>
      <main
        aria-label="Canvas"
        className="absolute overflow-auto rounded-shell bg-canvas"
        style={{ top: INSET, left: INSET, right: canvasRight, bottom: INSET }}
      >
        {canvas}
      </main>

      {/* Back and the document name over the canvas's top left corner; on narrow
          screens Export and the panel button over its top right. Only the pills
          take pointer events, so the canvas stays usable around them. */}
      <div
        className="pointer-events-none absolute z-5 flex items-start justify-between gap-2 p-3"
        style={{ top: INSET, left: INSET, right: canvasRight }}
      >
        <div className={clsx(OVERLAY_PILL, 'min-w-0 gap-0.5')}>
          <IconButton label="Back to tools" onClick={goHome} className="size-inner">
            <ArrowLeftIcon />
          </IconButton>
          <DocNameInput value={docName} onChange={setDocName} />
        </div>
        {compact ? (
          <div className={clsx(OVERLAY_PILL, 'shrink-0 gap-1')}>
            {!narrow && actions}
            <ExportMenu actions={exports} />
            <MoreMenu>{darkToggle}</MoreMenu>
          </div>
        ) : narrow && (
          <div className={clsx(OVERLAY_PILL, 'shrink-0 gap-0.5')}>
            <ExportMenu actions={exports} />
            {hasPanel && (
              <IconButton label="Settings" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="size-inner">
                <SidebarIcon side="right" />
              </IconButton>
            )}
          </div>
        )}
      </div>

      {compact && narrow && actions && (
        // On narrow screens the controls get their own row under the corner pills,
        // so they stay one tap away. Canvases pad their top by NARROW_ACTIONS_CLEARANCE.
        <div
          className="pointer-events-none absolute z-5 flex justify-end px-3"
          style={{ top: INSET + 56, left: INSET, right: canvasRight }}
        >
          <div className={clsx(OVERLAY_PILL, 'gap-1 px-1')}>{actions}</div>
        </div>
      )}

      {canvasTop && (
        // Below the corner pills on narrow screens, between them on wide ones.
        <div
          className="pointer-events-none absolute z-5 flex justify-center"
          style={{ top: INSET + (narrow ? 56 : 12), left: INSET, right: canvasRight }}
        >
          <div className="pointer-events-auto">{canvasTop}</div>
        </div>
      )}

      {toolbar && (
        <div className="pointer-events-none absolute flex justify-center" style={{ left: INSET, right: canvasRight, bottom: INSET + 12 }}>
          <div className="pointer-events-auto">{toolbar}</div>
        </div>
      )}

      <AnimatePresence>
        {narrow && open && (
          <motion.div
            key="scrim"
            className="absolute inset-0 z-10 bg-scrim"
            aria-hidden="true"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: ENTER }}
            exit={{ opacity: 0, transition: EXIT }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {showPanel && (
          <PanelSlot key={`${toolId}-panel`} narrow={narrow} width={panelWidth}>
            <SettingsPanel
              label={`${toolName} settings`}
              title="Settings"
              onCollapse={() => (narrow ? setOpen(false) : setCollapsed(true))}
              closeMode={narrow}
              presets={left}
              startTab={startTab}
              sections={right}
              header={
                <>
                  {heading}
                  {!narrow && <ExportMenu actions={exports} />}
                </>
              }
              footer={darkToggle}
            />
          </PanelSlot>
        )}
      </AnimatePresence>

      {!narrow && showPanel && <ResizeHandle right={INSET + panelWidth} onShare={setShare} onReset={resetShare} />}

      {/* With no panel, or with it hidden, a bar holds the panel's place.
          It sits under the panel (z-10 < z-20), so a panel growing back covers it. */}
      <AnimatePresence initial={false}>
        {!narrow && !compact && !showPanel && (
          <motion.div
            key={`${toolId}-title-bar`}
            className="absolute z-10 flex h-header items-center gap-1 rounded-pill bg-panel pr-1.5 pl-2 shadow-panel ring-1 ring-line ring-inset"
            style={{ top: INSET, right: INSET, width: panelWidth, transformOrigin: 'top right' }}
            // Appears as the panel finishes shrinking into it.
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: { ...ENTER, delay: 0.08 } }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
          >
            {heading}
            <ExportMenu actions={exports} />
            {hasPanel && (
              <IconButton label="Show settings panel" onClick={() => setCollapsed(false)}>
                <SidebarIcon side="right" />
              </IconButton>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/** [indent %, width %] of each text line in the loading card. */
const SKELETON_LINES = [
  [0, 62],
  [6, 78],
  [6, 54],
  [12, 70],
  [12, 40],
  [6, 30],
  [0, 18],
] as const

/**
 * What a tool page shows while its code downloads: the same chrome (back
 * button, panel with the tool name, Export) around placeholder blocks, so
 * opening a tool never flashes an empty window. `panel: false` matches tools
 * whose controls float over the canvas instead of sitting in a panel.
 */
export function ToolSkeleton({ toolId, panel }: { toolId: string; panel: boolean }) {
  // A card shaped like most tools' output: a title bar, then lines of text.
  const canvas = (
    <div aria-busy="true" aria-label="Loading" className="flex size-full items-center justify-center p-8">
      <div aria-hidden="true" className="w-full max-w-[560px] rounded-frame bg-panel p-5 shadow-frame">
        <div className="mb-5 flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton size-3 rounded-full" />
          ))}
          <span className="skeleton ml-auto h-3 w-24 rounded-full" />
        </div>
        <div className="flex flex-col gap-3">
          {SKELETON_LINES.map(([indent, width], i) => (
            <span key={i} className="skeleton h-3 rounded-full" style={{ marginLeft: `${indent}%`, width: `${width}%` }} />
          ))}
        </div>
      </div>
    </div>
  )
  const sections: PanelSection[] = panel
    ? [
        {
          id: 'loading',
          title: 'Settings',
          controls: 1,
          content: (
            <div aria-hidden="true" className="flex flex-col gap-4">
              {[72, 56, 64, 48, 60].map((w, i) => (
                <div key={i} className="flex items-center justify-between gap-4">
                  <span className="skeleton h-3 rounded-full" style={{ width: w }} />
                  <span className="skeleton h-control w-1/2 rounded-control" />
                </div>
              ))}
            </div>
          ),
        },
      ]
    : []
  return <ToolLayout toolId={toolId} canvas={canvas} left={[]} right={sections} exports={[]} actions={panel ? undefined : null} />
}

/**
 * Positions the panel on the right, full height from the top of the canvas to
 * the bottom inset, and animates it in and out.
 *   Wide: grows from / shrinks into its top right corner, where the reopen bar sits.
 *   Narrow: full width (12px inset each side) over the scrim, sliding 8px in
 *   from the right.
 */
function PanelSlot({ narrow, width, children }: { narrow: boolean; width: number; children: ReactNode }) {
  const hidden = narrow ? { opacity: 0, x: 8 } : { opacity: 0, scale: 0.96, x: 4, y: -4 }
  return (
    <motion.div
      className="absolute z-20 flex flex-col"
      style={{
        top: INSET,
        bottom: INSET,
        ...(narrow ? { left: INSET, right: INSET } : { right: INSET, width }),
        transformOrigin: 'top right',
        pointerEvents: 'none',
      }}
      initial={hidden}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0, transition: ENTER }}
      exit={{ ...hidden, transition: EXIT }}
    >
      <div className="pointer-events-auto flex h-full min-h-0 flex-col">{children}</div>
    </motion.div>
  )
}

/**
 * The gap between the canvas and the panel. Drag it to resize the panel,
 * from PANEL_MIN_WIDTH up to PANEL_SHARE.max of the window; double-click resets it.
 * With focus, the arrow keys move it by 1%.
 */
function ResizeHandle({ right, onShare, onReset }: { right: number; onShare: (share: number) => void; onReset: () => void }) {
  const [dragging, setDragging] = useState(false)
  const share = (clientX: number) => (innerWidth - clientX - INSET) / innerWidth
  const now = (right - INSET) / innerWidth
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize settings panel"
      aria-valuemin={Math.round((PANEL_MIN_WIDTH / innerWidth) * 100)}
      aria-valuemax={PANEL_SHARE.max * 100}
      aria-valuenow={Math.round(now * 100)}
      tabIndex={0}
      className="group absolute z-30 flex cursor-col-resize touch-none justify-center outline-none"
      style={{ top: INSET, bottom: INSET, right, width: INSET }}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        setDragging(true)
      }}
      onPointerMove={(e) => dragging && onShare(share(e.clientX))}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onShare(now + 0.01)
        else if (e.key === 'ArrowRight') onShare(now - 0.01)
        else return
        e.preventDefault()
      }}
    >
      {/* A short grip in the middle of the gap, shown on hover, focus and while dragging. */}
      <span
        className={clsx(
          'my-auto h-control w-1 rounded-full bg-mute/50 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:bg-accent group-focus-visible:opacity-100',
          dragging && 'bg-ink/60 opacity-100',
        )}
      />
      {/* While dragging, a full-window layer keeps the col-resize cursor and stops the canvas reacting. */}
      {dragging && <div className="fixed inset-0 cursor-col-resize" />}
    </div>
  )
}

const PANEL_KEY = 'etch-panel-share'

const readShare = () => {
  try {
    const v = Number(localStorage.getItem(PANEL_KEY))
    return v > 0 && v <= PANEL_SHARE.max ? v : PANEL_SHARE.default
  } catch {
    return PANEL_SHARE.default
  }
}

const subscribeResize = (cb: () => void) => {
  addEventListener('resize', cb)
  return () => removeEventListener('resize', cb)
}

/**
 * The panel's width in px: a share of the window (PANEL_SHARE), so it scales
 * with the window, kept between PANEL_MIN_WIDTH and the max share. The share is remembered per browser; works without storage.
 */
function usePanelWidth(): [number, (share: number) => void, () => void] {
  const [share, setState] = useState(readShare)
  const windowWidth = useSyncExternalStore(subscribeResize, () => innerWidth)
  const set = (next: number) => {
    const v = Math.min(PANEL_SHARE.max, Math.max(PANEL_MIN_WIDTH / innerWidth, next))
    setState(v)
    try {
      localStorage.setItem(PANEL_KEY, String(v))
    } catch {
      // Blocked storage: the width holds for this session.
    }
  }
  const width = Math.max(PANEL_MIN_WIDTH, Math.min(windowWidth * PANEL_SHARE.max, windowWidth * share))
  return [Math.round(width), set, () => set(PANEL_SHARE.default)]
}

/** The "more" button in a panel-less tool's pill, opening a small menu of rows below it. */
function MoreMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, root, () => setOpen(false))
  return (
    <div ref={root} className="relative">
      <IconButton label="More" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={clsx('size-inner', open && 'bg-sunken text-ink')}>
        <MoreIcon />
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="More"
            // Grows out of the button's corner; leaves faster than it arrives.
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: ENTER }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: EXIT }}
            className="absolute top-[calc(100%+8px)] -right-0.5 z-30 flex w-64 origin-top-right flex-col rounded-float border border-line bg-panel px-4 py-2 shadow-frame"
          >
            {children}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Floating surface for the canvas overlays, the same as the panels. */
const OVERLAY_PILL = 'pointer-events-auto flex h-bar items-center rounded-float bg-panel p-0.5 shadow-panel ring-1 ring-line ring-inset'

const COLLAPSED_KEY = 'etch-panel-hidden'

/** Whether the wide-layout panel is hidden. Remembered per browser; works without storage. */
function useCollapsed(): [boolean, (next: boolean) => void] {
  const [collapsed, setState] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const set = (next: boolean) => {
    setState(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
    } catch {
      // Blocked storage: hiding still works for this session.
    }
  }
  return [collapsed, set]
}

/** The tool's name, as the panel heading. */
function ToolName({ name }: { name: string }) {
  return (
    <h1 className="m-0 min-w-0 flex-1 truncate px-2 text-[14px] leading-5 font-semibold tracking-[-0.01em]" title={name}>
      {name}
    </h1>
  )
}

/**
 * The document name beside the back button: plain text until you click it, then an
 * input that grows with its content. Enter keeps the edit, Escape reverts it.
 * The name becomes the export file name.
 */
function DocNameInput({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const before = useRef(value)
  return (
    // The hidden span sizes the grid cell, so the input is exactly as wide as its text.
    <span className="inline-grid max-w-[280px] min-w-0">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 truncate px-2 whitespace-pre">
        {value || 'Untitled'}
      </span>
      <input
        aria-label={`Document name`}
        // size=1 drops the input's default ~20-character width; the span sizes it.
        size={1}
        value={value}
        placeholder="Untitled"
        maxLength={80}
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          before.current = value
          e.currentTarget.select()
        }}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            onChange(before.current)
            e.currentTarget.blur()
          }
        }}
        onBlur={() => value !== value.trim() && onChange(value.trim())}
        className={clsx(
          'col-start-1 row-start-1 w-full',
          'h-inner min-w-0 rounded-control bg-transparent px-2 text-ink outline-none placeholder:text-ink hover:bg-sunken focus:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent',
        )}
      />
    </span>
  )
}
