// Shared motion values. Every timed transition uses one smooth ease-in-out
// curve, so things start gently and settle gently whether they enter, leave
// or move. Leaving is a little shorter than entering. The scroll bounce has
// its own critically damped spring in BounceScroll.

/** Cubic ease-in-out. */
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const

export const ENTER = { duration: 0.24, ease: EASE_IN_OUT }
export const EXIT = { duration: 0.18, ease: EASE_IN_OUT }
/** On-screen movement: sliding tab fills, knobs, folding sections. */
export const MOVE = { duration: 0.28, ease: EASE_IN_OUT }

/** Press feedback for buttons (Motion whileTap): shrink a little. */
export const TAP = { scale: 0.97 }
export const TAP_TRANSITION = { duration: 0.18, ease: EASE_IN_OUT }

/** Slider fill following its value, interruptible. */
export const SLIDE = { duration: 0.2, ease: EASE_IN_OUT }
