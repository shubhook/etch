import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BACK_BUTTON, INSET, TOP_STRIP, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ENTER, EXIT } from '../motion.ts'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

type Side = 'left' | 'right'

const SIDE_LABEL: Record<Side, string> = { left: 'Presets', right: 'Properties' }

/**
 * What each tool renders: the canvas, an optional canvas toolbar, settings
 * sections for each side, and export actions. A side with no sections mounts
 * no panel, and the canvas takes that width.
 *
 * Wide viewports show both panels. Narrow ones show one at a time, picked with
 * tabs in the top bar, over a scrim.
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

  const hasLeft = left.length > 0
  const hasRight = right.length > 0
  const sides = [hasLeft && 'left', hasRight && 'right'].filter(Boolean) as Side[]

  const showLeft = hasLeft && (!narrow || openSide === 'left')
  const showRight = hasRight && (!narrow || openSide === 'right')

  const canvasLeft = narrow || !hasLeft ? INSET : INSET + LEFT_PANEL_WIDTH + INSET
  const canvasRight = narrow || !hasRight ? INSET : INSET + RIGHT_PANEL_WIDTH + INSET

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
            <SettingsPanel label={`${toolName} presets`} sections={left} />
          </PanelSlot>
        )}
        {showRight && (
          <PanelSlot key={`${toolId}-right`} side="right" animate={narrow}>
            <SettingsPanel label={`${toolName} properties`} sections={right} />
          </PanelSlot>
        )}
      </AnimatePresence>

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

/** Positions a panel on its side; the panel hugs its content up to the bottom inset. */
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
      <div className="pointer-events-auto flex max-h-full min-h-0 flex-col">{children}</div>
    </motion.div>
  )
}
