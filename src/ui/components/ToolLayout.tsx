import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CANVAS_LEFT, CANVAS_RIGHT_WITH_PANEL, INSET, useShell } from '../shell.ts'
import { ExportMenu, type ExportAction } from './ExportMenu.tsx'
import { SettingsPanel, type PanelSection } from './SettingsPanel.tsx'

/**
 * What each tool renders: its canvas, optional canvas toolbar, settings sections
 * and export actions. A tool with no sections gets no right panel, and the
 * canvas takes that width.
 */
export function ToolLayout({
  toolId,
  canvas,
  toolbar,
  sections,
  exports,
}: {
  toolId: string
  canvas: ReactNode
  toolbar?: ReactNode
  sections: PanelSection[]
  exports: ExportAction[]
}) {
  const { exportSlot } = useShell()
  const hasPanel = sections.length > 0
  const right = hasPanel ? CANVAS_RIGHT_WITH_PANEL : INSET

  return (
    <>
      <main
        aria-label="Canvas"
        className="absolute inset-0 overflow-auto"
        style={{ paddingLeft: CANVAS_LEFT, paddingRight: right }}
      >
        {canvas}
      </main>

      {toolbar && (
        <div
          className="pointer-events-none absolute bottom-5 flex justify-center"
          style={{ left: CANVAS_LEFT, right }}
        >
          <div className="pointer-events-auto">{toolbar}</div>
        </div>
      )}

      {hasPanel && <SettingsPanel key={toolId} sections={sections} />}

      {exportSlot && createPortal(<ExportMenu actions={exports} />, exportSlot)}
    </>
  )
}
