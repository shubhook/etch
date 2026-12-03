import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BACK_BUTTON, INSET, TOP_STRIP, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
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
 * Wide viewports show both panels at full height. Each collapses to a small
 * pill in its corner, and the canvas takes the space (instant, as on
 * sombra.design). Narrow viewports show one panel at a time, picked with tabs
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
  const { exportSlot, panelTabsSlot, toolName } = useShell()
  const narrow = useNarrow()
  const [openSide, setOpenSide] = useState<Side | null>(null)
  const [collapsed, setCollapsed] = useCollapsed()

  const hasLeft = left.length > 0
  const hasRight = right.length > 0
  const sides = [hasLeft && 'left', hasRight && 'right'].filter(Boolean) as Side[]

  const showLeft = hasLeft && (narrow ? openSide === 'left' : !collapsed.left)
  const showRight = hasRight && (narrow ? openSide === 'right' : !collapsed.right)

  const canvasLeft = narrow || !showLeft ? INSET : INSET + LEFT_PANEL_WIDTH + INSET
  const canvasRight = narrow || !showRight ? INSET : INSET + RIGHT_PANEL_WIDTH + INSET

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

      {/* Tool name, a floating pill in the top strip. Wide: centered over the
          canvas. Narrow: beside the back button, so the panel tabs keep the center. */}
      <div
        className={clsx('pointer-events-none absolute z-40 flex', !narrow && 'justify-center')}
        style={{ top: INSET - TOP_STRIP, ...(narrow ? { left: INSET + BACK_BUTTON + 8 } : { left: canvasLeft, right: canvasRight }) }}
      >
        <h1 className="m-0 flex h-13 items-center rounded-full border border-line bg-panel px-5 text-[14px] font-medium shadow-panel">
          {toolName}
        </h1>
      </div>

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

      {/* Wide: both panels sit still. Narrow: the open one slides in 8px from its own edge. */}
      <AnimatePresence initial={false}>
        {showLeft && (
          <PanelSlot key={`${toolId}-left`} side="left" animate={narrow}>
            <SettingsPanel
              label={`${toolName} presets`}
              title={SIDE_LABEL.left}
              side="left"
              onCollapse={() => hide('left')}
              sections={left}
            />
          </PanelSlot>
        )}
        {showRight && (
          <PanelSlot key={`${toolId}-right`} side="right" animate={narrow}>
            <SettingsPanel
              label={`${toolName} properties`}
              title={SIDE_LABEL.right}
              side="right"
              onCollapse={() => hide('right')}
              sections={right}
            />
          </PanelSlot>
        )}
      </AnimatePresence>

      {!narrow &&
        sides
          .filter((side) => collapsed[side])
          .map((side) => (
            <div
              key={side}
              className="absolute top-3 z-20 flex h-11 items-center gap-1 rounded-full border border-line bg-panel py-1 pr-1 pl-4 shadow-panel"
              style={{ [side]: INSET + 12 }}
            >
              <span className="text-[14px] font-semibold">{SIDE_LABEL[side]}</span>
              <IconButton label={`Show ${SIDE_LABEL[side].toLowerCase()} panel`} onClick={() => show(side)} className="rounded-full">
                <SidebarIcon side={side} />
              </IconButton>
            </div>
          ))}

      {narrow && sides.length > 0 && panelTabsSlot &&
        createPortal(
          <div role="group" aria-label="Settings panels" className="flex h-13 items-center gap-1 rounded-shell border border-line bg-panel p-2 shadow-panel">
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

/** Positions a panel on its side, full height from the top of the canvas to the bottom inset. */
function PanelSlot({ side, animate, children }: { side: Side; animate: boolean; children: ReactNode }) {
  const dx = side === 'left' ? -8 : 8
  return (
    <motion.div
      className="absolute top-0 z-20 flex flex-col"
      style={{
        [side]: INSET,
        bottom: INSET,
        width: side === 'left' ? LEFT_PANEL_WIDTH : RIGHT_PANEL_WIDTH,
        pointerEvents: 'none',
      }}
      initial={animate ? { opacity: 0, x: dx } : false}
      animate={{ opacity: 1, x: 0, transition: ENTER }}
      exit={animate ? { opacity: 0, x: dx, transition: EXIT } : { opacity: 0, transition: { duration: 0 } }}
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
