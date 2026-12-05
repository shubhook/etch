/**
 * 24px gradients over the clipped edges of a scrolling box, so cut-off text
 * reads as "more this way" rather than truncated. Place inside a `relative`
 * wrapper around the scroller; `color` is the scroller's background.
 */
export function EdgeFades({ start, end, color, bottom = 0 }: { start: boolean; end: boolean; color: string; bottom?: number }) {
  const base = 'pointer-events-none absolute top-0 w-6 transition-opacity duration-150'
  return (
    <>
      <span
        aria-hidden="true"
        className={base}
        style={{ left: 0, bottom, opacity: start ? 1 : 0, background: `linear-gradient(to right, ${color}, transparent)` }}
      />
      <span
        aria-hidden="true"
        className={base}
        style={{ right: 0, bottom, opacity: end ? 1 : 0, background: `linear-gradient(to left, ${color}, transparent)` }}
      />
    </>
  )
}
