import { useMotionValueEvent, useReducedMotion, useSpring, type MotionValue } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'

/**
 * Critically damped spring (no overshoot, settles in about 200ms). Used for
 * every value a slider drives, so steps and click-to-jump changes ease into
 * place instead of snapping. Reduced motion: values jump straight there.
 */
const SPRING = { stiffness: 900, damping: 60 }

/** A spring-eased MotionValue, for styles Motion can bind directly (e.g. padding). */
export function useSmooth(target: number, restDelta = 0.5): MotionValue<number> {
  const reduce = useReducedMotion()
  const value = useSpring(target, { ...SPRING, restDelta })
  useEffect(() => {
    if (reduce) value.jump(target)
    else value.set(target)
  }, [target, reduce, value])
  return value
}

/**
 * The same easing as React state, for values that feed props or computed
 * strings (font size, line height, shadows, an SVG rebuilt per frame).
 * Returns the current eased value and a function that snaps it to the target,
 * for exports that must capture final values.
 */
export function useSmoothNumber(target: number, restDelta = 0.5): [number, () => void] {
  const spring = useSmooth(target, restDelta)
  const [value, setValue] = useState(target)
  useMotionValueEvent(spring, 'change', setValue)
  const settle = useCallback(() => {
    spring.jump(target)
    setValue(target)
  }, [spring, target])
  return [value, settle]
}

/** Wait for React to commit and the browser to paint (two frames). */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}
