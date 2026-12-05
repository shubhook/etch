import { useLayoutEffect, useState, type RefObject } from 'react'

/**
 * Whether a horizontally scrolling element has hidden content past its left
 * (`start`) or right (`end`) edge. Rechecks on scroll, on resize and when
 * `content` changes (e.g. a textarea's value).
 */
export function useOverflowEdges(ref: RefObject<HTMLElement | null>, content?: unknown) {
  const [edges, setEdges] = useState({ start: false, end: false })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const start = el.scrollLeft > 1
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [ref, content])

  return edges
}
