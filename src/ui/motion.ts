// Shared motion values.
//   Entering:            ease-out    (starts at once, settles softly)
//   Leaving:             ease-in     (eases away, then gets out of the way; shorter)
//   Moving on screen:    ease-in-out (rotations, knobs, anything that stays visible)
// Durations stay near sombra.design's 100–200ms.

export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const EASE_IN = [0.55, 0, 0.75, 0.2] as const
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const

export const ENTER = { duration: 0.2, ease: EASE_OUT }
export const EXIT = { duration: 0.14, ease: EASE_IN }
export const MOVE = { duration: 0.2, ease: EASE_IN_OUT }

/** Press feedback for buttons (Motion whileTap): shrink a little, land at once. */
export const TAP = { scale: 0.97 }
/** Large targets (bento cards) move less. */
export const TAP_LG = { scale: 0.99 }
export const TAP_TRANSITION = { duration: 0.16, ease: EASE_OUT }

/** Slider fill following its value: plain CSS-style "ease", 200ms, interruptible. */
export const SLIDE = { duration: 0.2, ease: [0.25, 0.1, 0.25, 1] as const }

/** Hover lift for cards: rises quickly and settles softly. */
export const LIFT = { duration: 0.2, ease: EASE_OUT }
