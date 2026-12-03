import clsx from 'clsx'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { INSET, LEFT_PANEL_WIDTH, RIGHT_PANEL_WIDTH, useNarrow, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { ArrowLeftIcon } from './icons.tsx'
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
  const { exportSlot, panelTabsSlot, toolName, goHome: onBack } = useShell()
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

  const panelHeader = (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line pr-4 pl-1.5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to tools"
        title="Back to tools"
        className="press flex size-9 items-center justify-center rounded-control text-mute hover:bg-sunken hover:text-ink"
      >
        <ArrowLeftIcon />
      </button>
      <h2 className="m-0 truncate text-[14px] font-semibold">{toolName}</h2>
    </div>
  )

  return (
    <>
      <main
        aria-label="Canvas"
        className="absolute top-0 overflow-auto rounded-b-shell bg-canvas"
        style={{ left: canvasLeft, right: canvasRight, bottom: INSET }}
      >
        {canvas}
      </main>

      {toolbar && (
        <div
          className="pointer-events-none absolute flex justify-center"
          style={{ left: canvasLeft, right: canvasRight, bottom: INSET + 12 }}
        >
          <div className="pointer-events-auto">{toolbar}</div>
        </div>
      )}

      {narrow && openSide && (
        <div className="enter-fade absolute inset-0 z-10 bg-scrim" aria-hidden="true" onClick={() => setOpenSide(null)} />
      )}

      {showLeft && (
        <SettingsPanel
          key={`${toolId}-left`}
          label={`${toolName} presets`}
          header={panelHeader}
          sections={left}
          className={clsx('absolute top-0 z-20 max-h-[calc(100%-12px)]', narrow && 'enter-left')}
          style={{ left: INSET, width: LEFT_PANEL_WIDTH }}
        />
      )}

      {showRight && (
        <SettingsPanel
          key={`${toolId}-right`}
          label={`${toolName} properties`}
          sections={right}
          className={clsx('absolute top-0 z-20 max-h-[calc(100%-12px)]', narrow && 'enter-right')}
          style={{ right: INSET, width: RIGHT_PANEL_WIDTH }}
        />
      )}

      {narrow && sides.length > 0 && panelTabsSlot &&
        createPortal(
          <div role="group" aria-label="Settings panels" className="flex h-9 rounded-control bg-sunken p-[3px]">
            {sides.map((side) => (
              <button
                key={side}
                type="button"
                aria-pressed={openSide === side}
                onClick={() => setOpenSide((s) => (s === side ? null : side))}
                className={clsx(
                  'press rounded-[6px] px-3 text-[13px]',
                  openSide === side ? 'bg-panel font-medium text-ink shadow-panel' : 'text-mute hover:text-ink',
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
