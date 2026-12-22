import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ToolId } from '../../core/types.ts'
import { ENTER, EXIT } from '../motion.ts'
import { PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { family, getTool } from '../tools/registry.ts'
import { IconButton, Segmented } from './controls.tsx'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { Icon, PanelIcon } from './icons.tsx'
import { Mark } from './Logo.tsx'
import { useModalFocus } from '../useModalFocus.ts'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'
import { ToolMenu } from './ToolMenu.tsx'

/**
 * What each tool renders: a top bar (tool menu, tabs, exports), the work area,
 * and its settings. Settings sit in a panel on the right, or, for a tool with
 * only a few (`bar`), in one row under the top bar.
 *
 * On narrow screens the panel is a bottom sheet over a scrim.
 */
export function ToolLayout({
  toolId,
  canvas,
  toolbar,
  view,
  startTab,
  actions,
  bar = false,
  left = [],
  right = [],
  exports,
}: {
  toolId: ToolId
  canvas: ReactNode
  /** Floats over the work area's bottom center, e.g. zoom. */
  toolbar?: ReactNode
  /** A view switch, centered in the top bar. */
  view?: ReactNode
  /** The panel tab shown first (default: the first tab). */
  startTab?: string
  /** Extra controls beside the export button. */
  actions?: ReactNode
  /** Lays the settings out in one row above the work area instead of a panel. */
  bar?: boolean
  /** What to make: mode, type, presets. Shown before `right`. */
  left?: PanelSection[]
  /** The tool's settings. */
  right?: PanelSection[]
  exports: ExportAction[]
}) {
  const { goHome, openTool } = useShell()
  const tool = getTool(toolId)
  const narrow = useNarrow()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useStored<boolean>('etch-panel-hidden', false)
  const [width, setWidth] = useStored<number>('etch-panel-width', PANEL_WIDTH.default)

  const sections = [...left, ...right]
  const hasPanel = !bar && sections.length > 0
  const shown = narrow ? open : !hidden

  const siblings = family(toolId)
  const tabs = siblings.length > 0 && (
    <Segmented
      label={`${tool.name} tools`}
      value={toolId}
      options={siblings.map((t) => ({ value: t.id, label: t.tab ?? t.name }))}
      onChange={(id) => openTool(id)}
    />
  )

  const sheet = useRef<HTMLDivElement>(null)
  useModalFocus(hasPanel && narrow && open, sheet)
  useEffect(() => {
    if (!narrow || !open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [narrow, open])

  return (
    <div className="relative flex h-full min-w-0 flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2 px-3 lg:h-header">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button type="button" aria-label="Home" title="Home" onClick={goHome} className="hit flex size-control shrink-0 items-center justify-center rounded-control hover:bg-hover">
            <Mark size={20} />
          </button>
          <ToolMenu tool={tool} />
          {!narrow && tabs}
        </div>
        {!narrow && view}
        <div className="flex shrink-0 items-center justify-end gap-2 lg:min-w-0 lg:flex-1">
          {!narrow && actions}
          <ExportMenu actions={exports} />
          {hasPanel && (
            <IconButton
              label={shown ? 'Hide settings' : 'Show settings'}
              aria-expanded={shown}
              onClick={() => (narrow ? setOpen(!open) : setHidden(!hidden))}
            >
              {narrow ? <Icon name="sliders-horizontal" size={18} /> : <PanelIcon size={18} />}
            </IconButton>
          )}
        </div>
      </header>

      {narrow && (tabs || view || actions) && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto px-3 pb-2 *:shrink-0">
          {tabs}
          {view}
          {actions}
        </div>
      )}

      {bar && sections.some((s) => s.controls > 0) && (
        <div className="control-bar flex shrink-0 items-center gap-5 overflow-x-auto px-3 pb-2">
          {sections
            .filter((s) => s.controls > 0)
            .map((s) => (
              <div key={s.id} role="group" aria-label={s.title} className="flex shrink-0 items-center gap-5">
                {s.compact ?? s.content}
              </div>
            ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-2 px-3 pb-3">
        <div className="relative min-w-0 flex-1">
          <main aria-label="Work area" className="absolute inset-0 overflow-auto">
            {canvas}
          </main>
          {toolbar && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
              <div className="pointer-events-auto">{toolbar}</div>
            </div>
          )}
        </div>

        {hasPanel && !narrow && shown && (
          <div className="pane relative shrink-0" style={{ width }}>
            <ResizeHandle width={width} onChange={setWidth} />
            <SettingsPanel key={toolId} label={`${tool.name} settings`} sections={sections} startTab={startTab} />
          </div>
        )}
      </div>

      <AnimatePresence>
        {hasPanel && narrow && open && (
          <motion.div
            key="scrim"
            className="absolute inset-0 z-20 bg-scrim"
            aria-hidden="true"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: ENTER }}
            exit={{ opacity: 0, transition: EXIT }}
          />
        )}
        {hasPanel && narrow && open && (
          <motion.div
            key="sheet"
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            className="pane absolute inset-x-0 bottom-0 z-30 h-[70%] overflow-hidden rounded-b-none"
            initial={{ y: '100%' }}
            animate={{ y: 0, transition: ENTER }}
            exit={{ y: '100%', transition: EXIT }}
          >
            <SettingsPanel key={toolId} label={`${tool.name} settings`} sections={sections} startTab={startTab} onClose={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** What a tool shows while its code downloads: its own top bar and an empty work area. */
export function ToolSkeleton({ toolId }: { toolId: ToolId }) {
  return <ToolLayout toolId={toolId} canvas={<div aria-busy="true" aria-label="Loading" />} exports={[]} />
}

/** Drag the panel's left edge to resize it; double-click resets. With focus, the arrow keys move it by 10px. */
function ResizeHandle({ width, onChange }: { width: number; onChange: (width: number) => void }) {
  const from = useRef<{ x: number; width: number } | null>(null)
  const set = (w: number) => onChange(Math.round(Math.min(PANEL_WIDTH.max, Math.max(PANEL_WIDTH.min, w))))
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize settings"
      aria-valuemin={PANEL_WIDTH.min}
      aria-valuemax={PANEL_WIDTH.max}
      aria-valuenow={width}
      tabIndex={0}
      className="group absolute inset-y-0 -left-2.5 z-10 flex w-3 cursor-col-resize touch-none justify-center outline-none"
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { x: e.clientX, width }
      }}
      onPointerMove={(e) => from.current && set(from.current.width + from.current.x - e.clientX)}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onDoubleClick={() => onChange(PANEL_WIDTH.default)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') set(width + 10)
        else if (e.key === 'ArrowRight') set(width - 10)
        else return
        e.preventDefault()
      }}
    >
      <span className="my-auto h-8 w-0.5 rounded-full bg-mute opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100" />
    </div>
  )
}

/** State remembered per browser. Works for the session when storage is blocked. */
function useStored<T extends boolean | number>(key: string, initial: T): readonly [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return typeof v === typeof initial ? (v as T) : initial
    } catch {
      return initial
    }
  })
  const set = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Blocked storage.
    }
  }
  return [value, set]
}
