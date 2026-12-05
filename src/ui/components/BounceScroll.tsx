import clsx from 'clsx'
import { motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'

/** Furthest the content stretches past the end, in px. */
const MAX_PULL = 56
/** Wheel pixels needed to reach about half of MAX_PULL. */
const RESISTANCE = 0.55
/** How fast the pull fades once input slows or stops, in seconds (time constant). */
const PULL_DECAY = 0.15
/** Largest wheel delta one event counts, so a mouse-wheel notch doesn't fling the content. */
const MAX_DELTA = 60
/**
 * How quickly the content follows the pull, in 1/s: the natural frequency of
 * a critically damped spring (stiffness 400), which never oscillates.
 */
const FOLLOW_RATE = 20
/** Below these the content is at rest and the loop stops. */
const REST_OFFSET = 0.05
const REST_SPEED = 0.5

/**
 * A scroll container that stretches when you scroll past its top or bottom
 * with a wheel or trackpad, then eases back.
 *
 * Wheel input at an edge adds to a "pull" that fades on its own (PULL_DECAY).
 * The pull maps to a stretch through a rubber band that approaches MAX_PULL
 * but never reaches it, and the content follows that stretch through a
 * critically damped spring. So a held scroll settles at a steady stretch,
 * trackpad momentum fades out with the pull, and nothing oscillates: the
 * content moves out once and back once per gesture, however many wheel
 * events arrive. The browser's own overscroll bounce is turned off
 * (overscroll-behavior: none) so the two never fight.
 *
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
    let offset = 0
    let velocity = 0
    let raf = 0
    let last = 0

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now
      pull *= Math.exp(-dt / PULL_DECAY)
      const target = Math.sign(pull) * MAX_PULL * (1 - 1 / ((Math.abs(pull) / MAX_PULL) * RESISTANCE + 1))
      // Exact step of a critically damped spring toward `target`: stable for
      // any frame length, so a slow frame can't overshoot into a wobble.
      const from = offset - target
      const k = velocity + FOLLOW_RATE * from
      const decay = Math.exp(-FOLLOW_RATE * dt)
      offset = target + (from + k * dt) * decay
      velocity = (velocity - FOLLOW_RATE * k * dt) * decay
      if (Math.abs(pull) < REST_OFFSET && Math.abs(offset) < REST_OFFSET && Math.abs(velocity) < REST_SPEED) {
        pull = offset = velocity = 0
        y.set(0)
        raf = 0
        return
      }
      y.set(offset)
      raf = requestAnimationFrame(step)
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const overflow = getComputedStyle(el).overflowY
      if (overflow !== 'auto' && overflow !== 'scroll') return
      const atTop = el.scrollTop <= 0 && e.deltaY < 0
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0
      if (!atTop && !atBottom) return
      // Line-based wheels (Firefox) report lines, not pixels.
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      pull -= Math.max(-MAX_DELTA, Math.min(MAX_DELTA, px))
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(step)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      el.removeEventListener('wheel', onWheel)
      cancelAnimationFrame(raf)
      y.set(0)
    }
  }, [reduce, y])

  return (
    <div ref={ref} className={clsx('overscroll-none', className)}>
      <motion.div style={{ y }} className={contentClassName}>
        {children}
      </motion.div>
    </div>
  )
}
