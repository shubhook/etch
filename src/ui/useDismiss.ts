import { useEffect, useRef, type RefObject } from 'react'

/** While `open`, Escape or a pointer press outside `root` calls `close`. */
export function useDismiss(open: boolean, root: RefObject<HTMLElement | null>, close: () => void) {
  const latest = useRef(close)
  useEffect(() => {
    latest.current = close
  })
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current()
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) latest.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, root])
}
