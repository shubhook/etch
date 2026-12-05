import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { BOUNCE } from '../motion.ts'

/** Furthest the content stretches past the end, in px. */
const MAX_PULL = 56
/** Wheel pixels needed to reach about half of MAX_PULL. */
const RESISTANCE = 0.55
/** Quiet time after the last wheel event before the content springs back, ms. */
const RELEASE_DELAY = 90

/**
 * A scroll container that stretches when you scroll past its top or bottom
 * with a wheel or trackpad, then springs back with a small bounce (Motion
 * spring). Each extra wheel step stretches it less, like iOS rubber-banding.
 * Touch devices get their own native bounce, so only wheel input is handled.
 * Off with the OS reduce-motion setting, and while the container isn't
 * actually scrolling (e.g. a stacked phone layout).
 */
export function BounceScroll({
  className,
  contentClassName,
  children,
}: {
  className?: string
  contentClassName?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const y = useMotionValue(0)
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || reduce) return
    let pull = 0
    let timer: number | undefined
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const overflow = getComputedStyle(el).overflowY
      if (overflow !== 'auto' && overflow !== 'scroll') return
      const atTop = el.scrollTop <= 0 && e.deltaY < 0
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0
      if (!atTop && !atBottom) return
      pull -= e.deltaY
      // Rubber band: approaches MAX_PULL but never reaches it.
      const stretch = MAX_PULL * (1 - 1 / ((Math.abs(pull) / MAX_PULL) * RESISTANCE + 1))
      y.stop()
      y.set(Math.sign(pull) * stretch)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        pull = 0
        animate(y, 0, BOUNCE)
      }, RELEASE_DELAY)
    }
    el.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.clearTimeout(timer)
    }
  }, [reduce, y])

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className={contentClassName}>
        {children}
      </motion.div>
    </div>
  )
}
