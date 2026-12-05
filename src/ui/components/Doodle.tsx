// Small hand-drawn touches: strokes that draw themselves (Motion pathLength),
// like a burin cutting a line. Used on card hover and after an export.

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { DOODLE_EVENT } from '../doodle.ts'
import { EASE_IN_OUT } from '../motion.ts'

const DRAW = { duration: 0.45, ease: EASE_IN_OUT }

/**
 * A loose brush underline under a title. It draws on the parent's "hover"
 * variant and wipes away on "rest". Place it inside a relative, inline-block
 * wrapper around the text.
 */
export function BrushUnderline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 10"
      preserveAspectRatio="none"
      className="pointer-events-none absolute -bottom-0.5 left-0 h-2 w-full overflow-visible text-ink"
    >
      <motion.path
        d="M2 6.5C28 3 52 8.5 84 5.5S150 2.5 198 5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        variants={{ rest: { pathLength: 0, opacity: 0 }, hover: { pathLength: 1, opacity: 0.55 } }}
        transition={DRAW}
      />
    </svg>
  )
}

/** A quick scribbled ring around a small icon, drawn on the parent's "hover" variant. */
export function ScribbleRing({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <motion.path
        d="M17 4.5C9 3.5 3.5 9 4.5 17s8.5 11.5 15 10 9-8 7.5-14S20 4 13.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
        variants={{ rest: { pathLength: 0, opacity: 0 }, hover: { pathLength: 1, opacity: 0.5 } }}
        transition={{ ...DRAW, duration: 0.55 }}
      />
    </svg>
  )
}

// ---- export burst ----

/** Six short strokes fanning out, plus a four-point sparkle. In a 120px box centered on the click. */
const RAYS = [0, 60, 120, 180, 240, 300].map((deg) => {
  const r = (deg * Math.PI) / 180
  const p = (d: number, bend = 0) => {
    const x = 60 + Math.cos(r) * d - Math.sin(r) * bend
    const y = 60 + Math.sin(r) * d + Math.cos(r) * bend
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return `M${p(22)}Q${p(32, 4)} ${p(42, 1)}`
})
const SPARKLE = 'M96 18v14M89 25h14'

/** Mounted once by the app; shows a burst on each doodleBurst() call (see ../doodle.ts). */
export function DoodleLayer() {
  const reduce = useReducedMotion()
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([])

  useEffect(() => {
    const onBurst = (e: Event) => {
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail
      const id = Date.now() + Math.random()
      setBursts((b) => [...b, { id, x, y }])
      window.setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 900)
    }
    window.addEventListener(DOODLE_EVENT, onBurst)
    return () => {
      window.removeEventListener(DOODLE_EVENT, onBurst)
    }
  }, [])

  if (reduce) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] text-ink">
      <AnimatePresence>
        {bursts.map((b) => (
          <motion.svg
            key={b.id}
            viewBox="0 0 120 120"
            className="absolute size-[120px]"
            style={{ left: b.x - 60, top: b.y - 60 }}
            initial={{ opacity: 1, rotate: -8 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.2, ease: EASE_IN_OUT } }}
          >
            {[...RAYS, SPARKLE].map((d, i) => (
              <motion.path
                key={i}
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.8 }}
                animate={{ pathLength: 1, opacity: [0.8, 0.8, 0] }}
                transition={{ duration: 0.7, ease: EASE_IN_OUT, delay: i * 0.025, times: [0, 0.6, 1] }}
              />
            ))}
          </motion.svg>
        ))}
      </AnimatePresence>
    </div>
  )
}
