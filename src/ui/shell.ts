import { createContext, useContext, useSyncExternalStore } from 'react'

/** Layout constants, in CSS pixels, measured from sombra.design at 1280 × 800. */
export const INSET = 12
export const LEFT_PANEL_WIDTH = 256
export const RIGHT_PANEL_WIDTH = 300
export const MIN_CANVAS_WIDTH = 480
/** Width of the app rail on the left: one 36px square button plus 8px padding each side. */
export const RAIL_WIDTH = 52
/**
 * Room the tool name and Export pills take at the top of the canvas on narrow
 * screens (12px inset, a 46px pill, 12px gap, on the 4px grid). On wide screens
 * they sit in the right panel header instead, so nothing floats over the canvas.
 * Canvases whose content starts at the top pad by this much only when narrow.
 */
export const OVERLAY_CLEARANCE = 72
/** Below this viewport width only one settings panel shows at a time. */
export const NARROW_BELOW = 960

export interface ShellContextValue {
  /** Middle of the app rail, where the open tool portals its rail buttons. */
  railSlot: HTMLElement | null
  /** Copies the open document's share link (an item in the Export menu). */
  copyLink: () => void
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
  railSlot: null,
  copyLink: () => {},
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
