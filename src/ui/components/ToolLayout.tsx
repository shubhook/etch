import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { INSET, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ENTER, EXIT, MOVE } from '../motion.ts'
import { IconButton } from './controls.tsx'
import { SidebarIcon } from './icons.tsx'
import { LeftRail } from './LeftRail.tsx'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

type Side = 'left' | 'right'

const SIDE_LABEL: Record<Side, string> = { left: 'Presets', right: 'Properties' }

/**
 * What each tool renders: the canvas, an optional canvas toolbar, settings
 * sections for each side, and export actions. A side with no sections mounts
 * no panel, and the canvas takes that width.
 *
 * There is no top bar. On wide viewports the tool name, document name and
 * Export sit in the right panel's header. A tool with no right panel, or with
 * the right panel hidden, keeps a small bar with the same three in the right
 * column instead, so nothing floats over the canvas and the canvas keeps the
 * same width either way. Narrow viewports float the document name and Export
 * over the canvas's top corners.
 *
 * Wide viewports show both panels at full height. Hiding the left panel moves
 * its section buttons into the app rail (hover or click for a flyout) and the
 * canvas grows into the freed space. Narrow viewports show one panel at a
 * time, picked with buttons in the app rail, over a scrim.
 */
export function ToolLayout({
  toolId,
  canvas,
  toolbar,
  left,
  right,
  exports,
}: {
  toolId: string
  canvas: ReactNode
  toolbar?: ReactNode
  left: PanelSection[]
  right: PanelSection[]
  exports: ExportAction[]
}) {
  const { railSlot, toolName, docName, setDocName } = useShell()
  const narrow = useNarrow()
  const [openSide, setOpenSide] = useState<Side | null>(null)
  const [collapsed, setCollapsed] = useCollapsed()

  const hasLeft = left.length > 0
  const hasRight = right.length > 0
  const sides = [hasLeft && 'left', hasRight && 'right'].filter(Boolean) as Side[]

  const showLeft = hasLeft && (narrow ? openSide === 'left' : !collapsed.left)
  const showRight = hasRight && (narrow ? openSide === 'right' : !collapsed.right)

  // Left: the canvas grows into the space a collapsed panel frees, up to the app rail.
  // Right: the column always holds the panel or the title bar, so the canvas keeps its slot.
  const canvasLeft = narrow || !hasLeft || collapsed.left ? INSET : INSET + LEFT_PANEL_WIDTH + INSET
  const canvasRight = narrow ? INSET : INSET + RIGHT_PANEL_WIDTH + INSET
  const title = <DocTitle toolName={toolName} docName={docName} setDocName={setDocName} showTool={!narrow} />

  // Narrow: the header button closes the overlay. Wide: it collapses the panel.
  const hide = (side: Side) => (narrow ? setOpenSide(null) : setCollapsed({ ...collapsed, [side]: true }))
  const show = (side: Side) => setCollapsed({ ...collapsed, [side]: false })

  useEffect(() => {
    if (!narrow || !openSide) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenSide(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [narrow, openSide])

  return (
    <>
      <motion.main
        aria-label="Canvas"
        className="absolute overflow-auto rounded-shell bg-canvas"
        style={{ top: INSET, right: canvasRight, bottom: INSET }}
        initial={false}
        animate={{ left: canvasLeft }}
        transition={MOVE}
      >
        {canvas}
      </motion.main>

      {/* Narrow only: the document name and Export over the canvas's top corners.
          Only the two pills take pointer events, so the canvas stays usable around them. */}
      {narrow && (
        <div className="pointer-events-none absolute z-5 flex items-start justify-between gap-2 p-3" style={{ top: INSET, left: INSET, right: INSET }}>
          <div className={clsx(OVERLAY_PILL, 'min-w-0')}>{title}</div>
          <div className={clsx(OVERLAY_PILL, 'shrink-0')}>
            <ExportMenu actions={exports} />
          </div>
        </div>
      )}

      {toolbar && (
        <motion.div
          className="pointer-events-none absolute flex justify-center"
          style={{ right: canvasRight, bottom: INSET + 12 }}
          initial={false}
          animate={{ left: canvasLeft }}
          transition={MOVE}
        >
          <div className="pointer-events-auto">{toolbar}</div>
        </motion.div>
      )}

      <AnimatePresence>
        {narrow && openSide && (
          <motion.div
            key="scrim"
            className="absolute inset-0 z-10 bg-scrim"
            aria-hidden="true"
            onClick={() => setOpenSide(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: ENTER }}
            exit={{ opacity: 0, transition: EXIT }}
          />
        )}
      </AnimatePresence>

      {/* Wide: each panel in its own column. Narrow: the open one covers the canvas area edge to edge. */}
      <AnimatePresence initial={false}>
        {showLeft && (
          <PanelSlot key={`${toolId}-left`} side="left" narrow={narrow}>
            <SettingsPanel
              label={`${toolName} presets`}
              title={SIDE_LABEL.left}
              side="left"
              onCollapse={() => hide('left')}
              closeMode={narrow}
              sections={left}
            />
          </PanelSlot>
        )}
        {showRight && (
          <PanelSlot key={`${toolId}-right`} side="right" narrow={narrow}>
            <SettingsPanel
              label={`${toolName} properties`}
              title={SIDE_LABEL.right}
              side="right"
              onCollapse={() => hide('right')}
              closeMode={narrow}
              sections={right}
              header={
                narrow ? undefined : (
                  <>
                    {title}
                    <ExportMenu actions={exports} />
                  </>
                )
              }
            />
          </PanelSlot>
        )}
      </AnimatePresence>

      {/* With no right panel, or with it hidden, the title bar holds the right column.
          It sits under the panel (z-10 < z-20), so a panel growing back covers it. */}
      <AnimatePresence initial={false}>
        {!narrow && !showRight && (
          <motion.div
            key={`${toolId}-title-bar`}
            className="absolute z-10 flex h-12 items-center gap-1 rounded-pill border border-line bg-panel py-1 pr-1 pl-2 shadow-panel"
            style={{ top: INSET, right: INSET, width: RIGHT_PANEL_WIDTH, transformOrigin: 'top right' }}
            // Appears as the panel finishes shrinking into it.
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: { ...ENTER, delay: 0.08 } }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
          >
            {title}
            <ExportMenu actions={exports} />
            {hasRight && (
              <IconButton label="Show properties panel" onClick={() => show('right')}>
                <SidebarIcon side="right" />
              </IconButton>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* The app rail's middle: a collapsed left panel's section buttons (wide),
          or the Presets / Properties buttons that open one panel at a time (narrow). */}
      {railSlot &&
        createPortal(
          narrow ? (
            sides.length > 0 && (
              <div role="group" aria-label="Settings panels" className="flex flex-col items-center gap-1">
                <div className="my-1 h-px w-6 bg-line" aria-hidden="true" />
                {sides.map((side) => (
                  <IconButton
                    key={side}
                    label={SIDE_LABEL[side]}
                    aria-pressed={openSide === side}
                    onClick={() => setOpenSide((s) => (s === side ? null : side))}
                    className={clsx(openSide === side && 'bg-sunken text-ink')}
                  >
                    <SidebarIcon side={side} />
                  </IconButton>
                ))}
              </div>
            )
          ) : (
            <AnimatePresence initial={false}>
              {hasLeft && collapsed.left && (
                <LeftRail key={`${toolId}-rail`} sections={left} label={`${toolName} presets`} onExpand={() => show('left')} />
              )}
            </AnimatePresence>
          ),
          railSlot,
        )}
    </>
  )
}

/**
 * Positions a panel on its side, full height from the top of the canvas to the
 * bottom inset, and animates it in and out.
 *   Wide: grows from / shrinks into its top corner, where the reopen pill sits.
 *   Narrow: full width (12px inset each side) over the scrim, sliding 8px in
 *   from its own edge.
 * Ease-out on the way in, a shorter ease-in on the way out.
 */
function PanelSlot({ side, narrow, children }: { side: Side; narrow: boolean; children: ReactNode }) {
  const hidden = narrow
    ? { opacity: 0, x: side === 'left' ? -8 : 8 }
    : { opacity: 0, scale: 0.96, x: side === 'left' ? -4 : 4, y: -4 }
  return (
    <motion.div
      className="absolute z-20 flex flex-col"
      style={{
        top: INSET,
        bottom: INSET,
        ...(narrow
          ? { left: INSET, right: INSET }
          : { [side]: INSET, width: side === 'left' ? LEFT_PANEL_WIDTH : RIGHT_PANEL_WIDTH }),
        transformOrigin: `top ${side}`,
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

/** Floating surface for the canvas overlays, the same as the panels. */
const OVERLAY_PILL = 'pointer-events-auto flex items-center rounded-pill border border-line bg-panel p-1 shadow-panel'

const COLLAPSED_KEY = 'etch-collapsed-panels'

/** Which wide-layout panels are collapsed. Remembered per browser; works without storage. */
function useCollapsed(): [Record<Side, boolean>, (next: Record<Side, boolean>) => void] {
  const [collapsed, setState] = useState<Record<Side, boolean>>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '{}')
      return { left: v.left === true, right: v.right === true }
    } catch {
      return { left: false, right: false }
    }
  })
  const set = (next: Record<Side, boolean>) => {
    setState(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next))
    } catch {
      // Blocked storage: collapse still works for this session.
    }
  }
  return [collapsed, set]
}

/**
 * "Tool / Document name". The tool name gives way first when space runs out;
 * below 960px only the document name shows.
 */
/**
 * The tool name over the document name, as the right panel header (and the bar
 * that stands in for it). On narrow screens only the document name shows.
 */
function DocTitle({ toolName, docName, setDocName, showTool }: { toolName: string; docName: string; setDocName: (n: string) => void; showTool: boolean }) {
  return (
    <h1 className="m-0 flex min-w-0 flex-1 flex-col items-start text-[14px] font-medium">
      {showTool && (
        <span className="max-w-full truncate px-2 text-[12px] leading-4 text-mute" title={toolName}>
          {toolName}
        </span>
      )}
      <DocNameInput value={docName} onChange={setDocName} compact={showTool} />
    </h1>
  )
}

/**
 * The document name next to the tool name: plain text until you click it, then an
 * input that grows with its content. Enter keeps the edit, Escape reverts it.
 * The name becomes the export file name.
 */
function DocNameInput({ value, onChange, compact }: { value: string; onChange: (name: string) => void; compact: boolean }) {
  const before = useRef(value)
  return (
    // The hidden span sizes the grid cell, so the input is exactly as wide as its text.
    <span className={clsx('inline-grid min-w-0', compact ? 'max-w-full' : 'max-w-[280px]')}>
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
          compact ? 'h-7' : 'h-9',
          ' min-w-0 rounded-control bg-transparent px-2 text-ink outline-none placeholder:text-ink hover:bg-sunken focus:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent',
        )}
      />
    </span>
  )
}
