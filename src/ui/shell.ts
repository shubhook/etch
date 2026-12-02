import { createContext, useContext } from 'react'

/** Layout constants shared by the shell and the tool layout, in CSS pixels. */
export const INSET = 20
export const NAV_WIDTH = 60
export const PANEL_WIDTH = 300
export const MIN_CANVAS_WIDTH = 480

export const CANVAS_LEFT = INSET + NAV_WIDTH + INSET
export const CANVAS_RIGHT_WITH_PANEL = INSET + PANEL_WIDTH + INSET
export const MIN_APP_WIDTH = CANVAS_LEFT + MIN_CANVAS_WIDTH + CANVAS_RIGHT_WITH_PANEL

export interface ShellContextValue {
  /** Top-bar element where the active tool portals its Export menu. */
  exportSlot: HTMLElement | null
}

export const ShellContext = createContext<ShellContextValue>({ exportSlot: null })

export function useShell(): ShellContextValue {
  return useContext(ShellContext)
}

export const IS_MAC =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl '

export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable
}
