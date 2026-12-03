import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { INSET, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ENTER, EXIT } from '../motion.ts'
import { IconButton } from './controls.tsx'
import { SidebarIcon } from './icons.tsx'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

type Side = 'left' | 'right'

const SIDE_LABEL: Record<Side, string> = { left: 'Presets', right: 'Properties' }

/**
 * What each tool renders: the canvas, an optional canvas toolbar, settings
 * sections for each side, and export actions. A side with no sections mounts
 * no panel, and the canvas takes that width.
 *
 * Wide viewports show both panels at full height. A hidden panel shrinks into
 * a small reopen pill at the top of its own slot; the canvas does not resize. Narrow viewports show one panel at a time, picked with tabs
 * in the top bar, over a scrim.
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
  const { exportSlot, panelTabsSlot, titleSlot, toolName } = useShell()
  const narrow = useNarrow()
  const [openSide, setOpenSide] = useState<Side | null>(null)
  const [collapsed, setCollapsed] = useCollapsed()

  const hasLeft = left.length > 0
  const hasRight = right.length > 0
  const sides = [hasLeft && 'left', hasRight && 'right'].filter(Boolean) as Side[]

  const showLeft = hasLeft && (narrow ? openSide === 'left' : !collapsed.left)
  const showRight = hasRight && (narrow ? openSide === 'right' : !collapsed.right)

  // The canvas keeps its slot when a panel is hidden: the reopen pill sits in
  // the empty slot, and nothing floats over the canvas.
  const canvasLeft = narrow || !hasLeft ? INSET : INSET + LEFT_PANEL_WIDTH + INSET
  const canvasRight = narrow || !hasRight ? INSET : INSET + RIGHT_PANEL_WIDTH + INSET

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
      <main
        aria-label="Canvas"
        className="absolute top-0 overflow-auto rounded-shell bg-canvas"
        style={{ left: canvasLeft, right: canvasRight, bottom: INSET }}
      >
        {canvas}
      </main>

      {/* Tool name pill in the top row. Wide: centered over the canvas column
          (shifted by the difference between the two panel widths). Narrow: next
          to the back button, truncating if space runs out. */}
      {titleSlot &&
        createPortal(
          <h1
            className="m-0 flex h-13 min-w-0 items-center rounded-pill border border-line bg-panel px-5 text-[14px] font-medium shadow-panel"
            style={narrow ? undefined : { transform: `translateX(${(canvasLeft - canvasRight) / 2}px)` }}
          >
            <span className="truncate">{toolName}</span>
          </h1>,
          titleSlot,
        )}

      {toolbar && (
        <div
          className="pointer-events-none absolute flex justify-center"
          style={{ left: canvasLeft, right: canvasRight, bottom: INSET + 12 }}
        >
          <div className="pointer-events-auto">{toolbar}</div>
        </div>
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
            />
          </PanelSlot>
        )}
      </AnimatePresence>

      {/* Reopen pills sit under the panels (z-10 < z-20), so a panel growing back covers its pill. */}
      <AnimatePresence initial={false}>
        {!narrow &&
          sides
            .filter((side) => collapsed[side])
            .map((side) => (
              <motion.div
                key={`${toolId}-${side}-pill`}
                className="absolute top-0 z-10 flex h-11 items-center gap-1 rounded-float border border-line bg-panel py-1 pr-1 pl-4 shadow-panel"
                style={{ [side]: INSET, transformOrigin: `top ${side}` }}
                // Appears as the panel finishes shrinking into it.
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, transition: { ...ENTER, delay: 0.08 } }}
                exit={{ opacity: 0, transition: { duration: 0 } }}
              >
                <span className="text-[14px] font-semibold">{SIDE_LABEL[side]}</span>
                <IconButton label={`Show ${SIDE_LABEL[side].toLowerCase()} panel`} onClick={() => show(side)}>
                  <SidebarIcon side={side} />
                </IconButton>
              </motion.div>
            ))}
      </AnimatePresence>

      {narrow && sides.length > 0 && panelTabsSlot &&
        createPortal(
          <div role="group" aria-label="Settings panels" className="flex h-13 items-center gap-1 rounded-pill border border-line bg-panel p-2 shadow-panel">
            {sides.map((side) => (
              <button
                key={side}
                type="button"
                aria-pressed={openSide === side}
                onClick={() => setOpenSide((s) => (s === side ? null : side))}
                className={clsx(
                  'press h-9 rounded-control px-3 text-[13px]',
                  openSide === side ? 'raised-primary bg-primary font-medium text-on-primary' : 'text-mute hover:bg-sunken hover:text-ink',
                )}
              >
                {SIDE_LABEL[side]}
              </button>
            ))}
          </div>,
          panelTabsSlot,
        )}

      {exportSlot && createPortal(<ExportMenu actions={exports} />, exportSlot)}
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
      className="absolute top-0 z-20 flex flex-col"
      style={{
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
