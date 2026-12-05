import { createContext, useContext, useSyncExternalStore } from 'react'

/** Layout constants, in CSS pixels, measured from sombra.design at 1280 × 800. */
export const INSET = 12
/**
 * The settings panel's width as a share of the window: 30% by default,
 * dragged up to 40%, never narrower than PANEL_MIN_WIDTH.
 */
export const PANEL_SHARE = { max: 0.4, default: 0.3 }
export const PANEL_MIN_WIDTH = 300
export const MIN_CANVAS_WIDTH = 480
/**
 * Room the back button and document name pill takes at the top of the canvas
 * (12px inset, a 36px pill, 12px gap). Canvases whose content starts at the
 * top pad by this much.
 */
export const OVERLAY_CLEARANCE = 60
/**
 * Extra top room on narrow screens for a panel-less tool's controls row
 * (a 36px pill and an 8px gap below the corner pills).
 */
export const NARROW_ACTIONS_CLEARANCE = 44
/** Below this viewport width the settings panel opens over the canvas. */
export const NARROW_BELOW = 960

export interface ShellContextValue {
  /** Whether dark mode is on, for the switch at the foot of the panel. */
  dark: boolean
  /** Switches the theme; the reveal grows from `from`. */
  toggleTheme: (from: HTMLElement) => void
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
  dark: false,
  toggleTheme: () => {},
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
