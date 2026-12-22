import { useEffect, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button, input, textarea, select, [tabindex]'

/** While `open`: focuses the first control in `panel`, keeps Tab inside it, and returns focus afterwards. */
export function useModalFocus(open: boolean, panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const root = panel.current
    const before = document.activeElement as HTMLElement | null
    const stops = () =>
      [...(root?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && e.getClientRects().length > 0)
    stops()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const all = stops()
      if (!all.length) return
      const at = all.indexOf(document.activeElement as HTMLElement)
      const edge = e.shiftKey ? 0 : all.length - 1
      if (at >= 0 && at !== edge) return
      e.preventDefault()
      all[e.shiftKey ? all.length - 1 : 0].focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      // Leave focus alone when it already moved on, e.g. from the drawer to the history dialog.
      const now = document.activeElement
      if (!now || now === document.body || root?.contains(now)) before?.focus()
    }
  }, [open, panel])
}
