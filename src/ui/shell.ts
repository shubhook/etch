import { createContext, useContext, useSyncExternalStore } from 'react'
import type { ToolId, ToolStateMap } from '../core/types.ts'

/** The settings panel's width: dragged between min and max, remembered per browser. */
export const PANEL_WIDTH = { min: 280, default: 300, max: 480 }
/** Below this viewport width the tool menu fills the screen and settings are a bottom sheet. Matches Tailwind's `lg`. */
export const NARROW_BELOW = 1024

export interface ShellContextValue {
  /** Copies the open document's share link (an item in the export menu). */
  copyLink: () => void
  /**
   * Call when an export starts. It takes the document as it is now and
   * returns a function that saves it to history, for when the export succeeds.
   */
  beginExport: () => () => void
  /** The open document's editable name ('' = Untitled). */
  docName: string
  setDocName: (name: string) => void
  goHome: () => void
  /** Opens a tool where you left it. `preset` changes some of its settings first. */
  openTool: (tool: ToolId, preset?: Partial<ToolStateMap[ToolId]>) => void
  /** Opens the Screenshot tool with this image. */
  openImage: (image: Blob) => void
  openHistory: () => void
}

export const ShellContext = createContext<ShellContextValue>({
  copyLink: () => {},
  beginExport: () => () => {},
  docName: '',
  setDocName: () => {},
  goHome: () => {},
  openTool: () => {},
  openImage: () => {},
  openHistory: () => {},
})

export function useShell(): ShellContextValue {
  return useContext(ShellContext)
}

const narrowQuery = `(max-width: ${NARROW_BELOW - 1}px)`

export function useNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = matchMedia(narrowQuery)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => matchMedia(narrowQuery).matches,
  )
}
