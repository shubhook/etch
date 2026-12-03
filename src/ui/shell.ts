import { createContext, useContext, useSyncExternalStore } from 'react'

/** Layout constants, in CSS pixels, measured from sombra.design at 1280 × 800. */
export const INSET = 12
export const LEFT_PANEL_WIDTH = 256
export const RIGHT_PANEL_WIDTH = 300
export const MIN_CANVAS_WIDTH = 480
/** Below this viewport width only one settings panel shows at a time. */
export const NARROW_BELOW = 960

export interface ShellContextValue {
  /** Top-bar element where the active tool portals its Export menu. */
  exportSlot: HTMLElement | null
  /** Top-bar element where the narrow-layout panel tabs go. */
  panelTabsSlot: HTMLElement | null
  /** Top-bar element where the open tool's name pill goes. */
  titleSlot: HTMLElement | null
  /** Called after any export succeeds, so the shell can save the state to history. */
  onExported: () => void
  /** Name of the open tool, for the panel header. */
  toolName: string
  /** The open document's editable name ('' = Untitled). */
  docName: string
  setDocName: (name: string) => void
  goHome: () => void
}

export const ShellContext = createContext<ShellContextValue>({
  exportSlot: null,
  panelTabsSlot: null,
  titleSlot: null,
  onExported: () => {},
  toolName: '',
  docName: '',
  setDocName: () => {},
  goHome: () => {},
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
