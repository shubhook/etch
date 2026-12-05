import { motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { BOUNCE } from '../motion.ts'

/** Furthest the content stretches past the end, in px. */
const MAX_PULL = 56
/** How hard one wheel pixel pushes the content, in px/s of velocity. */
const PUSH = 40
/** Largest wheel delta one event counts, so a mouse-wheel notch doesn't fling the content. */
const MAX_DELTA = 30
/** Below these the content is at rest and the loop stops. */
const REST_OFFSET = 0.05
const REST_SPEED = 2

/**
 * A scroll container that stretches when you scroll past its top or bottom
 * with a wheel or trackpad, then springs back with a small bounce.
 *
 * The stretch is a spring simulation (the BOUNCE stiffness, damping and
 * mass), stepped every frame. Wheel input at an edge pushes the content; the
 * spring always pulls it back, harder the further it has gone, and each push
 * counts for less as it nears MAX_PULL. So a held scroll settles at a steady
 * stretch, trackpad momentum fades out smoothly instead of holding the
 * content stretched until it stops, and a quick flick gives one small bounce.
 * Nothing resets mid-gesture, so the content never jumps.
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
    const { stiffness, damping, mass } = BOUNCE
    let offset = 0
    let velocity = 0
    let raf = 0
    let last = 0

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now
      const accel = (-stiffness * offset - damping * velocity) / mass
      velocity += accel * dt
      offset = Math.max(-MAX_PULL, Math.min(MAX_PULL, offset + velocity * dt))
      if (Math.abs(offset) < REST_OFFSET && Math.abs(velocity) < REST_SPEED) {
        offset = 0
        velocity = 0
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
      const delta = Math.max(-MAX_DELTA, Math.min(MAX_DELTA, px))
      // Rubber band: each push counts for less the further the content already is.
      velocity -= delta * PUSH * (1 - Math.abs(offset) / MAX_PULL)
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
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className={contentClassName}>
        {children}
      </motion.div>
    </div>
  )
}
