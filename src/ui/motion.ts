// Shared motion values. Every timed transition uses one smooth ease-in-out
// curve, so things start gently and settle gently whether they enter, leave
// or move. Leaving is a little shorter than entering. Springs are kept for
// the scroll bounce, the one place that should overshoot.

/** Cubic ease-in-out. */
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
/** Kept as names for code that reads better with them; all are the same curve now. */
export const EASE_OUT = EASE_IN_OUT
export const EASE_IN = EASE_IN_OUT

export const ENTER = { duration: 0.24, ease: EASE_IN_OUT }
export const EXIT = { duration: 0.18, ease: EASE_IN_OUT }
/** On-screen movement: sliding tab fills, knobs, folding sections. */
export const MOVE = { duration: 0.28, ease: EASE_IN_OUT }

/** Press feedback for buttons (Motion whileTap): shrink a little. */
export const TAP = { scale: 0.97 }
/** Large targets (bento cards) move less. */
export const TAP_LG = { scale: 0.99 }
export const TAP_TRANSITION = { duration: 0.18, ease: EASE_IN_OUT }

/** Slider fill following its value, interruptible. */
export const SLIDE = { duration: 0.2, ease: EASE_IN_OUT }

/** Hover lift for cards. */
export const LIFT = { duration: 0.24, ease: EASE_IN_OUT }

/** Spring back after scrolling past the end: a little overshoot reads as a bounce. */
export const BOUNCE = { type: 'spring', stiffness: 380, damping: 18, mass: 0.8 } as const
